-- DISPOSABLE ONLY, after parent structured RPC checks. Actual two proof
-- function bodies, observed direct dependency columns and constraints.
-- Parent auth/project/binding/pass shapes are synthetic; remaining three
-- capture/refund proof switches are not reconstructed. Never run hosted.
do $$begin if current_database()<>'bringmyweb_acl_fixture' or current_setting('server_version_num')::int not between 170000 and 179999 or to_regclass('private.fixture_payment_proofs') is null then raise exception 'Disposable catalog parent required';end if;end$$;
savepoint trial_pass_proof_replay;
reset role;
alter table private.commercial_test_access_bindings add column account_id uuid,add column package_id text,add constraint fixture_binding_unique unique(account_id,project_id,package_id);
create table private.commercial_test_access_passes(id uuid primary key);
alter table public.site_billing_accounts add column "first_published_at" timestamp with time zone;
alter table public.site_billing_accounts add column "amount_minor" integer default 30000 not null;
alter table public.site_billing_accounts add column "currency" text default 'INR'::text not null;
alter table public.site_billing_accounts add column "tax_treatment" text default 'unconfirmed'::text not null;
alter table public.site_billing_accounts add column "razorpay_subscription_id" text;
alter table public.site_billing_accounts add column "razorpay_plan_id" text;
alter table public.site_billing_accounts add column "razorpay_subscription_status" text;
alter table public.site_billing_accounts add column "billing_period_start" timestamp with time zone;
alter table public.site_billing_accounts add column "grace_ends_at" timestamp with time zone;
alter table public.site_billing_accounts add column "cancel_at_period_end" boolean default false not null;
alter table public.site_billing_accounts add column "cancellation_requested_at" timestamp with time zone;
alter table public.site_billing_accounts add column "last_payment_at" timestamp with time zone;
alter table public.site_billing_accounts add column "created_at" timestamp with time zone default now() not null;
alter table public.site_billing_accounts add column "updated_at" timestamp with time zone default now() not null;
alter table public.site_billing_accounts add column "last_webhook_event_at" timestamp with time zone;
alter table public.site_billing_accounts add column "last_webhook_event_id" text;
alter table public.site_billing_accounts add column "last_webhook_event_priority" smallint default 0 not null;
alter table public.site_billing_accounts add column "completed_at" timestamp with time zone;
alter table public.site_billing_accounts add column "billing_plan_id" text;
alter table public.site_billing_accounts add column "razorpay_order_id" text;
alter table public.site_billing_accounts add column "razorpay_payment_id" text;
create table private."site_account_trial_claims" (
"owner_user_id" uuid not null,
"claimed_project_id" uuid,
"claimed_at" timestamp with time zone not null,
"trial_ends_at" timestamp with time zone not null,
"created_at" timestamp with time zone default now() not null
);
create table private."commercial_test_access_claims" (
"pass_id" uuid not null,
"account_id" uuid not null,
"project_id" uuid not null,
"package_id" text not null,
"claimed_at" timestamp with time zone not null
);
create table private."commercial_test_access_periods" (
"id" uuid default gen_random_uuid() not null,
"pass_id" uuid not null,
"request_id" uuid not null,
"kind" text not null,
"starts_at" timestamp with time zone not null,
"expires_at" timestamp with time zone not null,
"duration_hours" integer not null,
"recorded_by" uuid not null,
"recorded_at" timestamp with time zone not null,
"reason" text not null
);
create table private."commercial_test_access_revocations" (
"pass_id" uuid not null,
"revoked_by" uuid not null,
"revoked_at" timestamp with time zone not null,
"reason" text not null
);
alter table private."commercial_test_access_claims" add constraint "commercial_test_access_claims_account_id_project_id_packag_fkey" FOREIGN KEY (account_id, project_id, package_id) REFERENCES private.commercial_test_access_bindings(account_id, project_id, package_id);
alter table private."commercial_test_access_claims" add constraint "commercial_test_access_claims_pass_id_fkey" FOREIGN KEY (pass_id) REFERENCES private.commercial_test_access_passes(id);
alter table private."commercial_test_access_claims" add constraint "commercial_test_access_claims_pkey" PRIMARY KEY (pass_id);
alter table private."commercial_test_access_periods" add constraint "commercial_test_access_periods_check" CHECK ((expires_at = (starts_at + make_interval(hours => duration_hours))));
alter table private."commercial_test_access_periods" add constraint "commercial_test_access_periods_duration_hours_check" CHECK (((duration_hours >= 1) AND (duration_hours <= 8760)));
alter table private."commercial_test_access_periods" add constraint "commercial_test_access_periods_kind_check" CHECK ((kind = ANY (ARRAY['activation'::text, 'extension'::text])));
alter table private."commercial_test_access_periods" add constraint "commercial_test_access_periods_pass_id_fkey" FOREIGN KEY (pass_id) REFERENCES private.commercial_test_access_claims(pass_id);
alter table private."commercial_test_access_periods" add constraint "commercial_test_access_periods_pkey" PRIMARY KEY (id);
alter table private."commercial_test_access_periods" add constraint "commercial_test_access_periods_reason_check" CHECK (((length(btrim(reason)) >= 8) AND (length(btrim(reason)) <= 500)));
alter table private."commercial_test_access_periods" add constraint "commercial_test_access_periods_request_id_key" UNIQUE (request_id);
alter table private."commercial_test_access_revocations" add constraint "commercial_test_access_revocations_pass_id_fkey" FOREIGN KEY (pass_id) REFERENCES private.commercial_test_access_passes(id);
alter table private."commercial_test_access_revocations" add constraint "commercial_test_access_revocations_pkey" PRIMARY KEY (pass_id);
alter table private."commercial_test_access_revocations" add constraint "commercial_test_access_revocations_reason_check" CHECK (((length(btrim(reason)) >= 8) AND (length(btrim(reason)) <= 500)));
alter table private."site_account_trial_claims" add constraint "site_account_trial_claims_pkey" PRIMARY KEY (owner_user_id);
alter table private."site_account_trial_claims" add constraint "site_account_trial_claims_window_check" CHECK ((trial_ends_at = (claimed_at + '24:00:00'::interval)));
alter table private."site_account_trial_claims" add constraint "site_trial_claim_owner_retention_fk" FOREIGN KEY (owner_user_id) REFERENCES auth.users(id) ON DELETE CASCADE;
alter table private."site_account_trial_claims" add constraint "site_trial_claim_project_retention_fk" FOREIGN KEY (claimed_project_id) REFERENCES site_projects(id) ON DELETE SET NULL;
CREATE OR REPLACE FUNCTION private.commercial_test_has_access_pass(p_account uuid, p_project uuid, p_package text, p_at timestamp with time zone)
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
 select exists(select 1 from private.commercial_test_access_claims c
 join private.commercial_test_access_periods t on t.pass_id=c.pass_id
 join public.site_projects s on s.id=c.project_id and s.owner_user_id=c.account_id
 join auth.users u on u.id=c.account_id
 where c.account_id=p_account and c.project_id=p_project and c.package_id=p_package
 and (u.banned_until is null or u.banned_until<=p_at) and coalesce(u.raw_app_meta_data->>'account_suspended','false')<>'true'
 and not exists(select 1 from private.account_deletion_jobs j where j.user_id=c.account_id)
 and t.starts_at<=p_at and t.expires_at>p_at
 and not exists(select 1 from private.commercial_test_access_revocations r where r.pass_id=c.pass_id and r.revoked_at<=p_at))
