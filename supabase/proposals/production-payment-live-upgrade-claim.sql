-- REVIEW ONLY: after the original five Live payment modules.
-- This increment is not the complete launch package; all grants remain closed.
-- A durable claim before provider POST prevents two payable orders.
begin;

create table private.site_live_checkout_release_settings (
  singleton boolean primary key default true check(singleton),
  enabled boolean not null default false
);
insert into private.site_live_checkout_release_settings(singleton,enabled) values(true,false);
alter table private.site_live_checkout_release_settings enable row level security;
revoke all on private.site_live_checkout_release_settings from public,anon,authenticated,service_role;

create or replace function private.site_billing_has_verified_live_capture(
  p_project_id uuid, p_owner_user_id uuid, p_checked_at timestamptz
) returns boolean
language sql security definer set search_path = ''
as $function$
  select exists (
    select 1 from public.site_billing_accounts b
    where b.project_id = p_project_id and b.owner_user_id = p_owner_user_id
      and p_checked_at is not null
      and b.currency = 'INR' and b.pricing_version = 'dimw-one-time-v1'
      and b.razorpay_subscription_id is null
      and b.razorpay_plan_id is null and b.razorpay_subscription_status is null
      and b.last_payment_at is not null and b.last_payment_at <= p_checked_at
      and nullif(pg_catalog.btrim(b.razorpay_order_id), '') is not null
      and nullif(pg_catalog.btrim(b.razorpay_payment_id), '') is not null
      and b.billing_period_start >= b.last_payment_at
      and b.billing_period_end = b.billing_period_start + pg_catalog.make_interval(days =>
        case b.billing_plan_id
          when 'publish_1_month' then 30 when 'publish_3_months' then 90
          when 'publish_6_months' then 180 end)
      and ((b.billing_plan_id = 'publish_1_month' and b.amount_minor = 30000)
        or (b.billing_plan_id = 'publish_3_months' and b.amount_minor = 70000)
        or (b.billing_plan_id = 'publish_6_months' and b.amount_minor = 120000))
      and (
        exists (
          select 1 from private.site_publishing_orders o
          join private.site_publishing_payment_evidence e on e.order_id = o.id
          where o.project_id = b.project_id and o.owner_user_id = b.owner_user_id
            and o.payment_mode = 'live' and e.payment_mode = 'live'
            and o.status = 'paid' and o.plan_id = b.billing_plan_id
            and o.amount_minor = b.amount_minor and o.currency = b.currency
            and o.duration_days = case b.billing_plan_id
              when 'publish_1_month' then 30 when 'publish_3_months' then 90
              when 'publish_6_months' then 180 end
            and o.provider_order_id = b.razorpay_order_id
            and o.provider_payment_id = b.razorpay_payment_id
            and o.paid_at = b.last_payment_at
            and e.provider_order_id = o.provider_order_id
            and e.provider_payment_id = o.provider_payment_id
            and e.amount_minor = o.amount_minor and e.currency = o.currency
            and e.processing_status = 'processed'
            and e.event_created_at <= p_checked_at and e.processed_at <= p_checked_at
        ) or exists (
          select 1 from private.site_live_payment_upgrade_orders o
          join private.site_live_payment_upgrade_webhook_events e on e.upgrade_order_id = o.id
          where o.project_id = b.project_id and o.owner_user_id = b.owner_user_id
            and o.status = 'paid' and o.target_plan_id = b.billing_plan_id
            and o.target_amount_minor = b.amount_minor and o.amount_due_minor > 0
            and o.target_duration_days = case b.billing_plan_id
              when 'publish_1_month' then 30 when 'publish_3_months' then 90
              when 'publish_6_months' then 180 end
            and o.provider_order_id = b.razorpay_order_id
            and o.provider_payment_id = b.razorpay_payment_id
            and o.paid_at = b.last_payment_at and o.paid_at = b.billing_period_start
            and e.provider_payment_id = o.provider_payment_id
            and e.processing_status = 'processed'
            and e.event_created_at <= p_checked_at and e.processed_at <= p_checked_at
        )
      )
  );
$function$;
revoke all on function private.site_billing_has_verified_live_capture(uuid,uuid,timestamptz)
  from public,anon,authenticated,service_role;

