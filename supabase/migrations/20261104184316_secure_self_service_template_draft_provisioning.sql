-- Narrow self-service provisioning: one authenticated user, one active workspace,
-- and one private draft per idempotency request. Publication remains owner-reviewed.
begin;

create or replace function public.provision_organizer_template_draft(
  p_display_name text,
  p_template_key text,
  p_request_id text,
  p_event_data jsonb
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_user_id uuid := auth.uid();
  v_profile_role text;
  v_organizer public.organizers%rowtype;
  v_event public.events%rowtype;
  v_organizer_slug text;
  v_event_slug text;
  v_key text;
  v_name text;
  v_created_organizer boolean := false;
  v_created_event boolean := false;
  v_inserted_rows integer := 0;
  v_allowed_keys text[] := array[
    'title','category','game_title','team_format','team_size',
    'entry_fee_minor','currency','prize_pool_label','description','rules','branding'
  ];
  v_key_name text;
begin
  if current_user <> 'postgres' then
    raise exception 'Trusted provisioning function owner is not configured' using errcode = '55000';
  end if;
  if v_user_id is null then
    raise exception 'Sign-in required' using errcode = '42501';
  end if;
  if not coalesce((select private.is_active_account()), false) then
    raise exception 'This account is suspended or inactive' using errcode = '42501';
  end if;
  if coalesce((select private.is_platform_owner()), false) then
    raise exception 'Platform-owner accounts cannot create organiser workspaces' using errcode = '42501';
  end if;

  select p.platform_role into v_profile_role
  from public.profiles p
  where p.id = v_user_id;
  if not found or v_profile_role <> 'organizer' then
    raise exception 'An active organiser profile is required' using errcode = '42501';
  end if;

  v_name := trim(coalesce(p_display_name, ''));
  if length(v_name) < 2 or length(v_name) > 120 then
    raise exception 'Workspace name must be between 2 and 120 characters' using errcode = '22023';
  end if;
  v_key := lower(trim(coalesce(p_template_key, '')));
  if v_key <> 'esports-001' then
    raise exception 'This template is not available for self-service provisioning' using errcode = '42501';
  end if;
  if p_request_id is null
     or length(p_request_id) < 12
     or length(p_request_id) > 32
     or translate(p_request_id, 'abcdefghijklmnopqrstuvwxyz0123456789', '') <> '' then
    raise exception 'A valid request identifier is required' using errcode = '22023';
  end if;
  if jsonb_typeof(p_event_data) <> 'object' then
    raise exception 'Template draft data must be an object' using errcode = '22023';
  end if;
  if octet_length(p_event_data::text) > 32768 then
    raise exception 'Template draft data is too large' using errcode = '22023';
  end if;
  for v_key_name in select jsonb_object_keys(p_event_data)
  loop
    if not (v_key_name = any(v_allowed_keys)) then
      raise exception 'Unsupported template draft field: %', v_key_name using errcode = '22023';
    end if;
  end loop;
  if length(trim(coalesce(p_event_data->>'title',''))) < 2
     or length(trim(coalesce(p_event_data->>'title',''))) > 140 then
    raise exception 'Draft title must be between 2 and 140 characters' using errcode = '22023';
  end if;
  if coalesce(p_event_data->>'currency','INR') <> 'INR' then
    raise exception 'Only INR is currently supported' using errcode = '22023';
  end if;
  if p_event_data ? 'branding' and jsonb_typeof(p_event_data->'branding') <> 'object' then
    raise exception 'Branding settings must be an object' using errcode = '22023';
  end if;

  -- A deterministic slug makes retries safe without trusting a client-supplied owner or status.
  v_organizer_slug := 'organizer-' || substr(replace(v_user_id::text, '-', ''), 1, 12);
  insert into public.organizers(owner_user_id, display_name, slug, status)
  values (v_user_id, v_name, v_organizer_slug, 'approved')
  on conflict (owner_user_id) do nothing;
  get diagnostics v_inserted_rows = row_count;
  v_created_organizer := v_inserted_rows = 1;

  select * into v_organizer
  from public.organizers
  where owner_user_id = v_user_id
  for update;

  if not found then
    raise exception 'Workspace provisioning did not complete' using errcode = '55000';
  end if;
  if v_organizer.status = 'suspended' then
    raise exception 'This organiser workspace is suspended' using errcode = '42501';
  elsif v_organizer.status <> 'approved' then
    raise exception 'This organiser workspace requires platform-owner review' using errcode = '42501';
  end if;
  v_event_slug := 'template-' || p_request_id;
  insert into public.events (
      organizer_id, template_key, title, slug, category, game_title,
      team_format, team_size, entry_fee_minor, currency, prize_pool_label,
      description, rules, branding, status
    ) values (
      v_organizer.id,
      v_key,
      trim(p_event_data->>'title'),
      v_event_slug,
      coalesce(nullif(trim(p_event_data->>'category'), ''), 'general'),
      coalesce(p_event_data->>'game_title', ''),
      coalesce(nullif(p_event_data->>'team_format', ''), 'solo_or_squad'),
      coalesce(nullif(p_event_data->>'team_size', '')::smallint, 1),
      coalesce(nullif(p_event_data->>'entry_fee_minor', '')::bigint, 0),
      'INR',
      coalesce(p_event_data->>'prize_pool_label', ''),
      coalesce(p_event_data->>'description', ''),
      coalesce(p_event_data->>'rules', ''),
      coalesce(p_event_data->'branding', '{}'::jsonb),
      'draft'
    )
    on conflict (organizer_id, slug) do nothing
    returning * into v_event;

  if found then
    v_created_event := true;
  else
    select * into v_event
    from public.events
    where organizer_id = v_organizer.id and slug = v_event_slug
    for update;
    if not found then
      raise exception 'Draft provisioning did not complete' using errcode = '55000';
    end if;
  end if;

  if v_event.template_key <> v_key then
    raise exception 'This request identifier is already linked to a different template' using errcode = '23505';
  end if;
  if v_event.status <> 'draft' then
    raise exception 'The existing template request is no longer a draft' using errcode = '55000';
  end if;

  if v_created_organizer or v_created_event then
    insert into public.audit_logs(actor_user_id, organizer_id, action, target_type, target_id, metadata)
    values (
      v_user_id, v_organizer.id, 'organizer_template_draft_provisioned',
      'event', v_event.id,
      jsonb_build_object('template_key', v_key, 'workspace_created', v_created_organizer,
                         'draft_created', v_created_event)
    );
  end if;

  return jsonb_build_object(
    'organizer', jsonb_build_object(
      'id', v_organizer.id, 'owner_user_id', v_organizer.owner_user_id,
      'display_name', v_organizer.display_name, 'slug', v_organizer.slug, 'status', v_organizer.status
    ),
    'event', jsonb_build_object(
      'id', v_event.id, 'organizer_id', v_event.organizer_id,
      'template_key', v_event.template_key, 'title', v_event.title,
      'slug', v_event.slug, 'status', v_event.status
    ),
    'created', jsonb_build_object('organizer', v_created_organizer, 'draft', v_created_event)
  );
end;
$function$;

revoke all on function public.provision_organizer_template_draft(text, text, text, jsonb) from public, anon;
grant execute on function public.provision_organizer_template_draft(text, text, text, jsonb) to authenticated;

commit;