$function$;
CREATE OR REPLACE FUNCTION private.test_billing_has_trial_proof(p_project uuid, p_owner uuid, p_at timestamp with time zone)
 RETURNS boolean
 LANGUAGE sql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
select exists(select 1 from public.site_billing_accounts b join private.site_account_trial_claims c on c.owner_user_id=b.owner_user_id and c.claimed_project_id=b.project_id
 where b.project_id=p_project and b.owner_user_id=p_owner and b.billing_status in ('trialing','paused')
 and c.claimed_at=b.first_published_at and c.trial_ends_at=b.trial_ends_at and c.trial_ends_at=c.claimed_at+interval '24 hours' and c.claimed_at<=p_at
 and (b.billing_status='trialing' or c.trial_ends_at<=p_at)
 and b.billing_plan_id is null and b.last_payment_at is null and b.razorpay_order_id is null and b.razorpay_payment_id is null
 and b.razorpay_subscription_id is null and b.razorpay_plan_id is null and b.razorpay_subscription_status is null
 and b.billing_period_start is null and b.billing_period_end is null and b.grace_ends_at is null and not b.cancel_at_period_end and b.cancellation_requested_at is null and b.cancelled_at is null);
$function$;
revoke all on function private.commercial_test_has_access_pass(uuid,uuid,text,timestamptz),private.test_billing_has_trial_proof(uuid,uuid,timestamptz) from public,anon,authenticated,service_role;
delete from private.account_deletion_jobs where user_id='10000000-0000-4000-8000-000000000002';
update public.site_billing_accounts set billing_status='trialing',first_published_at=now()-interval '1 hour',trial_ends_at=now()+interval '23 hours',billing_period_end=null where project_id='20000000-0000-4000-8000-000000000001';
do $trial$ declare p uuid:='20000000-0000-4000-8000-000000000001';u uuid:='10000000-0000-4000-8000-000000000002';begin
 if private.test_billing_has_trial_proof(p,u,now()) or public.site_project_has_public_entitlement(p) then raise exception 'Unproved trial accepted';end if;
 insert into private.site_account_trial_claims(owner_user_id,claimed_project_id,claimed_at,trial_ends_at) values(u,p,now()-interval '1 hour',now()+interval '23 hours');
 if not private.test_billing_has_trial_proof(p,u,now()) or not public.site_project_has_public_entitlement(p) then raise exception 'Matching trial proof denied';end if;
 if private.test_billing_has_trial_proof(p,'10000000-0000-4000-8000-000000000003',now()) then raise exception 'Foreign trial accepted';end if;
 update public.site_billing_accounts set razorpay_order_id='synthetic-unexpected-payment' where project_id=p;
 if private.test_billing_has_trial_proof(p,u,now()) or public.site_project_has_public_entitlement(p) then raise exception 'Payment-tainted trial accepted';end if;
 update public.site_billing_accounts set razorpay_order_id=null,trial_ends_at=now()+interval '22 hours' where project_id=p;
 if private.test_billing_has_trial_proof(p,u,now()) or public.site_project_has_public_entitlement(p) then raise exception 'Mismatched trial end accepted';end if;
 update public.site_billing_accounts set first_published_at=now()-interval '25 hours',trial_ends_at=now()-interval '1 hour' where project_id=p;
 update private.site_account_trial_claims set claimed_at=now()-interval '25 hours',trial_ends_at=now()-interval '1 hour' where owner_user_id=u;
 if public.site_project_has_public_entitlement(p) then raise exception 'Expired trial published';end if;
