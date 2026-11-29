-- Enable public entitlement enforcement only when the current published
-- inventory remains fully available under the stricter predicate.
begin;

do $enable$
declare
  v_total integer;
  v_blocked integer;
begin
  if not coalesce(private.site_preview_publishing_release_ready(),false) then
    raise exception 'site_publishing_release_gate_not_ready';
  end if;
  if not coalesce(public.site_public_asset_delivery_is_enabled(),false) then
    raise exception 'site_private_asset_delivery_not_ready';
  end if;

  update private.site_billing_enforcement_settings
     set public_enforcement_enabled=true,
         updated_at=statement_timestamp()
   where singleton=true;

  select count(*)::integer into v_total
    from public.site_projects project
    join public.site_publications publication
      on publication.project_id=project.id
     and publication.is_published=true;

  select count(*)::integer into v_blocked
    from public.site_projects project
    join public.site_publications publication
      on publication.project_id=project.id
     and publication.is_published=true
   where not coalesce(public.site_project_has_public_entitlement(project.id),false);

  if v_blocked <> 0 then
    raise exception 'site_public_entitlement_rollout_would_hide_sites: % of %',v_blocked,v_total;
  end if;
end
$enable$;

commit;
