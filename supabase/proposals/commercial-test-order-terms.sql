-- Proposal only. Do not install until commercial capture and entitlement gates are ready.
create table private.commercial_test_order_terms (
 order_id uuid primary key,
 reservation_id uuid not null unique,
 quote_id uuid not null,
 request_id uuid not null,
 account_id uuid not null,
 project_id uuid not null,
 draft_id uuid not null,
 package_id text not null,
 revision integer not null,
 plan_id text not null,
 duration_days integer not null,
 amount_minor integer not null,
 renewal_minor integer not null,
 currency text not null check(currency='INR'),
 payment_mode text not null check(payment_mode='test'),
 price_reason text not null check(price_reason in ('personal','introductory','standard')),
 offer_id uuid unique,
 frozen_at timestamptz not null,
 check((price_reason='personal')=(offer_id is not null)),
 check(amount_minor between 50000 and 10000000 and renewal_minor>=amount_minor),
 check((plan_id='commercial_test_90d' and duration_days=90) or (plan_id='commercial_test_365d' and duration_days=365)),
 unique(order_id,plan_id,amount_minor,currency,duration_days),
 foreign key(order_id) references private.site_test_payment_orders(id) deferrable initially deferred
);
alter table private.commercial_test_order_terms enable row level security;
revoke all on private.commercial_test_order_terms from public,anon,authenticated,service_role;

alter table private.site_test_payment_orders
 add column commercial_terms_id uuid,
 drop constraint site_test_payment_orders_amount_minor_check,
 drop constraint site_test_payment_orders_duration_days_check,
 drop constraint site_test_payment_orders_plan_id_check,
 drop constraint site_test_payment_plan_amount_check,
 add constraint site_test_order_exact_price_contract check (
   (commercial_terms_id is null and (
      (plan_id='publish_1_month' and amount_minor=30000 and duration_days=30)
      or (plan_id='publish_3_months' and amount_minor=70000 and duration_days=90)
      or (plan_id='publish_6_months' and amount_minor=120000 and duration_days=180)))
   or (commercial_terms_id is not null and commercial_terms_id=id
      and plan_id in ('commercial_test_90d','commercial_test_365d'))),
 add constraint site_test_order_frozen_terms_fk foreign key
 (commercial_terms_id,plan_id,amount_minor,currency,duration_days)
 references private.commercial_test_order_terms(order_id,plan_id,amount_minor,currency,duration_days);

create function private.commercial_test_protect_order_terms()
returns trigger language plpgsql set search_path='' as $$
declare t private.commercial_test_order_terms%rowtype;
begin
 if tg_op='UPDATE' then
   if old.commercial_terms_id is distinct from new.commercial_terms_id then raise exception 'commercial_order_identity_immutable'; end if;
 end if;
 if new.commercial_terms_id is null then return new; end if;
 select * into strict t from private.commercial_test_order_terms where order_id=new.commercial_terms_id;
 if new.client_request_id is distinct from t.request_id
 or (new.owner_user_id is distinct from t.account_id and not (tg_op='UPDATE' and new.owner_user_id is null and new.status in ('paid','failed')))
 or (new.project_id is distinct from t.project_id and not (tg_op='UPDATE' and new.project_id is null and new.status in ('paid','failed'))) then
   raise exception 'commercial_order_identity_mismatch';
 end if;
 return new;
end $$;
create trigger commercial_test_protect_order_terms before insert or update on private.site_test_payment_orders
 for each row execute function private.commercial_test_protect_order_terms();
revoke all on function private.commercial_test_protect_order_terms() from public,anon,authenticated,service_role;

create function private.commercial_test_checkout_state_allowed(p_project uuid,p_owner uuid,p_at timestamptz,p_commercial boolean)
returns boolean language plpgsql security definer set search_path='' as $$
declare state text;
begin
 state:=private.test_checkout_state(p_project,p_owner,p_at);
 if not p_commercial then return state in ('new','trial','renewal'); end if;
 if state in ('new','trial') then return true; end if;
 if state in ('active','renewal') then
   return exists(select 1 from private.commercial_test_acquisitions a where a.account_id=p_owner);
 end if;
 return false;
end $$;
revoke all on function private.commercial_test_checkout_state_allowed(uuid,uuid,timestamptz,boolean) from public,anon,authenticated,service_role;

create function private.commercial_test_accept_reservation(p_reservation uuid,p_quote uuid)
returns jsonb language plpgsql security definer set search_path='' as $$
declare
 actor uuid:=auth.uid();
 r private.commercial_test_reservations%rowtype;
 q private.commercial_test_quotes%rowtype;
 t private.commercial_test_order_terms%rowtype;
 o private.site_test_payment_orders%rowtype;
 current_price jsonb;
 current_offer uuid;
 accepted_at timestamptz;
