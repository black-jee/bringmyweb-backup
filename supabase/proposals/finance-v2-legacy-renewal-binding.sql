-- Proposed private binding and observation ledger. No checkout or settlement entrypoint
-- is changed here. Requires the legacy anchor and window proposals. Direct fixed
-- purchases only; upgrade credit chains must be reconciled separately.
create table private.finance_v2_legacy_bindings(
 order_id uuid primary key references private.finance_v2_orders(id),
 account_id uuid not null, project_id uuid not null, package_id text not null,
 source_order_id uuid not null, anchor jsonb not null, prior_billing jsonb not null, order_snapshot jsonb not null,
 bound_at timestamptz not null default clock_timestamp(),
 check(package_id in ('tpl_biostudio_v1','tpl_skillbridge_education_v1')),
 check(jsonb_typeof(anchor)='object' and jsonb_typeof(prior_billing)='object' and jsonb_typeof(order_snapshot)='object')
);
create table private.finance_v2_legacy_observations(
 id uuid primary key default gen_random_uuid(),
 order_id uuid not null references private.finance_v2_legacy_bindings(order_id),
 evidence_hash text not null check(evidence_hash ~ '^[0-9a-f]{64}$'),
 observed_at timestamptz not null default clock_timestamp()
);
create index finance_v2_legacy_observation_recent on private.finance_v2_legacy_observations(order_id,observed_at desc);
alter table private.finance_v2_legacy_bindings enable row level security;
alter table private.finance_v2_legacy_observations enable row level security;
revoke all on private.finance_v2_legacy_bindings,private.finance_v2_legacy_observations from public,anon,authenticated,service_role;

create function private.finance_v2_legacy_append_only() returns trigger
language plpgsql set search_path='' as $$
begin raise exception 'finance_v2_legacy_evidence_immutable' using errcode='23514';end $$;
revoke all on function private.finance_v2_legacy_append_only() from public,anon,authenticated,service_role;
create trigger finance_v2_legacy_binding_immutable before update or delete on private.finance_v2_legacy_bindings
for each row execute function private.finance_v2_legacy_append_only();
create trigger finance_v2_legacy_observation_immutable before update or delete on private.finance_v2_legacy_observations
for each row execute function private.finance_v2_legacy_append_only();

-- All mutation helpers are internal invoker functions, inaccessible to API roles.
-- The eventual reviewed privileged caller must hold the same account/project locks.
create function private.finance_v2_bind_legacy_order(p_order uuid,p_actor uuid) returns jsonb
language plpgsql set search_path='' as $$
declare o private.finance_v2_orders%rowtype; b public.site_billing_accounts%rowtype;
 saved private.finance_v2_legacy_bindings%rowtype; current_anchor jsonb;
begin
 if p_actor is null then raise exception 'finance_v2_legacy_identity_required' using errcode='42501';end if;
 perform pg_advisory_xact_lock(hashtextextended(p_actor::text,0));
 select * into o from private.finance_v2_orders where id=p_order and account_id=p_actor for update;
 if not found then raise exception 'finance_v2_legacy_order_not_owned' using errcode='42501';end if;
 perform pg_advisory_xact_lock(hashtextextended(o.project_id::text,0));
 if not exists(select 1 from auth.users u where u.id=p_actor and (u.banned_until is null or u.banned_until<=clock_timestamp()) and coalesce(u.raw_app_meta_data->>'account_suspended','false')<>'true' and not exists(select 1 from private.account_deletion_jobs j where j.user_id=u.id)) then raise exception 'finance_v2_legacy_account_unavailable' using errcode='42501';end if;
 if o.status<>'reserved' or o.price_reason<>'regular' or o.amount_minor<>o.regular_minor or o.payment_mode<>'test'
 or not exists(select 1 from public.site_drafts d where d.id=o.draft_id and d.project_id=o.project_id and d.owner_user_id=o.account_id and d.package_id=o.package_id and d.revision=o.draft_revision)
 then raise exception 'finance_v2_legacy_order_invalid' using errcode='55000';end if;
 select * into strict b from public.site_billing_accounts where project_id=o.project_id and owner_user_id=p_actor for update;
 current_anchor:=private.finance_v2_legacy_anchor(o.project_id,p_actor,clock_timestamp());
 if current_anchor is null or current_anchor->>'source_kind'<>'fixed_purchase' or current_anchor->>'package_id' is distinct from o.package_id
 then raise exception 'finance_v2_legacy_source_review_required' using errcode='55000';end if;
 select * into saved from private.finance_v2_legacy_bindings where order_id=o.id;
 if found then
  if saved.anchor is distinct from current_anchor or saved.account_id<>p_actor or saved.project_id<>o.project_id or saved.package_id<>o.package_id or saved.order_snapshot is distinct from to_jsonb(o) then raise exception 'finance_v2_legacy_binding_changed' using errcode='55000';end if;
  return saved.anchor;
 end if;
 if exists(select 1 from private.finance_v2_provider_orders p where p.order_id=o.id) then raise exception 'finance_v2_legacy_bind_before_provider' using errcode='55000';end if;
 insert into private.finance_v2_legacy_bindings(order_id,account_id,project_id,package_id,source_order_id,anchor,prior_billing,order_snapshot)
 values(o.id,p_actor,o.project_id,o.package_id,(current_anchor->>'source_order_id')::uuid,current_anchor,to_jsonb(b),to_jsonb(o));
 return current_anchor;
