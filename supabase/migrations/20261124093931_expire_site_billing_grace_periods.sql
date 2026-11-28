create or replace function public.expire_site_billing_grace_periods(
  p_now timestamptz default now()
)
returns table (
  project_id uuid,
  grace_ended_at timestamptz,
  billing_status text
)
language plpgsql
security definer
set search_path = ''
as $$
begin
  if p_now is null then
    raise exception 'billing_grace_expiry_time_required'
      using errcode = '22023';
  end if;

  return query
  update public.site_billing_accounts b
  set billing_status = 'paused',
      updated_at = now()
  where b.billing_status = 'grace'
    and b.grace_ends_at is not null
    and b.grace_ends_at <= p_now
  returning b.project_id, b.grace_ends_at, b.billing_status;
end;
$$;

revoke all on function public.expire_site_billing_grace_periods(timestamptz)
  from public, anon, authenticated;
grant execute on function public.expire_site_billing_grace_periods(timestamptz)
  to service_role;

comment on function public.expire_site_billing_grace_periods(timestamptz) is
  'Service-role-only billing lifecycle task. Moves only expired grace records to paused; never unpublishes websites or deletes content.';
