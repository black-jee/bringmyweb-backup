-- Disposable fixture only. Never run against a real Supabase project.
create role anon; create role authenticated; create role service_role;
create schema auth; create schema private;
create table auth.users(id uuid primary key,email text,created_at timestamptz not null default now(),banned_until timestamptz,raw_app_meta_data jsonb);
create function auth.uid() returns uuid language sql stable as $$select nullif(current_setting('fixture.uid',true),'')::uuid$$;
-- Simulate hosted helper drift: role alone does not establish MFA.
create function auth.jwt() returns jsonb language sql stable as $$select jsonb_build_object('aal',coalesce(nullif(current_setting('fixture.aal',true),''),'aal2'))$$;
create table private.account_deletion_jobs(user_id uuid primary key);
create function private.is_active_account() returns boolean language sql stable as $$select exists(select 1 from auth.users u where u.id=auth.uid() and (u.banned_until is null or u.banned_until<=now()) and coalesce(u.raw_app_meta_data->>'account_suspended','false')<>'true' and not exists(select 1 from private.account_deletion_jobs d where d.user_id=u.id))$$;
create function private.is_active_account_for_write() returns boolean language plpgsql as $$begin perform pg_advisory_xact_lock(hashtextextended(auth.uid()::text,0));return private.is_active_account();end;$$;
create function private.is_platform_owner_aal2() returns boolean language sql stable as $$select private.is_active_account() and current_setting('fixture.owner',true)='yes'$$;
create table private.site_publishing_orders(id uuid primary key, owner_user_id uuid, payment_mode text, status text, paid_at timestamptz, currency text, provider_order_id text,provider_payment_id text,amount_minor integer);
create table private.site_publishing_payment_evidence(order_id uuid,payment_mode text,provider_order_id text,provider_payment_id text,amount_minor integer,currency text,processing_status text,processed_at timestamptz);
create table private.site_live_payment_refund_reviews(publishing_order_id uuid,status text);

create table private.site_live_payment_upgrade_orders(id uuid primary key,owner_user_id uuid,status text,paid_at timestamptz);