end $$;
revoke all on function private.finance_v2_bind_legacy_order(uuid,uuid) from public,anon,authenticated,service_role;

-- Call only from a trusted server after a fresh exact Razorpay GET verification.
-- The SQL layer checks identity again; it does NOT independently contact Razorpay.
create function private.finance_v2_observe_legacy_capture(p_order uuid,p_actor uuid,p_source uuid,p_provider_order text,p_provider_payment text,p_amount integer,p_currency text,p_hash text)
returns uuid language plpgsql set search_path='' as $$
declare a jsonb; observed_id uuid;
begin
 if p_hash is null or p_hash !~ '^[0-9a-f]{64}$' then raise exception 'finance_v2_legacy_invalid_evidence_hash' using errcode='22023';end if;
 a:=private.finance_v2_bind_legacy_order(p_order,p_actor);
 if p_source is distinct from (a->>'source_order_id')::uuid or p_provider_order is distinct from a->>'provider_order_id'
 or p_provider_payment is distinct from a->>'provider_payment_id' or p_amount is distinct from (a->>'provider_amount_minor')::int
 or p_currency is distinct from a->>'currency' then raise exception 'finance_v2_legacy_evidence_mismatch' using errcode='23514';end if;
 insert into private.finance_v2_legacy_observations(order_id,evidence_hash) values(p_order,p_hash) returning id into observed_id;
 return observed_id;
end $$;
revoke all on function private.finance_v2_observe_legacy_capture(uuid,uuid,uuid,text,text,integer,text,text) from public,anon,authenticated,service_role;

-- Internal settlement precondition only. A fresh observation is necessary but
-- NOT sufficient: refund/dispute continuity and captured NEW payment still required.
create function private.finance_v2_legacy_bound_window(p_order uuid,p_actor uuid) returns jsonb
language plpgsql set search_path='' as $$
declare o private.finance_v2_orders%rowtype; b private.finance_v2_legacy_bindings%rowtype;
 w jsonb; at_time timestamptz;
begin
 if p_actor is null then return null;end if;
 perform pg_advisory_xact_lock(hashtextextended(p_actor::text,0));
 select * into o from private.finance_v2_orders where id=p_order and account_id=p_actor for update;
 if not found or o.status<>'reserved' or o.price_reason<>'regular' or o.amount_minor<>o.regular_minor then return null;end if;
 perform pg_advisory_xact_lock(hashtextextended(o.project_id::text,0));
 select * into b from private.finance_v2_legacy_bindings where order_id=o.id and account_id=p_actor and project_id=o.project_id and package_id=o.package_id;
 if not found or b.order_snapshot is distinct from to_jsonb(o) then return null;end if;
 -- Recheck the exact draft, actor and locked financial anchor before use.
 if private.finance_v2_bind_legacy_order(p_order,p_actor) is distinct from b.anchor then return null;end if;
 at_time:=clock_timestamp();
 if not exists(select 1 from private.finance_v2_legacy_observations z where z.order_id=o.id and z.observed_at>=b.bound_at and z.observed_at<=at_time and z.observed_at>at_time-interval '5 minutes') then return null;end if;
 w:=private.finance_v2_legacy_renewal_window(o.project_id,p_actor,o.package_id,o.duration_days,statement_timestamp());
 if w is null or w->'anchor' is distinct from b.anchor then return null;end if;
 return w;
end $$;
revoke all on function private.finance_v2_legacy_bound_window(uuid,uuid) from public,anon,authenticated,service_role;
-- No provider request, new payment evidence, publishing write or release flag change.
