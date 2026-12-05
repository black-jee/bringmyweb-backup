-- Review only: install after trial and Live checkout modules. No existing data changes.
begin;
do $guard$
begin
 if md5(pg_get_functiondef('public.prepare_account_deletion(uuid)'::regprocedure)) is distinct from 'a12cd50cbcc14f88733007ea378929a3' then raise exception 'live_deletion_baseline_changed';end if;
end;$guard$;
create function private.site_live_account_has_unresolved_payment(p_owner uuid)
returns boolean language sql security definer set search_path='' as $fn$
 select p_owner is null or exists(select 1 from private.site_publishing_orders o where o.owner_user_id=p_owner and o.status in ('pending','requesting','provider_unknown','created'))
 or exists(select 1 from private.site_live_payment_upgrade_orders o where o.owner_user_id=p_owner and o.status in ('reserved','provider_unknown','created'));
$fn$;
revoke all on function private.site_live_account_has_unresolved_payment(uuid) from public,anon,authenticated,service_role;
do $patch$
declare src text; a text:='  insert into private.account_deletion_jobs(user_id)';
begin
 src:=pg_get_functiondef('public.prepare_account_deletion(uuid)'::regprocedure);
 if length(src)-length(replace(src,a,''))<>length(a) then raise exception 'live_deletion_anchor_changed';end if;
 execute replace(src,a,$new$  if exists(select 1 from public.profiles p where p.id=p_user_id and p.platform_role='owner') then
    raise exception 'platform owner accounts are protected' using errcode='42501';
  end if;
  if private.site_live_account_has_unresolved_payment(p_user_id) then
    raise exception 'site_payment_resolution_required_before_deletion' using errcode='55000';
  end if;
$new$||a);
end;$patch$;
revoke all on function public.prepare_account_deletion(uuid) from public,anon,authenticated;
grant execute on function public.prepare_account_deletion(uuid) to service_role;

create function private.guard_live_account_deletion_job()
returns trigger language plpgsql security definer set search_path='' as $fn$
begin
 perform pg_advisory_xact_lock(hashtextextended(new.user_id::text,0));
 if private.site_live_account_has_unresolved_payment(new.user_id) then raise exception 'site_payment_resolution_required_before_deletion' using errcode='55000';end if;
 return new;
end;$fn$;
revoke all on function private.guard_live_account_deletion_job() from public,anon,authenticated,service_role;
create trigger site_live_deletion_job_guard before insert on private.account_deletion_jobs for each row execute function private.guard_live_account_deletion_job();

alter table private.site_publishing_orders add constraint live_base_terminal_detachment check(status in ('paid','failed') or (owner_user_id is not null and project_id is not null));
alter table private.site_live_payment_upgrade_orders
 alter column owner_user_id drop not null,alter column project_id drop not null,alter column published_version_id drop not null,
 drop constraint site_live_payment_upgrade_orders_owner_user_id_fkey,
 drop constraint site_live_payment_upgrade_orders_project_id_fkey,
 drop constraint site_live_payment_upgrade_orders_published_version_id_fkey;
alter table private.site_live_payment_upgrade_orders
 add constraint site_live_payment_upgrade_orders_owner_user_id_fkey foreign key(owner_user_id) references auth.users(id) on delete set null,
 add constraint site_live_payment_upgrade_orders_project_id_fkey foreign key(project_id) references public.site_projects(id) on delete set null,
 add constraint site_live_payment_upgrade_orders_published_version_id_fkey foreign key(published_version_id) references public.site_versions(id) on delete set null,
 add constraint live_upgrade_terminal_detachment check(status in ('paid','failed') or (owner_user_id is not null and project_id is not null and published_version_id is not null));

create function private.guard_live_financial_detachment()
returns trigger language plpgsql security definer set search_path='' as $fn$
declare previous jsonb:=to_jsonb(old); proposed jsonb:=to_jsonb(new); col text; changed boolean:=false;
begin
 foreach col in array tg_argv loop
  if proposed->col is distinct from previous->col then
   if proposed->col is distinct from 'null'::jsonb then raise exception 'financial_association_immutable' using errcode='23514';end if;
   changed:=true;
  end if;
 end loop;
 if changed then
  if old.status not in ('paid','failed') or new.status is distinct from old.status then raise exception 'site_payment_resolution_required_before_deletion' using errcode='55000';end if;
  if previous-tg_argv is distinct from proposed-tg_argv then raise exception 'financial_facts_must_survive_detachment' using errcode='23514';end if;
 end if;
 return new;
end;$fn$;
revoke all on function private.guard_live_financial_detachment() from public,anon,authenticated,service_role;
create trigger site_live_base_detachment_guard before update of owner_user_id,project_id on private.site_publishing_orders for each row execute function private.guard_live_financial_detachment('owner_user_id','project_id');
create trigger site_live_upgrade_detachment_guard before update of owner_user_id,project_id,published_version_id on private.site_live_payment_upgrade_orders for each row execute function private.guard_live_financial_detachment('owner_user_id','project_id','published_version_id');

-- Preserve the review and its order evidence; redact free-form personal text
-- when the Auth association disappears. The review remains an investigation.
alter table private.site_live_payment_refund_reviews alter column owner_user_id drop not null,alter column project_id drop not null,
 add constraint live_review_owner_retention_fk foreign key(owner_user_id) references auth.users(id) on delete set null,
 add constraint live_review_project_retention_fk foreign key(project_id) references public.site_projects(id) on delete set null;
create function private.guard_live_review_detachment()
returns trigger language plpgsql security definer set search_path='' as $fn$
begin
 if (new.id,new.publishing_order_id,new.upgrade_order_id,new.created_at) is distinct from (old.id,old.publishing_order_id,old.upgrade_order_id,old.created_at)
 or (new.owner_user_id is not null and new.owner_user_id is distinct from old.owner_user_id)
 or (new.project_id is not null and new.project_id is distinct from old.project_id)
 then raise exception 'review_identity_immutable' using errcode='23514';end if;
 if old.owner_user_id is not null and new.owner_user_id is null then new.reason:='[Account deleted; customer text removed]';
 elsif new.reason is distinct from old.reason then raise exception 'review_reason_immutable' using errcode='23514';end if;
 if (new.owner_user_id,new.project_id) is distinct from (old.owner_user_id,old.project_id) and new.status is distinct from old.status then raise exception 'review_status_must_survive_detachment' using errcode='23514';end if;
 return new;
end;$fn$;
revoke all on function private.guard_live_review_detachment() from public,anon,authenticated,service_role;
create trigger live_review_detachment_guard before update on private.site_live_payment_refund_reviews for each row execute function private.guard_live_review_detachment();
commit;
