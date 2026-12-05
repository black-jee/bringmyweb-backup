-- Review-only Testing001 candidate. Never install on Production.
-- Existing financial facts are not changed during installation.
begin;
do $guard$
begin
 if exists(select 1 from private.site_test_payment_orders o
   where not exists(select 1 from auth.users u where u.id=o.owner_user_id)
   or not exists(select 1 from public.site_projects p where p.id=o.project_id and p.owner_user_id=o.owner_user_id)
   or (o.finalized_version_id is not null and not exists(select 1 from public.site_versions v where v.id=o.finalized_version_id and v.owner_user_id=o.owner_user_id and v.project_id=o.project_id)))
 or exists(select 1 from private.site_publishing_orders o where not exists(select 1 from auth.users u where u.id=o.owner_user_id)
   or not exists(select 1 from public.site_projects p where p.id=o.project_id and p.owner_user_id=o.owner_user_id))
 or exists(select 1 from private.site_account_trial_claims c where not exists(select 1 from auth.users u where u.id=c.owner_user_id)
   or not exists(select 1 from public.site_projects p where p.id=c.claimed_project_id and p.owner_user_id=c.owner_user_id))
 or exists(select 1 from private.site_test_payment_upgrade_orders o where not exists(select 1 from public.site_versions v where v.id=o.published_version_id and v.project_id=o.project_id and v.owner_user_id=o.owner_user_id))
 then raise exception 'payment_retention_reconciliation_required';end if;
end;$guard$;

-- SET NULL preserves evidence when a terminal account/site/version is removed.
alter table private.site_test_payment_orders alter column owner_user_id drop not null,alter column project_id drop not null;
alter table private.site_test_payment_orders add constraint site_test_order_owner_retention_fk foreign key(owner_user_id) references auth.users(id) on delete set null,
 add constraint site_test_order_project_retention_fk foreign key(project_id) references public.site_projects(id) on delete set null,
 add constraint site_test_order_version_retention_fk foreign key(finalized_version_id) references public.site_versions(id) on delete set null,
 add constraint site_test_order_terminal_detachment check(status in ('paid','failed') or (owner_user_id is not null and project_id is not null));
-- Retain original publication timestamp even when its version association is cleared.
alter table private.site_test_payment_orders drop constraint site_test_payment_finalized_publication_pair_check,
 add constraint site_test_payment_finalized_publication_pair_check check(
 (finalized_version_id is null and (finalized_published_at is null or status in ('paid','failed')))
 or (finalized_version_id is not null and finalized_published_at is not null));

alter table private.site_test_payment_upgrade_orders
 alter column owner_user_id drop not null,alter column project_id drop not null,alter column published_version_id drop not null,
 drop constraint site_test_payment_upgrade_orders_owner_user_id_fkey,
 drop constraint site_test_payment_upgrade_orders_project_id_fkey,
 drop constraint site_test_payment_upgrade_orders_published_version_id_fkey;
alter table private.site_test_payment_upgrade_orders
 add constraint site_test_payment_upgrade_orders_owner_user_id_fkey foreign key(owner_user_id) references auth.users(id) on delete set null,
 add constraint site_test_payment_upgrade_orders_project_id_fkey foreign key(project_id) references public.site_projects(id) on delete set null,
 add constraint site_test_payment_upgrade_orders_published_version_id_fkey foreign key(published_version_id) references public.site_versions(id) on delete set null,
 add constraint site_test_upgrade_terminal_detachment check(status in ('paid','failed') or (owner_user_id is not null and project_id is not null and published_version_id is not null));

alter table private.site_publishing_orders alter column owner_user_id drop not null,alter column project_id drop not null;
alter table private.site_publishing_orders
 add constraint site_legacy_order_owner_retention_fk foreign key(owner_user_id) references auth.users(id) on delete set null,
 add constraint site_legacy_order_project_retention_fk foreign key(project_id) references public.site_projects(id) on delete set null,
 add constraint site_legacy_order_terminal_detachment check(status in ('paid','failed') or (owner_user_id is not null and project_id is not null));

-- One trial claim remains bound to the same account even after project removal.
-- Full Auth deletion removes that account's claim; no email fingerprint is retained.
alter table private.site_account_trial_claims alter column claimed_project_id drop not null;
alter table private.site_account_trial_claims
 add constraint site_trial_claim_owner_retention_fk foreign key(owner_user_id) references auth.users(id) on delete cascade,
 add constraint site_trial_claim_project_retention_fk foreign key(claimed_project_id) references public.site_projects(id) on delete set null;
create function private.guard_test_trial_claim_retention()
returns trigger language plpgsql security definer set search_path='' as $fn$
begin
 if (new.owner_user_id,new.claimed_at,new.trial_ends_at,new.created_at) is distinct from (old.owner_user_id,old.claimed_at,old.trial_ends_at,old.created_at)
 or (new.claimed_project_id is not null and new.claimed_project_id is distinct from old.claimed_project_id)
 then raise exception 'trial_claim_immutable' using errcode='23514';end if;
 return new;
end;$fn$;
revoke all on function private.guard_test_trial_claim_retention() from public,anon,authenticated,service_role;
create trigger site_trial_claim_retention_guard before update on private.site_account_trial_claims for each row execute function private.guard_test_trial_claim_retention();

create function private.guard_test_financial_association_retention()
returns trigger language plpgsql security definer set search_path='' as $fn$
declare previous jsonb:=to_jsonb(old); proposed jsonb:=to_jsonb(new); col text; changed boolean:=false;
begin
 foreach col in array tg_argv loop
   if proposed->col is distinct from previous->col then
     -- First successful base finalization assigns its version exactly once.
     -- A detached or already paid order can never use this exception.
     if tg_table_name='site_test_payment_orders' and col='finalized_version_id'
        and previous->col='null'::jsonb and proposed->col is distinct from 'null'::jsonb
        and old.status='created' and new.status='paid'
        and new.owner_user_id is not null and new.project_id is not null
        and (new.owner_user_id,new.project_id)=(old.owner_user_id,old.project_id)
        and exists(select 1 from public.site_versions v
          where v.id=(proposed->>col)::uuid and v.owner_user_id=new.owner_user_id and v.project_id=new.project_id)
     then continue;end if;
     if proposed->col is distinct from 'null'::jsonb then
       raise exception 'financial_association_immutable' using errcode='23514';
     end if;
     changed:=true;
   end if;
 end loop;
 if changed then
   if old.status not in ('paid','failed') or new.status is distinct from old.status then
     raise exception 'site_payment_resolution_required_before_deletion' using errcode='55000';end if;
   if previous-tg_argv is distinct from proposed-tg_argv then
     raise exception 'financial_facts_must_survive_detachment' using errcode='23514';end if;
 end if;
 return new;
end;$fn$;
revoke all on function private.guard_test_financial_association_retention() from public,anon,authenticated,service_role;
create trigger site_test_order_retention_guard before update on private.site_test_payment_orders for each row
 execute function private.guard_test_financial_association_retention('owner_user_id','project_id','finalized_version_id');
create trigger site_test_upgrade_retention_guard before update on private.site_test_payment_upgrade_orders for each row
 execute function private.guard_test_financial_association_retention('owner_user_id','project_id','published_version_id');
create trigger site_legacy_order_retention_guard before update on private.site_publishing_orders for each row
 execute function private.guard_test_financial_association_retention('owner_user_id','project_id');
commit;
