-- Minimal structural fixture, not a replay of the production schema.
create schema private;
create role anon nologin;
create role authenticated nologin;
create role service_role nologin;
create table public.site_package_releases(package_id text,package_version text,schema_version integer,is_active boolean,primary key(package_id,package_version,schema_version));
create table public.site_drafts(project_id text primary key,owner_user_id text,package_id text,package_version text,schema_version integer);
create table private.site_publishing_orders(id text primary key,project_id text,owner_user_id text,plan_id text not null,amount_minor integer not null,currency text not null,duration_days integer not null,payment_mode text not null,status text not null default 'pending');