begin
 if actor is null or not coalesce(private.is_active_account_for_write(),false) then raise insufficient_privilege; end if;
 if current_setting('transaction_isolation')<>'read committed' then raise exception 'commercial_requires_read_committed'; end if;
 perform pg_advisory_xact_lock(hashtextextended('commercial-test-quote:'||actor::text,0));
 select * into strict r from private.commercial_test_reservations where id=p_reservation and account_id=actor and quote_id=p_quote for update;
 select * into t from private.commercial_test_order_terms where reservation_id=r.id and account_id=actor;
 if found then
   select * into strict o from private.site_test_payment_orders where id=t.order_id;
   return to_jsonb(t)||jsonb_build_object('receipt',o.receipt,'order_status',o.status,'provider_order_id',o.provider_order_id);
 end if;
 select * into strict q from private.commercial_test_quotes where id=r.quote_id and account_id=actor;
 perform pg_advisory_xact_lock(hashtextextended('site-test-payment:'||q.project_id::text,0));
 if r.status<>'reserved' or r.expires_at<=clock_timestamp() or q.expires_at<=clock_timestamp() then raise exception 'commercial_reservation_expired_or_released'; end if;
 if not coalesce(private.site_preview_publishing_release_ready(),false) or not coalesce(private.site_studio_schema_installation_ready(),false) then raise insufficient_privilege; end if;
 perform 1 from private.site_test_payment_lane_settings where singleton and enabled for share;
 if not found then raise insufficient_privilege; end if;
 perform 1 from public.site_projects where id=q.project_id and owner_user_id=actor and status in ('draft','published') for update;
 if not found then raise insufficient_privilege; end if;
 perform 1 from public.site_drafts d join public.site_package_releases pr
 on (pr.package_id,pr.package_version,pr.schema_version)=(d.package_id,d.package_version,d.schema_version)
 where d.id=q.draft_id and d.project_id=q.project_id and d.owner_user_id=actor and d.package_id=q.package_id and pr.is_active for share of d,pr;
 if not found then raise insufficient_privilege; end if;
 if not coalesce(private.commercial_test_checkout_state_allowed(q.project_id,actor,clock_timestamp(),true),false)
 or not private.site_legal_public_access_allowed(q.project_id)
 or not private.site_legal_action_allowed(actor,q.project_id,null,null) then raise exception 'commercial_site_not_payable'; end if;
 if exists(select 1 from private.site_test_payment_orders where owner_user_id=actor and status in ('pending','requesting','provider_unknown','created'))
 or exists(select 1 from private.site_test_payment_upgrade_orders where owner_user_id=actor and status in ('reserved','provider_unknown','created')) then raise exception 'commercial_existing_order_requires_resolution'; end if;
 -- Serialize with existing owner catalogue and offer replacement RPCs.
 perform pg_advisory_xact_lock(hashtextextended('commercial-price:'||q.package_id||':'||q.days::text,0));
 perform pg_advisory_xact_lock(hashtextextended(actor::text||q.package_id||q.days::text,0));
 -- Revocation updates the offer row directly, so lock every candidate before rechecking.
 perform 1 from private.commercial_test_private_offers where customer_id=actor and package_id=q.package_id and days=q.days for share;
 current_price:=public.commercial_test_review_my_price(q.draft_id,q.days);
 accepted_at:=clock_timestamp();
 if r.expires_at<=accepted_at or q.expires_at<=accepted_at
 or (current_price->>'revision')::int is distinct from q.revision
 or (current_price->>'due_minor')::int is distinct from q.due_minor
 or (current_price->>'renewal_minor')::int is distinct from q.renewal_minor
 or current_price->>'price_reason' is distinct from q.price_reason then raise exception 'commercial_quote_changed'; end if;
 if q.price_reason='personal' then
   select f.id into current_offer from private.commercial_test_private_offers f
    where f.customer_id=actor and f.package_id=q.package_id and f.days=q.days and f.revision=q.revision
      and f.final_minor=q.due_minor and f.revoked_at is null and f.expires_at>accepted_at
    order by f.created_at desc,f.id limit 1;
   if current_offer is distinct from q.offer_id then raise exception 'commercial_offer_changed'; end if;
 end if;
 insert into private.commercial_test_order_terms(order_id,reservation_id,quote_id,request_id,account_id,project_id,draft_id,package_id,revision,plan_id,duration_days,amount_minor,renewal_minor,currency,payment_mode,price_reason,offer_id,frozen_at)
 values(gen_random_uuid(),r.id,q.id,r.request_id,actor,q.project_id,q.draft_id,q.package_id,q.revision,
 case q.days when 90 then 'commercial_test_90d' when 365 then 'commercial_test_365d' end,
 q.days,q.due_minor,q.renewal_minor,'INR','test',q.price_reason,q.offer_id,accepted_at) returning * into t;
 insert into private.site_test_payment_orders(id,commercial_terms_id,project_id,owner_user_id,client_request_id,plan_id,amount_minor,currency,duration_days,receipt)
 values(t.order_id,t.order_id,t.project_id,t.account_id,t.request_id,t.plan_id,t.amount_minor,t.currency,t.duration_days,'test_'||replace(gen_random_uuid()::text,'-','')) returning * into o;
 update private.commercial_test_reservations set status='submitted' where id=r.id;
 return to_jsonb(t)||jsonb_build_object('receipt',o.receipt,'order_status',o.status,'provider_order_id',o.provider_order_id);
end $$;
alter table private.commercial_test_reservations drop constraint commercial_test_reservations_status_check,
 add constraint commercial_test_reservations_status_check check(status in ('reserved','cancelled','expired','submitted'));
revoke all on function private.commercial_test_accept_reservation(uuid,uuid) from public,anon,authenticated,service_role;
