create or replace function private.prevent_site_billing_agreement_mutation()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  raise exception 'site_billing_agreement_is_immutable'
    using errcode = '23514';
end;
$$;

revoke all on function private.prevent_site_billing_agreement_mutation()
  from public, anon, authenticated, service_role;

create trigger site_billing_agreements_immutable
before update or delete on private.site_billing_agreements
for each row
execute function private.prevent_site_billing_agreement_mutation();
