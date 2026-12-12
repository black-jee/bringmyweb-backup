-- Disposable synthetic exact upgrade capture, legal, clearance, archive and settlement/activation proof.
savepoint full_upgrade_activation_guard_replay;
create table private."commercial_test_upgrade_activation_release" (
"singleton" boolean not null,
"enabled" boolean default false not null
);
alter table private."commercial_test_upgrade_activation_release" enable row level security;
revoke all on private."commercial_test_upgrade_activation_release" from public,anon,authenticated,service_role;

create table private."commercial_test_upgrade_review_archives" (
"job_id" uuid not null,
"clearance_id" uuid not null,
"reviewed_at" timestamp with time zone not null,
"recorded_at" timestamp with time zone default clock_timestamp() not null,
"facts" jsonb not null,
"trace" jsonb not null,
"evidence_digest" text not null
);
alter table private."commercial_test_upgrade_review_archives" enable row level security;
revoke all on private."commercial_test_upgrade_review_archives" from public,anon,authenticated,service_role;

create table private."commercial_test_upgrade_review_jobs" (
"id" uuid default gen_random_uuid() not null,
"reservation_id" uuid not null,
"expected_payments" jsonb not null,
"created_at" timestamp with time zone default clock_timestamp() not null,
"expires_at" timestamp with time zone not null
);
alter table private."commercial_test_upgrade_review_jobs" enable row level security;
revoke all on private."commercial_test_upgrade_review_jobs" from public,anon,authenticated,service_role;

create table private."site_legal_acceptance_settings" (
"singleton" boolean default true not null,
"enabled" boolean default false not null,
"current_version" text
);
alter table private."site_legal_acceptance_settings" enable row level security;
revoke all on private."site_legal_acceptance_settings" from public,anon,authenticated,service_role;

create table private."site_legal_acceptances" (
"owner_user_id" uuid not null,
"project_id" uuid not null,
"draft_id" uuid not null,
"revision" bigint not null,
"policy_version" text not null,
"policy_sha256" text not null,
"accepted_at" timestamp with time zone default statement_timestamp() not null
);
alter table private."site_legal_acceptances" enable row level security;
revoke all on private."site_legal_acceptances" from public,anon,authenticated,service_role;

create table private."site_legal_policy_bundles" (
"version" text not null,
"content_sha256" text not null,
"approved_at" timestamp with time zone not null,
"effective_at" timestamp with time zone not null
);
alter table private."site_legal_policy_bundles" enable row level security;
revoke all on private."site_legal_policy_bundles" from public,anon,authenticated,service_role;

create table private."site_legal_policy_texts" (
"version" text not null,
"content_sha256" text not null,
"policy_text" text not null
);
alter table private."site_legal_policy_texts" enable row level security;
revoke all on private."site_legal_policy_texts" from public,anon,authenticated,service_role;

create table private."site_customer_support_tickets" (
"id" uuid default gen_random_uuid() not null,
"owner_user_id" uuid not null,
"project_id" uuid,
"project_name_snapshot" text,
"project_slug_snapshot" text,
"category" text not null,
"subject" text not null,
"message" text not null,
"status" text default 'new'::text not null,
"created_at" timestamp with time zone default statement_timestamp() not null,
"updated_at" timestamp with time zone default statement_timestamp() not null,
"resolved_at" timestamp with time zone,
"test_refund_payment_id" text,
"request_key" uuid
);
alter table private."site_customer_support_tickets" enable row level security;
revoke all on private."site_customer_support_tickets" from public,anon,authenticated,service_role;
create policy "site_customer_support_tickets_deny_direct_access" on private."site_customer_support_tickets" as permissive for ALL to public using (false) with check (false);
create table public."site_drafts" (
"id" uuid default gen_random_uuid() not null,
"project_id" uuid not null,
"owner_user_id" uuid not null,
"revision" bigint default 1 not null,
"package_id" text not null,
"package_version" text not null,
"schema_version" integer not null,
"document" jsonb not null,
"created_at" timestamp with time zone default now() not null,
"updated_at" timestamp with time zone default now() not null
);
alter table public."site_drafts" enable row level security;
revoke all on public."site_drafts" from public,anon,authenticated,service_role;
grant all on public."site_drafts" to service_role;
grant select on public."site_drafts" to authenticated;
create policy "owners create their site drafts" on public."site_drafts" as permissive for INSERT to "authenticated" with check ((( SELECT private.is_active_account_for_write() AS is_active_account_for_write) AND (( SELECT auth.uid() AS uid) = owner_user_id)));
create policy "owners read their site drafts" on public."site_drafts" as permissive for SELECT to "authenticated" using ((( SELECT private.is_active_account() AS is_active_account) AND (( SELECT auth.uid() AS uid) = owner_user_id)));
create policy "owners update their site drafts" on public."site_drafts" as permissive for UPDATE to "authenticated" using ((( SELECT private.is_active_account_for_write() AS is_active_account_for_write) AND (( SELECT auth.uid() AS uid) = owner_user_id))) with check ((( SELECT private.is_active_account_for_write() AS is_active_account_for_write) AND (( SELECT auth.uid() AS uid) = owner_user_id)));
alter table private."commercial_test_upgrade_activation_release" add constraint "commercial_test_upgrade_activation_release_pkey" PRIMARY KEY (singleton);
alter table private."commercial_test_upgrade_activation_release" add constraint "commercial_test_upgrade_activation_release_singleton_check" CHECK (singleton);
alter table private."commercial_test_upgrade_review_archives" add constraint "commercial_test_upgrade_review_archives_check" CHECK (isfinite(reviewed_at) AND reviewed_at <= recorded_at);
alter table private."commercial_test_upgrade_review_archives" add constraint "commercial_test_upgrade_review_archives_clearance_id_key" UNIQUE (clearance_id);
alter table private."commercial_test_upgrade_review_archives" add constraint "commercial_test_upgrade_review_archives_evidence_digest_check" CHECK (evidence_digest ~ '^[0-9a-f]{64}$'::text);
alter table private."commercial_test_upgrade_review_archives" add constraint "commercial_test_upgrade_review_archives_facts_check" CHECK (jsonb_typeof(facts) = 'array'::text);
alter table private."commercial_test_upgrade_review_archives" add constraint "commercial_test_upgrade_review_archives_pkey" PRIMARY KEY (job_id);
alter table private."commercial_test_upgrade_review_archives" add constraint "commercial_test_upgrade_review_archives_trace_check" CHECK (jsonb_typeof(trace) = 'array'::text AND jsonb_array_length(trace) >= 1 AND jsonb_array_length(trace) <= 500);
alter table private."commercial_test_upgrade_review_jobs" add constraint "commercial_test_upgrade_review_jobs_check" CHECK (isfinite(created_at) AND expires_at = (created_at + '00:02:00'::interval));
alter table private."commercial_test_upgrade_review_jobs" add constraint "commercial_test_upgrade_review_jobs_expected_payments_check" CHECK (jsonb_typeof(expected_payments) = 'array'::text AND jsonb_array_length(expected_payments) >= 2 AND jsonb_array_length(expected_payments) <= 33);
alter table private."commercial_test_upgrade_review_jobs" add constraint "commercial_test_upgrade_review_jobs_pkey" PRIMARY KEY (id);
alter table private."site_legal_acceptance_settings" add constraint "site_legal_acceptance_settings_check" CHECK (NOT enabled OR current_version IS NOT NULL);
alter table private."site_legal_acceptance_settings" add constraint "site_legal_acceptance_settings_pkey" PRIMARY KEY (singleton);
alter table private."site_legal_acceptance_settings" add constraint "site_legal_acceptance_settings_singleton_check" CHECK (singleton);
alter table private."site_legal_acceptances" add constraint "site_legal_acceptances_pkey" PRIMARY KEY (owner_user_id, project_id, draft_id, revision, policy_version);
alter table private."site_legal_acceptances" add constraint "site_legal_acceptances_revision_check" CHECK (revision > 0);
alter table private."site_legal_policy_bundles" add constraint "site_legal_policy_bundles_check" CHECK (effective_at >= approved_at);
alter table private."site_legal_policy_bundles" add constraint "site_legal_policy_bundles_content_sha256_check" CHECK (content_sha256 ~ '^[0-9a-f]{64}$'::text);
alter table private."site_legal_policy_bundles" add constraint "site_legal_policy_bundles_pkey" PRIMARY KEY (version);
alter table private."site_legal_policy_bundles" add constraint "site_legal_policy_bundles_version_check" CHECK (char_length(version) >= 1 AND char_length(version) <= 80);
alter table private."site_legal_policy_bundles" add constraint "site_legal_policy_bundles_version_content_sha256_key" UNIQUE (version, content_sha256);
alter table private."site_legal_policy_texts" add constraint "site_legal_policy_texts_check" CHECK (content_sha256 = encode(sha256(convert_to(policy_text, 'UTF8'::name)), 'hex'::text));
alter table private."site_legal_policy_texts" add constraint "site_legal_policy_texts_pkey" PRIMARY KEY (version);
alter table private."site_legal_policy_texts" add constraint "site_legal_policy_texts_policy_text_check" CHECK (octet_length(policy_text) >= 1 AND octet_length(policy_text) <= 262144);
alter table private."site_customer_support_tickets" add constraint "site_customer_support_resolved_state_check" CHECK ((status = ANY (ARRAY['resolved'::text, 'closed'::text])) = (resolved_at IS NOT NULL));
alter table private."site_customer_support_tickets" add constraint "site_customer_support_tickets_category_check" CHECK (category = ANY (ARRAY['technical_issue'::text, 'billing_question'::text, 'feature_request'::text, 'general_feedback'::text, 'other'::text]));
alter table private."site_customer_support_tickets" add constraint "site_customer_support_tickets_message_check" CHECK (char_length(message) >= 5 AND char_length(message) <= 4000);
alter table private."site_customer_support_tickets" add constraint "site_customer_support_tickets_pkey" PRIMARY KEY (id);
alter table private."site_customer_support_tickets" add constraint "site_customer_support_tickets_status_check" CHECK (status = ANY (ARRAY['new'::text, 'in_progress'::text, 'resolved'::text, 'closed'::text]));
alter table private."site_customer_support_tickets" add constraint "site_customer_support_tickets_subject_check" CHECK (char_length(subject) >= 3 AND char_length(subject) <= 120);
alter table private."site_customer_support_tickets" add constraint "site_customer_support_tickets_test_refund_payment_id_key" UNIQUE (test_refund_payment_id);
alter table public."site_drafts" add constraint "site_drafts_document_check" CHECK (jsonb_typeof(document) = 'object'::text);
alter table public."site_drafts" add constraint "site_drafts_pkey" PRIMARY KEY (id);
alter table public."site_drafts" add constraint "site_drafts_project_id_key" UNIQUE (project_id);
alter table public."site_drafts" add constraint "site_drafts_revision_check" CHECK (revision >= 1);
alter table public."site_drafts" add constraint "site_drafts_schema_version_check" CHECK (schema_version > 0);
alter table private."commercial_test_upgrade_review_archives" add constraint "commercial_test_upgrade_review_archives_clearance_id_fkey" FOREIGN KEY (clearance_id) REFERENCES private.commercial_test_upgrade_clearances(id);
alter table private."commercial_test_upgrade_review_archives" add constraint "commercial_test_upgrade_review_archives_job_id_fkey" FOREIGN KEY (job_id) REFERENCES private.commercial_test_upgrade_review_jobs(id);
alter table private."commercial_test_upgrade_review_jobs" add constraint "commercial_test_upgrade_review_jobs_reservation_id_fkey" FOREIGN KEY (reservation_id) REFERENCES private.commercial_test_upgrade_captures(reservation_id);
alter table private."site_legal_acceptance_settings" add constraint "site_legal_acceptance_settings_current_version_fkey" FOREIGN KEY (current_version) REFERENCES private.site_legal_policy_bundles(version);
alter table private."site_legal_acceptances" add constraint "site_legal_acceptances_policy_version_policy_sha256_fkey" FOREIGN KEY (policy_version, policy_sha256) REFERENCES private.site_legal_policy_bundles(version, content_sha256);
alter table private."site_legal_policy_texts" add constraint "site_legal_policy_texts_version_content_sha256_fkey" FOREIGN KEY (version, content_sha256) REFERENCES private.site_legal_policy_bundles(version, content_sha256);
alter table private."site_customer_support_tickets" add constraint "site_customer_support_tickets_owner_user_id_fkey" FOREIGN KEY (owner_user_id) REFERENCES auth.users(id) ON DELETE CASCADE;
alter table private."site_customer_support_tickets" add constraint "site_customer_support_tickets_project_id_fkey" FOREIGN KEY (project_id) REFERENCES site_projects(id) ON DELETE SET NULL;
alter table public."site_drafts" add constraint "site_drafts_owner_user_id_fkey" FOREIGN KEY (owner_user_id) REFERENCES auth.users(id) ON DELETE CASCADE;
alter table public."site_drafts" add constraint "site_drafts_package_id_package_version_schema_version_fkey" FOREIGN KEY (package_id, package_version, schema_version) REFERENCES site_package_releases(package_id, package_version, schema_version);
alter table public."site_drafts" add constraint "site_drafts_project_id_fkey" FOREIGN KEY (project_id) REFERENCES site_projects(id) ON DELETE CASCADE;
CREATE OR REPLACE FUNCTION private.commercial_test_require_archived_upgrade_review(p_reservation uuid, p_clearance uuid)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
begin
 if not exists(
  select 1 from private.commercial_test_upgrade_clearances c
  join private.commercial_test_upgrade_review_archives a on a.clearance_id=c.id
  join private.commercial_test_upgrade_review_jobs j on j.id=a.job_id
  where c.id=p_clearance and c.reservation_id=p_reservation and j.reservation_id=p_reservation
   and a.reviewed_at=c.verified_at and a.facts=c.facts and a.evidence_digest=c.evidence_digest
   and a.reviewed_at>=j.created_at and a.recorded_at>=a.reviewed_at and a.recorded_at<=j.expires_at
 ) then raise exception 'commercial_upgrade_archived_review_required';end if;
