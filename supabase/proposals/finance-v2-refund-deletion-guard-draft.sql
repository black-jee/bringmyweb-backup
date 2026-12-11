-- Draft: protect unresolved financial activity during deletion.
-- Existing customer deletion and storage cleanup must continue for resolved
-- accounts. No data deletion or indefinite retention policy is authorized.
begin;
create function private.finance_v2_refund_deletion_pending(p_owner uuid)
returns boolean language sql stable security definer set search_path='' as $f$
 select p_owner is null
 or exists(select 1 from private.finance_v2_refund_requests r where r.account_id=p_owner and r.status in ('requested','approved'))
 or exists(select 1 from private.finance_v2_orders o where o.account_id=p_owner and o.payment_mode='test'
 and (o.status='reserved'
 or (exists(select 1 from private.finance_v2_captures c where c.order_id=o.id)
 and not exists(select 1 from private.finance_v2_settlements s where s.order_id=o.id)
 and not exists(select 1 from private.finance_v2_refund_completions k where k.order_id=o.id and k.cumulative_minor=o.amount_minor))
 or (select coalesce(sum(f.amount_minor),0) from private.finance_v2_refunds f where f.order_id=o.id)
 <> (select coalesce(sum(k.refunded_minor),0) from private.finance_v2_refund_completions k where k.order_id=o.id)))
 or exists(select 1 from private.finance_v2_net_withdrawal_requests w join private.bmw_affiliates a on a.id=w.affiliate_id where a.owner_user_id=p_owner and w.status in ('requested','approved'))
$f$;
create function private.finance_v2_guard_refund_deletion()
returns trigger language plpgsql security definer set search_path='' as $f$
declare v_owner uuid;
begin
 if tg_table_schema='auth' and tg_table_name='users' and tg_op='DELETE' then v_owner:=old.id;
 elsif tg_table_schema='private' and tg_table_name='account_deletion_jobs' and tg_op='INSERT' then v_owner:=new.user_id;
 else raise exception 'refund_deletion_guard_wrong_target';end if;
 if v_owner is null then raise exception 'refund_deletion_owner_required';end if;
 perform pg_advisory_xact_lock(hashtextextended(v_owner::text,0));
 if private.finance_v2_refund_deletion_pending(v_owner) then raise exception 'finance_v2_resolution_required_before_deletion' using errcode='55000';end if;
 if tg_op='DELETE' then return old;end if;
 return new;
end $f$;
create trigger finance_v2_refund_deletion_guard before insert on private.account_deletion_jobs for each row execute function private.finance_v2_guard_refund_deletion();
create trigger finance_v2_refund_auth_deletion_guard before delete on auth.users for each row execute function private.finance_v2_guard_refund_deletion();
revoke all on function private.finance_v2_refund_deletion_pending(uuid),private.finance_v2_guard_refund_deletion() from public,anon,authenticated,service_role;
commit;