end $trial$;
do $pass$ declare p uuid:='20000000-0000-4000-8000-000000000001';u uuid:='10000000-0000-4000-8000-000000000002';other uuid:='10000000-0000-4000-8000-000000000003';pass uuid:='70000000-0000-4000-8000-000000000001';pkg text:='tpl_skillbridge_education_v1';begin
 insert into private.commercial_test_access_bindings(project_id,account_id,package_id) values(p,u,pkg);
 update private.site_billing_enforcement_settings set public_enforcement_enabled=false;
 if public.site_project_has_public_entitlement(p) then raise exception 'Unclaimed pass inherited legacy bypass';end if;
 insert into private.commercial_test_access_passes values(pass);
 insert into private.commercial_test_access_claims values(pass,u,p,pkg,now()-interval '1 hour');
 if private.commercial_test_has_access_pass(u,p,pkg,now()) then raise exception 'Claim without period accepted';end if;
 insert into private.commercial_test_access_periods(pass_id,request_id,kind,starts_at,expires_at,duration_hours,recorded_by,recorded_at,reason) values(pass,'70000000-0000-4000-8000-000000000002','activation',now()-interval '1 hour',now()+interval '1 hour',2,'10000000-0000-4000-8000-000000000001',now(),'Synthetic fixture pass');
 if not private.commercial_test_has_access_pass(u,p,pkg,now()) or not public.site_project_has_public_entitlement(p) then raise exception 'Valid scoped pass denied';end if;
 if private.commercial_test_has_access_pass(other,p,pkg,now()) or private.commercial_test_has_access_pass(u,p,'tpl_biostudio_v1',now()) or private.commercial_test_has_access_pass(u,'20000000-0000-4000-8000-000000000002',pkg,now()) or private.commercial_test_has_access_pass(u,p,pkg,now()+interval '2 hours') then raise exception 'Foreign, wrong-template or expired pass accepted';end if;
 update auth.users set banned_until=now()+interval '1 day' where id=u;
 if private.commercial_test_has_access_pass(u,p,pkg,now()) or public.site_project_has_public_entitlement(p) then raise exception 'Banned pass holder accepted';end if;
 update auth.users set banned_until=null where id=u;
 insert into private.account_deletion_jobs values(u);
 if private.commercial_test_has_access_pass(u,p,pkg,now()) or public.site_project_has_public_entitlement(p) then raise exception 'Deletion-pending pass holder accepted';end if;
 delete from private.account_deletion_jobs where user_id=u;
 insert into private.commercial_test_access_revocations values(pass,'10000000-0000-4000-8000-000000000001',now(),'Synthetic revocation');
 if private.commercial_test_has_access_pass(u,p,pkg,now()) or public.site_project_has_public_entitlement(p) then raise exception 'Revoked pass accepted';end if;
end $pass$;
\ir perfection-combined-capture-refund-proofs.sql
rollback to savepoint trial_pass_proof_replay;
\echo ACTUAL_TRIAL_AND_PASS_PROOFS_PASSED