end $function$;
revoke all on function private.commercial_test_require_archived_upgrade_review(p_reservation uuid, p_clearance uuid) from public,anon,authenticated,service_role;
CREATE OR REPLACE FUNCTION private.commercial_test_require_upgrade_clearance(p_reservation uuid, p_clearance uuid)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare e private.commercial_test_upgrade_clearances%rowtype; r private.commercial_test_upgrade_reservations%rowtype; cp private.commercial_test_upgrade_captures%rowtype; expected jsonb; received jsonb;
begin
 select * into strict r from private.commercial_test_upgrade_reservations where id=p_reservation;
 select * into strict cp from private.commercial_test_upgrade_captures where reservation_id=r.id;
 select * into e from private.commercial_test_upgrade_clearances where id=p_clearance and reservation_id=r.id;
 if not found or e.verified_at<cp.verified_at or e.verified_at>clock_timestamp() or e.verified_at<clock_timestamp()-interval '2 minutes'
 then raise exception 'commercial_upgrade_clearance_unavailable';end if;
 -- Compare every credited source plus the captured difference, including exact
 -- amount/currency/order/payment identity and independently complete inventories.
 select jsonb_agg(jsonb_build_object('provider_order_id',x.provider_order_id,'provider_payment_id',x.provider_payment_id,
 'captured_minor',x.amount_minor,'currency','INR','mode','test','refunded_minor',0,'pending_refunds',0,
 'open_disputes',0,'refund_inventory_complete',true,'dispute_inventory_complete',true) order by x.provider_payment_id)
 into expected from (
  select s.provider_order_id,s.provider_payment_id,t.amount_minor from jsonb_array_elements(r.review->'credit_segments') a(x)
  join private.commercial_test_settlements s on s.order_id=(a.x->>'order_id')::uuid
  join private.commercial_test_order_terms t on t.order_id=s.order_id
  union all
  select po.provider_order_id,cp.provider_payment_id,cp.amount_minor from private.commercial_test_upgrade_provider_orders po where po.reservation_id=r.id
 ) x;
 select jsonb_agg(a.x order by a.x->>'provider_payment_id') into received from jsonb_array_elements(e.facts) a(x);
 if expected is null or received is distinct from expected or jsonb_array_length(expected)<>jsonb_array_length(r.review->'credit_segments')+1
 then raise exception 'commercial_upgrade_clearance_mismatch';end if;
end $function$;
revoke all on function private.commercial_test_require_upgrade_clearance(p_reservation uuid, p_clearance uuid) from public,anon,authenticated,service_role;
CREATE OR REPLACE FUNCTION private.commercial_test_upgrade_segment_credit(p_amount_minor integer, p_start timestamp with time zone, p_end timestamp with time zone, p_as_of timestamp with time zone)
 RETURNS bigint
 LANGUAGE plpgsql
 IMMUTABLE
 SET search_path TO ''
AS $function$
declare duration_seconds numeric; remaining_seconds numeric;
begin
 if p_amount_minor is null or p_amount_minor<=0 or p_start is null or p_end is null
 or p_as_of is null or not isfinite(p_start) or not isfinite(p_end) or not isfinite(p_as_of)
 or p_end<=p_start then raise exception 'commercial_upgrade_credit_input_invalid' using errcode='22023'; end if;
 duration_seconds:=extract(epoch from p_end-p_start);
 remaining_seconds:=greatest(0,extract(epoch from p_end-greatest(p_start,p_as_of)));
 return floor(p_amount_minor::numeric*remaining_seconds/duration_seconds)::bigint;
end $function$;
revoke all on function private.commercial_test_upgrade_segment_credit(p_amount_minor integer, p_start timestamp with time zone, p_end timestamp with time zone, p_as_of timestamp with time zone) from public,anon,authenticated,service_role;
CREATE OR REPLACE FUNCTION private.site_legal_action_allowed(p_owner uuid, p_project uuid, p_draft uuid, p_revision bigint)
 RETURNS boolean
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare v_enabled boolean;v_version text;v_hash text;v_draft uuid;v_revision bigint;
begin
 -- Call only after the canonical account/project locks. Disabled is an
 -- explicit singleton state; missing or malformed settings fail closed.
 if current_setting('transaction_isolation') <> 'read committed' then return false;end if;
 select enabled,current_version into v_enabled,v_version from private.site_legal_acceptance_settings where singleton for share;
 if not found then return false;end if;
 if not v_enabled then return true;end if;
 if p_owner is null or p_project is null or (p_draft is null)<>(p_revision is null) then return false;end if;
 select b.content_sha256 into v_hash from private.site_legal_policy_bundles b
 join private.site_legal_policy_texts t on (t.version,t.content_sha256)=(b.version,b.content_sha256)
 where b.version=v_version and b.effective_at<=statement_timestamp() for share of b,t;
 if not found then return false;end if;
 select d.id,d.revision into v_draft,v_revision from public.site_drafts d
 join public.site_projects p on p.id=d.project_id and p.owner_user_id=d.owner_user_id
 where d.project_id=p_project and d.owner_user_id=p_owner
 and (p_draft is null or (d.id=p_draft and d.revision=p_revision)) for share of d;
 if not found then return false;end if;
 return exists(select 1 from private.site_legal_acceptances a where a.owner_user_id=p_owner and a.project_id=p_project and a.draft_id=v_draft and a.revision=v_revision and a.policy_version=v_version and a.policy_sha256=v_hash);