create or replace function public.claim_site_live_payment_upgrade_provider_request(p_upgrade_order_id uuid)
returns boolean language plpgsql security definer set search_path=''
as $function$
declare v_owner uuid; v_project uuid; v_rows integer;
begin
  select o.owner_user_id,o.project_id into v_owner,v_project
  from private.site_live_payment_upgrade_orders o where o.id=p_upgrade_order_id;
  if not found or v_owner is null or v_project is null then return false; end if;
  perform pg_advisory_xact_lock(hashtextextended(v_owner::text,0));
  perform pg_advisory_xact_lock(hashtextextended('site-test-payment:'||v_project::text,0));
  if not exists(select 1 from auth.users u where u.id=v_owner
    and (u.banned_until is null or u.banned_until<=pg_catalog.clock_timestamp())
    and coalesce(u.raw_app_meta_data->>'account_suspended','false')<>'true')
    or exists(select 1 from private.account_deletion_jobs d where d.user_id=v_owner) then return false; end if;
  perform 1 from private.site_live_checkout_release_settings s where s.singleton and s.enabled for share;
  if not found then return false; end if;
  perform 1 from private.site_live_upgrade_release_settings s where s.singleton and s.enabled for share;
  if not found then return false; end if;
  perform 1 from private.site_asset_release_settings s where s.singleton and s.public_enforcement_enabled and s.private_asset_delivery_enabled for share;
  if not found then return false; end if;
  if exists(select 1 from private.site_publishing_orders x where x.project_id=v_project and x.status in ('pending','requesting','provider_unknown','created'))
  or not exists(select 1 from private.site_live_payment_upgrade_orders x
    join public.site_billing_accounts b on b.project_id=x.project_id and b.owner_user_id=x.owner_user_id
    join public.site_projects p on p.id=x.project_id and p.owner_user_id=x.owner_user_id and p.status='published'
    join public.site_publications s on s.project_id=p.id and s.owner_user_id=p.owner_user_id and s.is_published
    join public.site_versions v on v.id=s.version_id and v.project_id=p.id and v.owner_user_id=p.owner_user_id
    where x.id=p_upgrade_order_id and x.owner_user_id=v_owner and x.project_id=v_project
      and b.billing_status='active' and b.cancelled_at is null
      and b.billing_plan_id=x.source_plan_id and b.amount_minor=x.source_amount_minor
      and b.billing_period_start=x.source_period_start and b.billing_period_end=x.source_period_end
      and b.razorpay_order_id=x.source_razorpay_order_id and b.razorpay_payment_id=x.source_razorpay_payment_id
      and b.billing_period_start<=clock_timestamp() and b.billing_period_end>clock_timestamp()
      and (v.package_id,v.package_version,v.schema_version)=(x.package_id,x.package_version,x.schema_version)
      and private.site_billing_has_verified_live_capture(v_project,v_owner,clock_timestamp())) then return false; end if;
  update private.site_live_payment_upgrade_orders o set status='provider_unknown',updated_at=clock_timestamp()
    where o.id=p_upgrade_order_id and o.owner_user_id=v_owner and o.project_id=v_project
    and o.status='reserved' and o.provider_order_id is null and o.quote_expires_at>clock_timestamp();
  get diagnostics v_rows=row_count;
  return v_rows=1;
end;
$function$;
revoke all on function public.claim_site_live_payment_upgrade_provider_request(uuid) from public,anon,authenticated,service_role;

-- A successful provider attachment must follow a claim. The existing
-- reconciliation RPC independently validates receipt and supports late recovery.
do $patch$
declare src text; anchor text := $old$  if v_order.status <> 'reserved' or v_order.provider_order_id is not null then$old$;
begin
  src:=pg_get_functiondef('public.record_site_live_payment_upgrade_provider_order(uuid,text,bigint,text)'::regprocedure);
  if length(src)-length(replace(src,anchor,''))<>length(anchor) then raise exception 'live_upgrade_attach_baseline_drift'; end if;
  execute replace(src,anchor,$new$  if v_order.status <> 'provider_unknown' or v_order.provider_order_id is not null then$new$);
end;
$patch$;
revoke all on function public.record_site_live_payment_upgrade_provider_order(uuid,text,bigint,text) from public,anon,authenticated,service_role;
commit;