end $function$;
revoke all on function private.site_legal_action_allowed(p_owner uuid, p_project uuid, p_draft uuid, p_revision bigint) from public,anon,authenticated,service_role;
CREATE OR REPLACE FUNCTION private.commercial_test_validate_upgrade_capture(p_reservation uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
 r private.commercial_test_upgrade_reservations%rowtype;
 i private.commercial_test_upgrade_submission_intents%rowtype;
 po private.commercial_test_upgrade_provider_orders%rowtype;
 cp private.commercial_test_upgrade_captures%rowtype;
 actor uuid; as_of timestamptz; b public.site_billing_accounts%rowtype;
 pub public.site_publications%rowtype; v public.site_versions%rowtype;
 c private.commercial_test_settlements%rowtype; t private.commercial_test_order_terms%rowtype;
 o private.site_test_payment_orders%rowtype; price private.commercial_price_revisions%rowtype;
 provider text; seen uuid[]:='{}'; expected_end timestamptz; credit bigint:=0; piece bigint;
 segments jsonb:='[]'; captures int; exact_capture bool; target_end timestamptz;
begin
 if p_reservation is null or current_setting('transaction_isolation')<>'read committed' then raise exception 'commercial_upgrade_preflight_invalid';end if;
 select * into strict r from private.commercial_test_upgrade_reservations where id=p_reservation;
 actor:=r.account_id;
 perform pg_advisory_xact_lock(hashtextextended(actor::text,0));
 perform pg_advisory_xact_lock(hashtextextended('site-test-payment:'||r.project_id::text,0));
 if not exists(select 1 from public.site_projects p where p.id=r.project_id and p.owner_user_id=actor)
 or exists(select 1 from private.commercial_test_access_bindings x where x.account_id=actor and x.project_id<>r.project_id)
 or exists(select 1 from private.commercial_test_upgrade_reservation_cancels x where x.reservation_id=r.id)
 then raise exception 'commercial_upgrade_preflight_source_changed';end if;
 select * into strict i from private.commercial_test_upgrade_submission_intents where reservation_id=r.id;
 select * into strict po from private.commercial_test_upgrade_provider_orders where reservation_id=r.id;
 select * into strict cp from private.commercial_test_upgrade_captures where reservation_id=r.id;
 -- Capture timestamps are provider seconds; preserve evidence on all late captures
 -- but require manual review rather than automatically consuming stale credit.
 if po.amount_minor is distinct from r.amount_due_minor or cp.amount_minor is distinct from r.amount_due_minor
 or po.currency is distinct from 'INR' or cp.currency is distinct from 'INR'
 or i.recorded_at<r.created_at or i.recorded_at>r.expires_at
 or cp.provider_captured_at<date_trunc('second',i.recorded_at) or cp.provider_captured_at>r.expires_at
 or cp.verified_at>clock_timestamp() or cp.provider_captured_at>cp.verified_at
 then raise exception 'commercial_upgrade_capture_requires_review';end if;
 as_of:=(r.review->>'quote_as_of')::timestamptz;
 if as_of is null or not isfinite(as_of) or as_of>r.created_at
 or r.review->>'project_id' is distinct from r.project_id::text
 or r.review->>'package_id' is distinct from r.package_id
 or r.review->>'source_order_id' is distinct from r.source_order_id::text
 or r.review->>'target_revision' is distinct from r.target_revision::text
 or r.review->>'target_days' is distinct from r.target_days::text
 or r.review->>'target_amount_minor' is distinct from r.target_amount_minor::text
 or r.review->>'unused_credit_minor' is distinct from r.credit_minor::text
 or r.review->>'amount_due_minor' is distinct from r.amount_due_minor::text
 or r.review->>'currency' is distinct from 'INR'
 or r.review->>'commission_minor' is distinct from '0'
 then raise exception 'commercial_upgrade_frozen_review_invalid';end if;
 select * into strict b from public.site_billing_accounts x where x.project_id=r.project_id and x.owner_user_id=actor for update;
 if b.pricing_version is distinct from 'bmw-commercial-test-v1'
 or b.billing_plan_id is distinct from r.review->>'source_plan_id'
 or b.billing_period_end is distinct from (r.review->>'source_expires_at')::timestamptz
 or not private.commercial_test_billing_matches_settlement(b)
 or not exists(select 1 from private.commercial_test_acquisitions a where a.account_id=actor and not a.needs_review)
 then raise exception 'commercial_upgrade_preflight_source_changed';end if;
 select * into strict pub from public.site_publications x where x.project_id=r.project_id and x.owner_user_id=actor and x.is_published for update;
 select * into strict v from public.site_versions x where x.id=pub.version_id and x.project_id=r.project_id and x.owner_user_id=actor;
 if v.package_id is distinct from r.package_id or v.package_version is distinct from r.review->>'package_version'
 or v.schema_version::text is distinct from r.review->>'schema_version'
 or pub.version_id::text is distinct from r.review->>'published_version_id'
 or not coalesce(private.site_legal_public_access_allowed(r.project_id),false)
 or not coalesce(private.site_legal_action_allowed(actor,r.project_id,null,null),false)
 then raise exception 'commercial_upgrade_preflight_source_changed';end if;
 select * into strict price from private.commercial_price_revisions x where x.package_id=r.package_id and x.days=r.target_days and x.revision=r.target_revision for share;
 if price.standard_minor is distinct from r.target_amount_minor then raise exception 'commercial_upgrade_frozen_review_invalid';end if;
 -- Use the exact immutable revision and quote timestamp, not today's price.
 provider:=b.razorpay_order_id;
 expected_end:=b.billing_period_end;
 loop
   select * into c from private.commercial_test_settlements x where x.provider_order_id=provider;
   if not found then raise exception 'commercial_upgrade_prior_period_requires_review' using errcode='55000'; end if;
   if c.order_id=any(seen) or cardinality(seen)>=32 or c.expires_at is distinct from expected_end then
     raise exception 'commercial_upgrade_period_chain_invalid' using errcode='55000';
   end if;
   seen:=array_append(seen,c.order_id);
   select * into strict t from private.commercial_test_order_terms x where x.order_id=c.order_id;
   select * into strict o from private.site_test_payment_orders x where x.id=c.order_id;
   if t.account_id is distinct from actor or t.project_id is distinct from r.project_id or t.package_id is distinct from v.package_id
   or t.payment_mode<>'test' or t.currency<>'INR' or o.currency<>'INR'
   or o.owner_user_id is distinct from actor or o.project_id is distinct from r.project_id
   or o.commercial_terms_id is distinct from t.order_id or o.client_request_id is distinct from t.request_id
   or o.amount_minor is distinct from t.amount_minor or o.plan_id is distinct from t.plan_id
   or o.duration_days is distinct from t.duration_days or c.duration_days is distinct from t.duration_days
   or o.status<>'paid' or o.verification_status<>'verified' or o.webhook_status<>'processed' or o.replaced_by is not null
   or o.provider_order_id is distinct from c.provider_order_id or o.provider_payment_id is distinct from c.provider_payment_id
   or o.paid_at is distinct from c.paid_at or c.paid_at>as_of
   or o.finalized_version_id is distinct from c.version_id or o.finalized_published_at is null
   or c.expires_at is distinct from c.starts_at+make_interval(hours=>c.duration_days*24)
   then raise exception 'commercial_upgrade_source_evidence_invalid' using errcode='55000'; end if;
   select count(distinct e.provider_payment_id)::int,
     coalesce(bool_or(e.provider_payment_id=c.provider_payment_id and e.processing_status='processed' and e.processed_at<=as_of and e.event_created_at<=as_of),false)
   into captures,exact_capture from private.site_test_payment_webhook_events e
    where e.order_id=o.id and e.verification_source in ('webhook','checkout_api','reconciliation_api') and e.processing_status in ('received','processed');
   if captures<>1 or not exact_capture then raise exception 'commercial_upgrade_source_evidence_invalid' using errcode='55000'; end if;
   -- Review-only: provider inventory and dispute completeness are not established.
   -- Do not credit a known refund or a payment flagged for reconciliation.
   -- Serialize with the existing verified-refund recorder for each source order.
   perform pg_advisory_xact_lock(hashtextextended('commercial-verified-refund-order:'||o.id::text,0));
   if exists(select 1 from private.site_customer_support_tickets k where k.owner_user_id=actor and k.test_refund_payment_id=c.provider_payment_id)
   or exists(select 1 from private.commercial_test_verified_refunds f where f.order_id=c.order_id)
   then raise exception 'commercial_upgrade_refund_review_required' using errcode='55000'; end if;
   if c.duration_days>=r.target_days then raise exception 'commercial_upgrade_target_not_longer';end if;
   piece:=private.commercial_test_upgrade_segment_credit(t.amount_minor,c.starts_at,c.expires_at,as_of);
   credit:=credit+piece;
   segments:=segments||jsonb_build_array(jsonb_build_object('order_id',c.order_id,'amount_minor',t.amount_minor,
     'starts_at',c.starts_at,'expires_at',c.expires_at,'unused_credit_minor',piece));
   -- Previous purchased segment only contributes if it has not ended.
   -- A null prior link with a future start can be unused free trial time, never cash credit.
   exit when c.starts_at<=as_of or c.prior_provider_order_id is null;
   if c.prior_expires_at is distinct from c.starts_at then raise exception 'commercial_upgrade_period_chain_invalid' using errcode='55000'; end if;
   provider:=c.prior_provider_order_id;
   expected_end:=c.starts_at;
 end loop;
 if seen[1] is distinct from r.source_order_id or segments is distinct from r.review->'credit_segments'
 or credit<>r.credit_minor or credit<=0 or credit>=price.standard_minor or price.standard_minor-credit<>cp.amount_minor
 then raise exception 'commercial_upgrade_frozen_credit_mismatch';end if;
 target_end:=cp.provider_captured_at+make_interval(hours=>r.target_days*24);
 if target_end<=b.billing_period_end then raise exception 'commercial_upgrade_would_not_extend_access';end if;
 return jsonb_build_object('reservation_id',r.id,'account_id',actor,'project_id',r.project_id,
 'source_order_id',r.source_order_id,'provider_order_id',po.provider_order_id,'provider_payment_id',cp.provider_payment_id,
 'target_amount_minor',r.target_amount_minor,'credit_minor',credit,'captured_minor',cp.amount_minor,
 'credit_segments',segments,'target_expires_at',target_end,'commission_minor',0,
 'requires_external_refund_dispute_verification',true,'settlement_authorized',false);
end $function$;
revoke all on function private.commercial_test_validate_upgrade_capture(p_reservation uuid) from public,anon,authenticated,service_role;
CREATE OR REPLACE FUNCTION private.commercial_test_guard_upgrade_activation()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare r private.commercial_test_upgrade_reservations%rowtype;
begin
 select * into strict r from private.commercial_test_upgrade_reservations where id=new.reservation_id;
 perform pg_advisory_xact_lock(hashtextextended(r.account_id::text,0));
 perform pg_advisory_xact_lock(hashtextextended('site-test-payment:'||r.project_id::text,0));
 perform 1 from private.commercial_test_upgrade_activation_release where singleton and enabled for share;
 if not found then raise exception 'commercial_upgrade_activation_disabled';end if;
 if not exists(select 1 from auth.users u where u.id=r.account_id and (u.banned_until is null or u.banned_until<=clock_timestamp())
 and coalesce(u.raw_app_meta_data->>'account_suspended','false')<>'true'
 and not exists(select 1 from private.account_deletion_jobs j where j.user_id=u.id))
 then raise exception 'account_unavailable' using errcode='42501';end if;
 perform private.commercial_test_validate_upgrade_capture(r.id);
 perform private.commercial_test_require_upgrade_clearance(r.id,new.clearance_id);
 perform private.commercial_test_require_archived_upgrade_review(r.id,new.clearance_id);
 perform private.commercial_test_assert_upgrade_ledger_complete(r.id);
 new.activated_at:=clock_timestamp();
 return new;
end $function$;
revoke all on function private.commercial_test_guard_upgrade_activation() from public,anon,authenticated,service_role;
CREATE OR REPLACE FUNCTION private.commercial_test_guard_upgrade_settlement_insert()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare q jsonb; r private.commercial_test_upgrade_reservations%rowtype;
 cp private.commercial_test_upgrade_captures%rowtype;
begin
 q:=private.commercial_test_validate_upgrade_capture(new.reservation_id);
 select * into strict r from private.commercial_test_upgrade_reservations where id=new.reservation_id;
 select * into strict cp from private.commercial_test_upgrade_captures where reservation_id=r.id;
 if (new.account_id,new.project_id,new.package_id,new.source_order_id,new.target_days,new.target_revision,new.target_amount_minor,new.consumed_credit_minor,new.captured_minor,new.provider_order_id,new.provider_payment_id,new.currency,new.starts_at,new.expires_at)
 is distinct from (r.account_id,r.project_id,r.package_id,r.source_order_id,r.target_days,r.target_revision,r.target_amount_minor,(q->>'credit_minor')::integer,cp.amount_minor,q->>'provider_order_id',q->>'provider_payment_id','INR'::text,cp.provider_captured_at,(q->>'target_expires_at')::timestamptz)
 then raise exception 'commercial_upgrade_settlement_mismatch' using errcode='23514';end if;
 new.recorded_at:=clock_timestamp();
 return new;
end $function$;
revoke all on function private.commercial_test_guard_upgrade_settlement_insert() from public,anon,authenticated,service_role;
CREATE TRIGGER commercial_upgrade_activation_guard BEFORE INSERT ON private.commercial_test_upgrade_activations FOR EACH ROW EXECUTE FUNCTION private.commercial_test_guard_upgrade_activation();
CREATE TRIGGER commercial_upgrade_settlement_guard BEFORE INSERT ON private.commercial_test_upgrade_settlements FOR EACH ROW EXECUTE FUNCTION private.commercial_test_guard_upgrade_settlement_insert();
do $full_upgrade_activation$
declare
 u uuid:='10000000-0000-4000-8000-000000000003';owner_id uuid:='10000000-0000-4000-8000-000000000001';p uuid:='20000000-0000-4000-8000-000000000002';v uuid:='30000000-0000-4000-8000-000000000002';pkg text:='tpl_biostudio_v1';
 o uuid:='84000000-0000-4000-8000-000000000052';r uuid:='84000000-0000-4000-8000-000000000060';cl uuid:='84000000-0000-4000-8000-000000000061';bad_cl uuid:='84000000-0000-4000-8000-000000000062';job uuid:='84000000-0000-4000-8000-000000000063';
 paid timestamptz;source_end timestamptz;created timestamptz;captured timestamptz;reviewed timestamptz;job_created timestamptz;target_end timestamptz;
 review jsonb;segments jsonb;facts jsonb;proof jsonb;policy_text text:='Synthetic disposable legal text';policy_hash text;source_row private.commercial_test_settlements%rowtype;
begin
 select * into strict source_row from private.commercial_test_settlements where order_id=o;
 paid:=source_row.paid_at;source_end:=source_row.expires_at;
 if not exists(select 1 from private.commercial_test_acquisitions a where a.account_id=u and a.order_id=o and not a.needs_review) then raise exception 'Clean source acquisition fixture absent';end if;
 update public.site_billing_accounts set pricing_version='bmw-commercial-test-v1',billing_status='active',billing_plan_id='commercial_test_90d',amount_minor=90000,currency='INR',razorpay_order_id=source_row.provider_order_id,razorpay_payment_id=source_row.provider_payment_id,billing_period_start=source_row.starts_at,billing_period_end=source_end,last_payment_at=paid,razorpay_subscription_id=null,razorpay_plan_id=null,razorpay_subscription_status=null where project_id=p and owner_user_id=u;
 insert into private.commercial_price_revisions(package_id,days,revision,standard_minor,first_minor) values(pkg,365,1,120000,120000);
 segments:=jsonb_build_array(jsonb_build_object('order_id',o,'amount_minor',90000,'starts_at',source_row.starts_at,'expires_at',source_end,'unused_credit_minor',90000));
 review:=jsonb_build_object('quote_as_of',paid,'project_id',p,'package_id',pkg,'source_order_id',o,'target_revision',1,'target_days',365,'target_amount_minor',120000,'unused_credit_minor',90000,'amount_due_minor',30000,'currency','INR','commission_minor',0,'source_plan_id','commercial_test_90d','source_expires_at',source_end,'package_version','1.0.0','schema_version',1,'published_version_id',v,'credit_segments',segments);
 created:=clock_timestamp();
 insert into private.commercial_test_upgrade_reservations(id,account_id,project_id,request_id,source_order_id,package_id,target_days,target_revision,target_amount_minor,credit_minor,amount_due_minor,review,created_at,expires_at) values(r,u,p,gen_random_uuid(),o,pkg,365,1,120000,90000,30000,review,created,created+interval '5 minutes');
 insert into private.commercial_test_upgrade_submission_intents(reservation_id) values(r);
 insert into private.commercial_test_upgrade_provider_orders(reservation_id,provider_order_id,amount_minor,currency) values(r,'order_fixture_full_upgrade',30000,'INR');
 captured:=clock_timestamp();target_end:=captured+interval '8760 hours';
 insert into private.commercial_test_upgrade_captures(reservation_id,provider_payment_id,amount_minor,currency,provider_captured_at) values(r,'pay_fixture_full_upgrade',30000,'INR',captured);
 begin perform private.commercial_test_validate_upgrade_capture(r);raise exception 'Missing legal settings allowed upgrade preflight';
 exception when raise_exception then if sqlerrm<>'commercial_upgrade_preflight_source_changed' then raise;end if;end;
 policy_hash:=encode(sha256(convert_to(policy_text,'UTF8')),'hex');
 insert into private.site_legal_policy_bundles(version,content_sha256,approved_at,effective_at) values('fixture-v1',policy_hash,now()-interval '2 days',now()-interval '1 day');
 insert into private.site_legal_policy_texts(version,content_sha256,policy_text) values('fixture-v1',policy_hash,policy_text);
 insert into private.site_legal_acceptance_settings(singleton,enabled,current_version) values(true,true,'fixture-v1');
 insert into public.site_drafts(id,project_id,owner_user_id,revision,package_id,package_version,schema_version,document) values(v,p,u,1,pkg,'1.0.0',1,'{}');
 begin perform private.commercial_test_validate_upgrade_capture(r);raise exception 'Unaccepted legal terms allowed upgrade preflight';
 exception when raise_exception then if sqlerrm<>'commercial_upgrade_preflight_source_changed' then raise;end if;end;
 insert into private.site_legal_acceptances(owner_user_id,project_id,draft_id,revision,policy_version,policy_sha256) values(u,p,v,1,'fixture-v1',policy_hash);
 if private.site_legal_action_allowed(u,p,v,2) or private.site_legal_action_allowed(owner_id,p,v,1) then raise exception 'Wrong legal revision or actor accepted';end if;
 proof:=private.commercial_test_validate_upgrade_capture(r);
 if (proof->>'credit_minor')::int is distinct from 90000 or (proof->>'captured_minor')::int is distinct from 30000 or proof->'credit_segments' is distinct from segments or (proof->>'target_expires_at')::timestamptz is distinct from target_end or proof->>'settlement_authorized' is distinct from 'false' or proof->>'requires_external_refund_dispute_verification' is distinct from 'true' then raise exception 'Exact capture review mismatch or premature authorization';end if;
 begin
  insert into private.site_customer_support_tickets(owner_user_id,project_id,category,subject,message,test_refund_payment_id) values(u,p,'billing_question','Fixture refund','Synthetic flagged source',source_row.provider_payment_id);
  begin perform private.commercial_test_validate_upgrade_capture(r);raise exception 'Refund review hold ignored';
  exception when object_not_in_prerequisite_state then if sqlerrm<>'commercial_upgrade_refund_review_required' then raise;end if;end;
  raise exception using errcode='P7102',message='rollback synthetic refund review';
 exception when sqlstate 'P7102' then null;end;
 begin
  insert into private.commercial_test_upgrade_settlements(reservation_id,account_id,project_id,package_id,source_order_id,target_days,target_revision,target_amount_minor,consumed_credit_minor,captured_minor,provider_order_id,provider_payment_id,currency,starts_at,expires_at) values(r,u,p,pkg,o,365,1,120000,89999,30001,'order_fixture_full_upgrade','pay_fixture_full_upgrade','INR',captured,target_end);
  raise exception 'Mismatched settlement accepted';
 exception when check_violation then if sqlerrm<>'commercial_upgrade_settlement_mismatch' then raise;end if;end;
 insert into private.commercial_test_upgrade_settlements(reservation_id,account_id,project_id,package_id,source_order_id,target_days,target_revision,target_amount_minor,consumed_credit_minor,captured_minor,provider_order_id,provider_payment_id,currency,starts_at,expires_at) values(r,u,p,pkg,o,365,1,120000,90000,30000,'order_fixture_full_upgrade','pay_fixture_full_upgrade','INR',captured,target_end);
 insert into private.commercial_test_upgrade_activation_release(singleton,enabled) values(true,false);
 begin insert into private.commercial_test_upgrade_activations(reservation_id,clearance_id,activated_at) values(r,cl,clock_timestamp());raise exception 'Disabled activation accepted';
 exception when raise_exception then if sqlerrm<>'commercial_upgrade_activation_disabled' then raise;end if;end;
 update private.commercial_test_upgrade_activation_release set enabled=true where singleton;
 begin
  update auth.users set banned_until=now()+interval '1 day' where id=u;
  begin insert into private.commercial_test_upgrade_activations(reservation_id,clearance_id,activated_at) values(r,cl,clock_timestamp());raise exception 'Banned account activated';
  exception when insufficient_privilege then if sqlerrm<>'account_unavailable' then raise;end if;end;
  raise exception using errcode='P7103',message='rollback synthetic ban';
 exception when sqlstate 'P7103' then null;end;
 facts:=jsonb_build_array(
 jsonb_build_object('provider_order_id',source_row.provider_order_id,'provider_payment_id',source_row.provider_payment_id,'captured_minor',90000,'currency','INR','mode','test','refunded_minor',0,'pending_refunds',0,'open_disputes',0,'refund_inventory_complete',true,'dispute_inventory_complete',true),
 jsonb_build_object('provider_order_id','order_fixture_full_upgrade','provider_payment_id','pay_fixture_full_upgrade','captured_minor',30000,'currency','INR','mode','test','refunded_minor',0,'pending_refunds',0,'open_disputes',0,'refund_inventory_complete',true,'dispute_inventory_complete',true));
 insert into private.commercial_test_upgrade_clearances(id,reservation_id,verified_at,facts,evidence_digest) values(bad_cl,r,clock_timestamp(),'[]',repeat('f',64));
 begin insert into private.commercial_test_upgrade_activations(reservation_id,clearance_id,activated_at) values(r,bad_cl,clock_timestamp());raise exception 'Incomplete provider clearance accepted';
 exception when raise_exception then if sqlerrm<>'commercial_upgrade_clearance_mismatch' then raise;end if;end;
 job_created:=clock_timestamp();
 insert into private.commercial_test_upgrade_review_jobs(id,reservation_id,expected_payments,created_at,expires_at) values(job,r,facts,job_created,job_created+interval '2 minutes');
 reviewed:=clock_timestamp();
 insert into private.commercial_test_upgrade_clearances(id,reservation_id,verified_at,facts,evidence_digest) values(cl,r,reviewed,facts,repeat('e',64));
 begin insert into private.commercial_test_upgrade_activations(reservation_id,clearance_id,activated_at) values(r,cl,clock_timestamp());raise exception 'Unarchived clearance accepted';
 exception when raise_exception then if sqlerrm<>'commercial_upgrade_archived_review_required' then raise;end if;end;
 insert into private.commercial_test_upgrade_review_archives(job_id,clearance_id,reviewed_at,facts,trace,evidence_digest) values(job,cl,reviewed,facts,'[{"fixture":"synthetic review"}]',repeat('e',64));
 begin insert into private.commercial_test_upgrade_activations(reservation_id,clearance_id,activated_at) values(r,cl,clock_timestamp());raise exception 'Activation without complete ledger accepted';
 exception when check_violation then if sqlerrm<>'commercial_upgrade_ledger_incomplete' then raise;end if;end;
 insert into private.commercial_test_upgrade_credit_consumptions(source_order_id,reservation_id,ordinal,source_amount_minor,source_starts_at,source_expires_at,credit_minor) values(o,r,1,90000,source_row.starts_at,source_end,90000);
 insert into private.commercial_test_upgrade_activations(reservation_id,clearance_id,activated_at) values(r,cl,clock_timestamp());
 begin set constraints private.commercial_upgrade_receipt_requires_billing immediate;raise exception 'Activation without new billing proof accepted';
 exception when check_violation then if sqlerrm<>'commercial_upgrade_activation_incomplete' then raise;end if;end;
 update public.site_billing_accounts set billing_plan_id='commercial_test_365d',amount_minor=120000,razorpay_order_id='order_fixture_full_upgrade',razorpay_payment_id='pay_fixture_full_upgrade',billing_period_start=captured,billing_period_end=target_end,last_payment_at=captured where project_id=p and owner_user_id=u;
 set constraints private.commercial_upgrade_credit_complete,private.commercial_upgrade_settlement_complete,private.commercial_upgrade_receipt_requires_billing,private.commercial_upgrade_ledger_requires_activation immediate;
 if not exists(select 1 from public.site_billing_accounts b where b.project_id=p and private.commercial_test_billing_matches_upgrade(b)) or not exists(select 1 from private.commercial_test_upgrade_activations where reservation_id=r and clearance_id=cl) then raise exception 'Exact upgraded entitlement not established in fixture';end if;
end $full_upgrade_activation$;
-- Independently verified exact Testing001 authorization metadata.
do $upgrade_parent_acl$
declare n text; role_name text; obj oid; matches integer; expected_policies integer; priv text;
begin
 foreach n in array array['commercial_test_upgrade_activation_release','commercial_test_upgrade_review_archives','commercial_test_upgrade_review_jobs','site_legal_acceptance_settings','site_legal_acceptances','site_legal_policy_bundles','site_legal_policy_texts','site_customer_support_tickets'] loop
  select c.oid into strict obj from pg_class c join pg_namespace s on s.oid=c.relnamespace where s.nspname='private' and c.relname=n and c.relkind='r';
  expected_policies:=case when n='site_customer_support_tickets' then 1 else 0 end;
  if not exists(select 1 from pg_class c where c.oid=obj and pg_get_userbyid(c.relowner)='postgres' and c.relacl::text='{postgres=arwdDxtm/postgres}' and c.relrowsecurity and not c.relforcerowsecurity)
    or (select count(*) from pg_policy where polrelid=obj)<>expected_policies
    or exists(select 1 from pg_attribute where attrelid=obj and attnum>0 and not attisdropped and attacl is not null)
  then raise exception 'Upgrade private parent authorization mismatch: %',n;end if;
  foreach role_name in array array['anon','authenticated','service_role'] loop
   if has_table_privilege(role_name,obj,'SELECT,INSERT,UPDATE,DELETE,TRUNCATE,REFERENCES,TRIGGER,MAINTAIN') or has_any_column_privilege(role_name,obj,'SELECT,INSERT,UPDATE,REFERENCES')
   then raise exception 'Upgrade private parent role privilege: % %',n,role_name;end if;
  end loop;
 end loop;
 obj:='public.site_drafts'::regclass;
 if not exists(select 1 from pg_class c where c.oid=obj and pg_get_userbyid(c.relowner)='postgres' and c.relacl::text='{postgres=arwdDxtm/postgres,service_role=arwdDxtm/postgres,authenticated=r/postgres}' and c.relrowsecurity and not c.relforcerowsecurity)
    or (select count(*) from pg_policy where polrelid=obj)<>3
    or exists(select 1 from pg_attribute where attrelid=obj and attnum>0 and not attisdropped and attacl is not null)
 then raise exception 'Draft parent authorization mismatch';end if;
 foreach priv in array array['SELECT','INSERT','UPDATE','DELETE','TRUNCATE','REFERENCES','TRIGGER','MAINTAIN'] loop
  if has_table_privilege('anon',obj,priv)
     or has_table_privilege('authenticated',obj,priv) is distinct from (priv='SELECT')
     or not has_table_privilege('service_role',obj,priv)
  then raise exception 'Draft table role privilege mismatch: %',priv;end if;
 end loop;
 if exists(
  select 1 from (values
   ('private','site_customer_support_tickets','site_customer_support_tickets_deny_direct_access','{public}','ALL','false','false'),
   ('public','site_drafts','owners create their site drafts','{authenticated}','INSERT',null,'(( SELECT private.is_active_account_for_write() AS is_active_account_for_write) AND (( SELECT auth.uid() AS uid) = owner_user_id))'),
   ('public','site_drafts','owners read their site drafts','{authenticated}','SELECT','(( SELECT private.is_active_account() AS is_active_account) AND (( SELECT auth.uid() AS uid) = owner_user_id))',null),
   ('public','site_drafts','owners update their site drafts','{authenticated}','UPDATE','(( SELECT private.is_active_account_for_write() AS is_active_account_for_write) AND (( SELECT auth.uid() AS uid) = owner_user_id))','(( SELECT private.is_active_account_for_write() AS is_active_account_for_write) AND (( SELECT auth.uid() AS uid) = owner_user_id))')
  ) e(s,t,p,r,c,q,w)
  where not exists(select 1 from pg_policies x where x.schemaname=e.s and x.tablename=e.t and x.policyname=e.p and x.roles::text=e.r and x.cmd=e.c and x.permissive='PERMISSIVE' and x.qual is not distinct from e.q and x.with_check is not distinct from e.w)
 ) then raise exception 'Exact draft/support policy parity mismatch';end if;
 foreach n in array array['commercial_test_require_archived_upgrade_review','commercial_test_require_upgrade_clearance','commercial_test_upgrade_segment_credit','site_legal_action_allowed','commercial_test_validate_upgrade_capture','commercial_test_guard_upgrade_activation','commercial_test_guard_upgrade_settlement_insert'] loop
  select count(*) into matches from pg_proc p join pg_namespace s on s.oid=p.pronamespace where s.nspname='private' and p.proname=n;
  if matches<>1 then raise exception 'Missing or ambiguous upgrade function: %',n;end if;
  select p.oid into strict obj from pg_proc p join pg_namespace s on s.oid=p.pronamespace where s.nspname='private' and p.proname=n;
  if not exists(select 1 from pg_proc p where p.oid=obj and pg_get_userbyid(p.proowner)='postgres' and p.proacl::text='{postgres=X/postgres}')
  then raise exception 'Upgrade function ACL mismatch: %',n;end if;
  foreach role_name in array array['anon','authenticated','service_role'] loop
   if has_function_privilege(role_name,obj,'EXECUTE') then raise exception 'Upgrade function role privilege: % %',n,role_name;end if;
  end loop;
 end loop;
end $upgrade_parent_acl$;
-- After isolated behavioral cases, rehydrate the seven quote/cutover
-- attachments from the preceding disposable catalog snapshot. No evidence
-- writes follow this stage. The enclosing savepoint rolls it all back.
select value #>> '{}' from jsonb_array_elements(:'bmw_quote_replay_ddl'::jsonb) with ordinality as replay(value,ordinal) order by ordinal
\gexec
do $simultaneous_financial_catalog$
declare n text; role_name text; obj oid;
begin
 if (select count(*) from pg_trigger t join pg_class c on c.oid=t.tgrelid join pg_namespace s on s.oid=c.relnamespace where s.nspname='private' and c.relname in ('commercial_test_dispute_events','commercial_test_order_terms','commercial_test_refund_entitlement_release','commercial_test_settlements','commercial_test_upgrade_activations','commercial_test_upgrade_captures','commercial_test_upgrade_credit_consumptions','commercial_test_upgrade_provider_orders','commercial_test_upgrade_settlements','commercial_test_upgrade_verified_refunds','commercial_test_verified_refunds','finance_v2_captures','finance_v2_orders','finance_v2_provider_orders','finance_v2_refund_access_adjustments','finance_v2_refunds','finance_v2_settlements','site_test_payment_orders','site_test_payment_upgrade_orders','site_test_payment_upgrade_webhook_events','site_test_payment_webhook_events') and not t.tgisinternal)<>52 then raise exception 'Simultaneous original financial trigger count mismatch';end if;
 if exists(
  select 1 from (values
   ('commercial_test_dispute_events','commercial_affiliate_dispute_lock','commercial_test_lock_affiliate_evidence','O','CREATE TRIGGER commercial_affiliate_dispute_lock BEFORE INSERT ON private.commercial_test_dispute_events FOR EACH ROW EXECUTE FUNCTION private.commercial_test_lock_affiliate_evidence()'),
   ('commercial_test_dispute_events','commercial_test_dispute_immutable','commercial_test_immutable_evidence','O','CREATE TRIGGER commercial_test_dispute_immutable BEFORE DELETE OR UPDATE ON private.commercial_test_dispute_events FOR EACH ROW EXECUTE FUNCTION private.commercial_test_immutable_evidence()'),
   ('commercial_test_order_terms','commercial_test_freeze_affiliate','commercial_test_freeze_affiliate','O','CREATE TRIGGER commercial_test_freeze_affiliate AFTER INSERT ON private.commercial_test_order_terms FOR EACH ROW EXECUTE FUNCTION private.commercial_test_freeze_affiliate()'),
   ('commercial_test_order_terms','commercial_test_guard_access_bound_terms','commercial_test_guard_access_bound_terms','O','CREATE TRIGGER commercial_test_guard_access_bound_terms BEFORE INSERT ON private.commercial_test_order_terms FOR EACH ROW EXECUTE FUNCTION private.commercial_test_guard_access_bound_terms()'),
   ('commercial_test_order_terms','commercial_test_guard_exception_terms','commercial_test_guard_exception_terms','O','CREATE TRIGGER commercial_test_guard_exception_terms BEFORE INSERT ON private.commercial_test_order_terms FOR EACH ROW EXECUTE FUNCTION private.commercial_test_guard_exception_terms()'),
   ('commercial_test_order_terms','commercial_test_guard_flex_terms','commercial_test_guard_flex_terms','O','CREATE TRIGGER commercial_test_guard_flex_terms BEFORE INSERT ON private.commercial_test_order_terms FOR EACH ROW EXECUTE FUNCTION private.commercial_test_guard_flex_terms()'),
   ('commercial_test_order_terms','commercial_test_guard_monthly_terms','commercial_test_guard_monthly_terms','O','CREATE TRIGGER commercial_test_guard_monthly_terms BEFORE INSERT ON private.commercial_test_order_terms FOR EACH ROW EXECUTE FUNCTION private.commercial_test_guard_monthly_terms()'),
   ('commercial_test_order_terms','commercial_test_hold_offer','commercial_test_hold_offer','O','CREATE TRIGGER commercial_test_hold_offer AFTER INSERT ON private.commercial_test_order_terms FOR EACH ROW EXECUTE FUNCTION private.commercial_test_hold_offer()'),
   ('commercial_test_order_terms','commercial_test_terms_immutable','commercial_test_immutable_evidence','O','CREATE TRIGGER commercial_test_terms_immutable BEFORE DELETE OR UPDATE ON private.commercial_test_order_terms FOR EACH ROW EXECUTE FUNCTION private.commercial_test_immutable_evidence()'),
   ('commercial_test_settlements','commercial_test_settlement_immutable','commercial_test_immutable_evidence','O','CREATE TRIGGER commercial_test_settlement_immutable BEFORE DELETE OR UPDATE ON private.commercial_test_settlements FOR EACH ROW EXECUTE FUNCTION private.commercial_test_immutable_evidence()'),
   ('commercial_test_upgrade_activations','commercial_upgrade_activation_guard','commercial_test_guard_upgrade_activation','O','CREATE TRIGGER commercial_upgrade_activation_guard BEFORE INSERT ON private.commercial_test_upgrade_activations FOR EACH ROW EXECUTE FUNCTION private.commercial_test_guard_upgrade_activation()'),
   ('commercial_test_upgrade_activations','commercial_upgrade_activation_immutable','commercial_test_immutable_evidence','O','CREATE TRIGGER commercial_upgrade_activation_immutable BEFORE DELETE OR UPDATE ON private.commercial_test_upgrade_activations FOR EACH ROW EXECUTE FUNCTION private.commercial_test_immutable_evidence()'),
   ('commercial_test_upgrade_activations','commercial_upgrade_financial_hold_activation','commercial_test_guard_upgrade_financial_hold','O','CREATE TRIGGER commercial_upgrade_financial_hold_activation BEFORE INSERT ON private.commercial_test_upgrade_activations FOR EACH ROW EXECUTE FUNCTION private.commercial_test_guard_upgrade_financial_hold()'),
   ('commercial_test_upgrade_activations','commercial_upgrade_receipt_requires_billing','commercial_test_assert_upgrade_activation_complete','O','CREATE CONSTRAINT TRIGGER commercial_upgrade_receipt_requires_billing AFTER INSERT ON private.commercial_test_upgrade_activations DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE FUNCTION private.commercial_test_assert_upgrade_activation_complete()'),
   ('commercial_test_upgrade_activations','commercial_upgrade_refunded_activation_guard','commercial_test_guard_refunded_upgrade_activation','O','CREATE TRIGGER commercial_upgrade_refunded_activation_guard BEFORE INSERT ON private.commercial_test_upgrade_activations FOR EACH ROW EXECUTE FUNCTION private.commercial_test_guard_refunded_upgrade_activation()'),
   ('commercial_test_upgrade_captures','commercial_upgrade_capture_guard','commercial_test_guard_upgrade_provider_evidence','O','CREATE TRIGGER commercial_upgrade_capture_guard BEFORE INSERT ON private.commercial_test_upgrade_captures FOR EACH ROW EXECUTE FUNCTION private.commercial_test_guard_upgrade_provider_evidence()'),
   ('commercial_test_upgrade_captures','commercial_upgrade_capture_immutable','commercial_test_immutable_evidence','O','CREATE TRIGGER commercial_upgrade_capture_immutable BEFORE DELETE OR UPDATE ON private.commercial_test_upgrade_captures FOR EACH ROW EXECUTE FUNCTION private.commercial_test_immutable_evidence()'),
   ('commercial_test_upgrade_credit_consumptions','commercial_upgrade_credit_complete','commercial_test_upgrade_ledger_constraint','O','CREATE CONSTRAINT TRIGGER commercial_upgrade_credit_complete AFTER INSERT ON private.commercial_test_upgrade_credit_consumptions DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE FUNCTION private.commercial_test_upgrade_ledger_constraint()'),
   ('commercial_test_upgrade_credit_consumptions','commercial_upgrade_credit_immutable','commercial_test_immutable_evidence','O','CREATE TRIGGER commercial_upgrade_credit_immutable BEFORE DELETE OR UPDATE ON private.commercial_test_upgrade_credit_consumptions FOR EACH ROW EXECUTE FUNCTION private.commercial_test_immutable_evidence()'),
   ('commercial_test_upgrade_provider_orders','commercial_upgrade_provider_order_guard','commercial_test_guard_upgrade_provider_evidence','O','CREATE TRIGGER commercial_upgrade_provider_order_guard BEFORE INSERT ON private.commercial_test_upgrade_provider_orders FOR EACH ROW EXECUTE FUNCTION private.commercial_test_guard_upgrade_provider_evidence()'),
   ('commercial_test_upgrade_provider_orders','commercial_upgrade_provider_order_immutable','commercial_test_immutable_evidence','O','CREATE TRIGGER commercial_upgrade_provider_order_immutable BEFORE DELETE OR UPDATE ON private.commercial_test_upgrade_provider_orders FOR EACH ROW EXECUTE FUNCTION private.commercial_test_immutable_evidence()'),
   ('commercial_test_upgrade_settlements','commercial_upgrade_ledger_requires_activation','commercial_test_assert_upgrade_activation_complete','O','CREATE CONSTRAINT TRIGGER commercial_upgrade_ledger_requires_activation AFTER INSERT ON private.commercial_test_upgrade_settlements DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE FUNCTION private.commercial_test_assert_upgrade_activation_complete()'),
   ('commercial_test_upgrade_settlements','commercial_upgrade_settlement_complete','commercial_test_upgrade_ledger_constraint','O','CREATE CONSTRAINT TRIGGER commercial_upgrade_settlement_complete AFTER INSERT ON private.commercial_test_upgrade_settlements DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE FUNCTION private.commercial_test_upgrade_ledger_constraint()'),
   ('commercial_test_upgrade_settlements','commercial_upgrade_settlement_guard','commercial_test_guard_upgrade_settlement_insert','O','CREATE TRIGGER commercial_upgrade_settlement_guard BEFORE INSERT ON private.commercial_test_upgrade_settlements FOR EACH ROW EXECUTE FUNCTION private.commercial_test_guard_upgrade_settlement_insert()'),
   ('commercial_test_upgrade_settlements','commercial_upgrade_settlement_immutable','commercial_test_immutable_evidence','O','CREATE TRIGGER commercial_upgrade_settlement_immutable BEFORE DELETE OR UPDATE ON private.commercial_test_upgrade_settlements FOR EACH ROW EXECUTE FUNCTION private.commercial_test_immutable_evidence()'),
   ('commercial_test_upgrade_verified_refunds','commercial_upgrade_refund_lane','commercial_test_guard_refund_lane','O','CREATE TRIGGER commercial_upgrade_refund_lane BEFORE INSERT ON private.commercial_test_upgrade_verified_refunds FOR EACH ROW EXECUTE FUNCTION private.commercial_test_guard_refund_lane()'),
   ('commercial_test_upgrade_verified_refunds','commercial_upgrade_verified_refunds_immutable','commercial_test_immutable_evidence','O','CREATE TRIGGER commercial_upgrade_verified_refunds_immutable BEFORE DELETE OR UPDATE ON private.commercial_test_upgrade_verified_refunds FOR EACH ROW EXECUTE FUNCTION private.commercial_test_immutable_evidence()'),
   ('commercial_test_verified_refunds','commercial_affiliate_refund_lock','commercial_test_lock_affiliate_evidence','O','CREATE TRIGGER commercial_affiliate_refund_lock BEFORE INSERT ON private.commercial_test_verified_refunds FOR EACH ROW EXECUTE FUNCTION private.commercial_test_lock_affiliate_evidence()'),
   ('commercial_test_verified_refunds','commercial_ordinary_refund_lane','commercial_test_guard_refund_lane','O','CREATE TRIGGER commercial_ordinary_refund_lane BEFORE INSERT ON private.commercial_test_verified_refunds FOR EACH ROW EXECUTE FUNCTION private.commercial_test_guard_refund_lane()'),
   ('commercial_test_verified_refunds','commercial_test_verified_refunds_immutable','commercial_test_immutable_evidence','O','CREATE TRIGGER commercial_test_verified_refunds_immutable BEFORE DELETE OR UPDATE ON private.commercial_test_verified_refunds FOR EACH ROW EXECUTE FUNCTION private.commercial_test_immutable_evidence()'),
   ('finance_v2_orders','finance_v2_billing_snapshot_required','finance_v2_enforce_billing_snapshot','O','CREATE CONSTRAINT TRIGGER finance_v2_billing_snapshot_required AFTER INSERT ON private.finance_v2_orders DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE FUNCTION private.finance_v2_enforce_billing_snapshot()'),
   ('finance_v2_orders','finance_v2_guard_order_refund_policy','finance_v2_guard_order_refund_policy','O','CREATE TRIGGER finance_v2_guard_order_refund_policy BEFORE INSERT ON private.finance_v2_orders FOR EACH ROW EXECUTE FUNCTION private.finance_v2_guard_order_refund_policy()'),
   ('finance_v2_refund_access_adjustments','finance_v2_refund_access_immutable','finance_v2_refund_commission_immutable','O','CREATE TRIGGER finance_v2_refund_access_immutable BEFORE DELETE OR UPDATE ON private.finance_v2_refund_access_adjustments FOR EACH ROW EXECUTE FUNCTION private.finance_v2_refund_commission_immutable()'),
   ('finance_v2_refunds','finance_v2_refund_immutable','finance_v2_refund_immutable','O','CREATE TRIGGER finance_v2_refund_immutable BEFORE DELETE OR UPDATE ON private.finance_v2_refunds FOR EACH ROW EXECUTE FUNCTION private.finance_v2_refund_immutable()'),
   ('site_test_payment_orders','aaa_finance_v2_legacy_order_guard','finance_v2_guard_legacy_initiation','O','CREATE TRIGGER aaa_finance_v2_legacy_order_guard BEFORE INSERT OR UPDATE OF status ON private.site_test_payment_orders FOR EACH ROW EXECUTE FUNCTION private.finance_v2_guard_legacy_initiation(''order'')'),
   ('site_test_payment_orders','commercial_legacy_test_upgrade_collision_guard','commercial_test_guard_legacy_upgrade_collision','O','CREATE TRIGGER commercial_legacy_test_upgrade_collision_guard BEFORE INSERT OR UPDATE OF provider_order_id, provider_payment_id ON private.site_test_payment_orders FOR EACH ROW EXECUTE FUNCTION private.commercial_test_guard_legacy_upgrade_collision()'),
   ('site_test_payment_orders','commercial_test_first_publish','commercial_record_test_acquisition','O','CREATE TRIGGER commercial_test_first_publish AFTER INSERT OR UPDATE OF status ON private.site_test_payment_orders FOR EACH ROW WHEN (new.status = ''paid''::text) EXECUTE FUNCTION private.commercial_record_test_acquisition(''publish'')'),
   ('site_test_payment_orders','commercial_test_guard_checkout_release','commercial_test_guard_checkout_release','O','CREATE TRIGGER commercial_test_guard_checkout_release BEFORE INSERT OR UPDATE OF status ON private.site_test_payment_orders FOR EACH ROW EXECUTE FUNCTION private.commercial_test_guard_checkout_release()'),
   ('site_test_payment_orders','commercial_test_guard_exception_release','commercial_test_guard_exception_release','O','CREATE TRIGGER commercial_test_guard_exception_release BEFORE INSERT OR UPDATE OF status ON private.site_test_payment_orders FOR EACH ROW EXECUTE FUNCTION private.commercial_test_guard_exception_release()'),
   ('site_test_payment_orders','commercial_test_guard_flex_release','commercial_test_guard_flex_release','O','CREATE TRIGGER commercial_test_guard_flex_release BEFORE INSERT OR UPDATE OF status ON private.site_test_payment_orders FOR EACH ROW EXECUTE FUNCTION private.commercial_test_guard_flex_release()'),
   ('site_test_payment_orders','commercial_test_guard_monthly_release','commercial_test_guard_monthly_release','O','CREATE TRIGGER commercial_test_guard_monthly_release BEFORE INSERT OR UPDATE OF status ON private.site_test_payment_orders FOR EACH ROW EXECUTE FUNCTION private.commercial_test_guard_monthly_release()'),
   ('site_test_payment_orders','commercial_test_guard_new_order','commercial_test_guard_new_order','O','CREATE TRIGGER commercial_test_guard_new_order BEFORE INSERT OR UPDATE OF status, owner_user_id, project_id ON private.site_test_payment_orders FOR EACH ROW EXECUTE FUNCTION private.commercial_test_guard_new_order(''test'')'),
   ('site_test_payment_orders','commercial_test_guard_order_lifecycle','commercial_test_guard_order_lifecycle','O','CREATE TRIGGER commercial_test_guard_order_lifecycle BEFORE DELETE OR UPDATE ON private.site_test_payment_orders FOR EACH ROW EXECUTE FUNCTION private.commercial_test_guard_order_lifecycle()'),
   ('site_test_payment_orders','commercial_test_protect_order_terms','commercial_test_protect_order_terms','O','CREATE TRIGGER commercial_test_protect_order_terms BEFORE INSERT OR UPDATE ON private.site_test_payment_orders FOR EACH ROW EXECUTE FUNCTION private.commercial_test_protect_order_terms()'),
   ('site_test_payment_orders','commercial_test_resolve_offer_hold','commercial_test_resolve_offer_hold','O','CREATE TRIGGER commercial_test_resolve_offer_hold AFTER UPDATE OF status ON private.site_test_payment_orders FOR EACH ROW EXECUTE FUNCTION private.commercial_test_resolve_offer_hold()'),
   ('site_test_payment_orders','site_test_order_retention_guard','guard_test_financial_association_retention','O','CREATE TRIGGER site_test_order_retention_guard BEFORE UPDATE ON private.site_test_payment_orders FOR EACH ROW EXECUTE FUNCTION private.guard_test_financial_association_retention(''owner_user_id'', ''project_id'', ''finalized_version_id'')'),
   ('site_test_payment_orders','site_test_payment_order_schema_readiness','guard_site_studio_payment_order_creation','O','CREATE TRIGGER site_test_payment_order_schema_readiness BEFORE INSERT ON private.site_test_payment_orders FOR EACH ROW EXECUTE FUNCTION private.guard_site_studio_payment_order_creation()'),
   ('site_test_payment_upgrade_orders','aaa_finance_v2_legacy_upgrade_guard','finance_v2_guard_legacy_initiation','O','CREATE TRIGGER aaa_finance_v2_legacy_upgrade_guard BEFORE INSERT ON private.site_test_payment_upgrade_orders FOR EACH ROW EXECUTE FUNCTION private.finance_v2_guard_legacy_initiation(''order'')'),
   ('site_test_payment_upgrade_orders','commercial_legacy_upgrade_collision_guard','commercial_test_guard_legacy_upgrade_collision','O','CREATE TRIGGER commercial_legacy_upgrade_collision_guard BEFORE INSERT OR UPDATE OF provider_order_id, provider_payment_id ON private.site_test_payment_upgrade_orders FOR EACH ROW EXECUTE FUNCTION private.commercial_test_guard_legacy_upgrade_collision()'),
   ('site_test_payment_upgrade_orders','commercial_test_first_upgrade','commercial_record_test_acquisition','O','CREATE TRIGGER commercial_test_first_upgrade AFTER INSERT OR UPDATE OF status ON private.site_test_payment_upgrade_orders FOR EACH ROW WHEN (new.status = ''paid''::text) EXECUTE FUNCTION private.commercial_record_test_acquisition(''upgrade'')'),
   ('site_test_payment_upgrade_orders','commercial_test_guard_new_order','commercial_test_guard_new_order','O','CREATE TRIGGER commercial_test_guard_new_order BEFORE INSERT OR UPDATE OF status, owner_user_id, project_id ON private.site_test_payment_upgrade_orders FOR EACH ROW EXECUTE FUNCTION private.commercial_test_guard_new_order(''upgrade'')'),
   ('site_test_payment_upgrade_orders','site_test_upgrade_retention_guard','guard_test_financial_association_retention','O','CREATE TRIGGER site_test_upgrade_retention_guard BEFORE UPDATE ON private.site_test_payment_upgrade_orders FOR EACH ROW EXECUTE FUNCTION private.guard_test_financial_association_retention(''owner_user_id'', ''project_id'', ''published_version_id'')')
  ) e(relation_name,trigger_name,function_name,enabled,definition)
  where not exists(select 1 from pg_trigger t join pg_class c on c.oid=t.tgrelid join pg_namespace s on s.oid=c.relnamespace join pg_proc p on p.oid=t.tgfoid join pg_namespace pn on pn.oid=p.pronamespace
    where s.nspname='private' and c.relname=e.relation_name and t.tgname=e.trigger_name and not t.tgisinternal and t.tgenabled::text=e.enabled and pn.nspname='private' and p.proname=e.function_name
     and e.definition in (pg_get_triggerdef(t.oid),pg_get_triggerdef(t.oid,true))
     and pg_get_userbyid(p.proowner)='postgres' and p.proacl::text='{postgres=X/postgres}'
     and not has_function_privilege('anon',p.oid,'EXECUTE') and not has_function_privilege('authenticated',p.oid,'EXECUTE') and not has_function_privilege('service_role',p.oid,'EXECUTE'))
 ) then raise exception 'Simultaneous exact trigger definition or execute ACL mismatch';end if;
 if (select count(*) from pg_constraint k join pg_class c on c.oid=k.conrelid join pg_namespace s on s.oid=c.relnamespace where s.nspname='private' and c.relname in ('commercial_test_dispute_events','commercial_test_order_terms','commercial_test_refund_entitlement_release','commercial_test_settlements','commercial_test_upgrade_activations','commercial_test_upgrade_captures','commercial_test_upgrade_credit_consumptions','commercial_test_upgrade_provider_orders','commercial_test_upgrade_settlements','commercial_test_upgrade_verified_refunds','commercial_test_verified_refunds','finance_v2_captures','finance_v2_orders','finance_v2_provider_orders','finance_v2_refund_access_adjustments','finance_v2_refunds','finance_v2_settlements','site_test_payment_orders','site_test_payment_upgrade_orders','site_test_payment_upgrade_webhook_events','site_test_payment_webhook_events') and k.contype<>'t')<>188
 or (select count(*) from pg_constraint k join pg_class c on c.oid=k.conrelid join pg_namespace s on s.oid=c.relnamespace where s.nspname='private' and c.relname in ('commercial_test_dispute_events','commercial_test_order_terms','commercial_test_refund_entitlement_release','commercial_test_settlements','commercial_test_upgrade_activations','commercial_test_upgrade_captures','commercial_test_upgrade_credit_consumptions','commercial_test_upgrade_provider_orders','commercial_test_upgrade_settlements','commercial_test_upgrade_verified_refunds','commercial_test_verified_refunds','finance_v2_captures','finance_v2_orders','finance_v2_provider_orders','finance_v2_refund_access_adjustments','finance_v2_refunds','finance_v2_settlements','site_test_payment_orders','site_test_payment_upgrade_orders','site_test_payment_upgrade_webhook_events','site_test_payment_webhook_events') and k.contype='t')<>5
 then raise exception 'Simultaneous financial constraint count mismatch';end if;
 foreach n in array array['commercial_test_dispute_events','commercial_test_order_terms','commercial_test_refund_entitlement_release','commercial_test_settlements','commercial_test_upgrade_activations','commercial_test_upgrade_captures','commercial_test_upgrade_credit_consumptions','commercial_test_upgrade_provider_orders','commercial_test_upgrade_settlements','commercial_test_upgrade_verified_refunds','commercial_test_verified_refunds','finance_v2_captures','finance_v2_orders','finance_v2_provider_orders','finance_v2_refund_access_adjustments','finance_v2_refunds','finance_v2_settlements','site_test_payment_orders','site_test_payment_upgrade_orders','site_test_payment_upgrade_webhook_events','site_test_payment_webhook_events','finance_v2_checkout_release','commercial_test_exception_offers','commercial_test_private_offers','commercial_test_offer_holds','commercial_test_quotes','commercial_test_reservations','commercial_test_exception_revocations'] loop
  obj:=format('private.%I',n)::regclass;
  if not exists(select 1 from pg_class c where c.oid=obj and pg_get_userbyid(c.relowner)='postgres' and c.relacl::text='{postgres=arwdDxtm/postgres}' and c.relrowsecurity and not c.relforcerowsecurity)
    or exists(select 1 from pg_policy where polrelid=obj)
    or exists(select 1 from pg_attribute where attrelid=obj and attnum>0 and not attisdropped and attacl is not null)
  then raise exception 'Simultaneous financial relation authorization mismatch: %',n;end if;
  foreach role_name in array array['anon','authenticated','service_role'] loop
   if has_table_privilege(role_name,obj,'SELECT,INSERT,UPDATE,DELETE,TRUNCATE,REFERENCES,TRIGGER,MAINTAIN') or has_any_column_privilege(role_name,obj,'SELECT,INSERT,UPDATE,REFERENCES') then raise exception 'Simultaneous financial relation direct privilege: % %',n,role_name;end if;
  end loop;
 end loop;
 if to_regclass('private.commercial_test_one_reservation') is null or to_regclass('private.commercial_test_one_active_offer_hold') is null then raise exception 'Simultaneous financial parent unique index missing';end if;
end $simultaneous_financial_catalog$;
\echo EXACT_SIMULTANEOUS_FINANCIAL_TRIGGER_CATALOG_AND_ACL_PASSED
\ir perfection-combined-publication-write-proofs.sql
rollback to savepoint full_upgrade_activation_guard_replay;
\echo EXACT_UPGRADE_ACTIVATION_AND_SETTLEMENT_GUARDS_PREPARED
