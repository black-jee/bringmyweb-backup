-- TESTING001 proposal only; install after monthly checkout and unified catalogue.
-- First eligible purchase campaigns for any registered fixed-term catalogue entry.
-- Independent private offers are not stacked. Ordinary Rs500 floor retained.
-- Existing submitted orders retain their immutable price. Unsubmitted stale quotes
-- must be reviewed again; expiring campaign quotes are capped to the deadline.
create table private.commercial_test_template_campaigns(
 id uuid primary key default gen_random_uuid(), package_id text not null, days integer not null check(days in (90,365)),
 revision integer not null, title text not null check(length(title) between 3 and 80),
 offer_minor integer not null check(offer_minor between 50000 and 10000000),
 starts_at timestamptz not null, ends_at timestamptz not null check(ends_at>starts_at),
 created_by uuid not null, created_at timestamptz not null default clock_timestamp(),
 reason text not null check(length(reason) between 8 and 500),
 foreign key(package_id,days,revision) references private.commercial_price_revisions(package_id,days,revision)
);
create table private.commercial_test_template_campaign_revocations(
 campaign_id uuid primary key references private.commercial_test_template_campaigns(id),
 revoked_by uuid not null, revoked_at timestamptz not null default clock_timestamp(),
 reason text not null check(length(reason) between 8 and 500)
);
alter table private.commercial_test_template_campaigns enable row level security;
alter table private.commercial_test_template_campaign_revocations enable row level security;
revoke all on private.commercial_test_template_campaigns,private.commercial_test_template_campaign_revocations from public,anon,authenticated,service_role;
create trigger campaign_immutable before update or delete on private.commercial_test_template_campaigns for each row execute function private.commercial_test_immutable_evidence();
create trigger campaign_revocation_immutable before update or delete on private.commercial_test_template_campaign_revocations for each row execute function private.commercial_test_immutable_evidence();
create index campaign_lookup on private.commercial_test_template_campaigns(package_id,days,revision,starts_at,ends_at);
create function private.commercial_test_active_campaign(p_package text,p_days integer,p_revision integer)
returns setof private.commercial_test_template_campaigns language sql volatile security definer set search_path='' as $$
 select c.* from private.commercial_test_template_campaigns c
 where c.package_id=p_package and c.days=p_days and c.revision=p_revision
 and c.starts_at<=clock_timestamp() and c.ends_at>clock_timestamp()
 and not exists(select 1 from private.commercial_test_template_campaign_revocations r where r.campaign_id=c.id)
 order by c.starts_at desc,c.id limit 1
$$;
revoke all on function private.commercial_test_active_campaign(text,integer,integer) from public,anon,authenticated,service_role;
create function public.commercial_test_schedule_template_offer(p_package text,p_days integer,p_revision integer,p_title text,p_offer_minor integer,p_starts_at timestamptz,p_ends_at timestamptz,p_reason text)
returns uuid language plpgsql security definer set search_path='' as $$
declare actor uuid:=private.commercial_test_require_exception_owner(); p private.commercial_price_revisions%rowtype; start_at timestamptz:=coalesce(p_starts_at,clock_timestamp()); result uuid;
begin
 if actor is null then raise insufficient_privilege;end if;
 if p_days is null or p_days not in(90,365) or p_revision is null or p_offer_minor is null or p_offer_minor<50000 or p_ends_at is null or not isfinite(start_at) or not isfinite(p_ends_at) or p_ends_at<=greatest(start_at,clock_timestamp()) or start_at<clock_timestamp()-interval '5 minutes' or length(btrim(coalesce(p_title,''))) not between 3 and 80 or length(btrim(coalesce(p_reason,''))) not between 8 and 500 then raise exception 'invalid_template_campaign';end if;
 perform pg_advisory_xact_lock(hashtextextended('commercial-price:'||p_package||':'||p_days::text,0));
 select * into strict p from private.commercial_price_revisions where package_id=p_package and days=p_days order by revision desc limit 1;
 if p.revision<>p_revision or p_offer_minor>p.standard_minor then raise exception 'campaign_price_or_revision_changed';end if;
 if exists(select 1 from private.commercial_test_template_campaigns c where c.package_id=p_package and c.days=p_days and c.revision=p_revision and c.starts_at<p_ends_at and c.ends_at>start_at and not exists(select 1 from private.commercial_test_template_campaign_revocations r where r.campaign_id=c.id)) then raise exception 'campaign_overlaps_existing';end if;
 insert into private.commercial_test_template_campaigns(package_id,days,revision,title,offer_minor,starts_at,ends_at,created_by,reason)
 values(p_package,p_days,p_revision,btrim(p_title),p_offer_minor,start_at,p_ends_at,actor,btrim(p_reason)) returning id into result;
 return result;
end $$;
create function public.commercial_test_stop_template_offer(p_campaign uuid,p_reason text)
returns boolean language plpgsql security definer set search_path='' as $$
declare actor uuid:=private.commercial_test_require_exception_owner(); c private.commercial_test_template_campaigns%rowtype;
begin
 if actor is null then raise insufficient_privilege;end if;
 if length(btrim(coalesce(p_reason,''))) not between 8 and 500 then raise exception 'invalid_campaign_reason';end if;
 select * into strict c from private.commercial_test_template_campaigns where id=p_campaign;
 perform pg_advisory_xact_lock(hashtextextended('commercial-price:'||c.package_id||':'||c.days::text,0));
 insert into private.commercial_test_template_campaign_revocations(campaign_id,revoked_by,reason) values(c.id,actor,btrim(p_reason)) on conflict(campaign_id) do nothing;
 return true;
end $$;
create function public.commercial_test_list_template_offers()
returns jsonb language plpgsql security definer set search_path='' as $$
begin
 perform private.commercial_test_require_exception_owner();
 return jsonb_build_object('catalogue',coalesce((select jsonb_agg(to_jsonb(p) order by p.package_id,p.days) from (select distinct on(package_id,days) package_id,days,revision,standard_minor,first_minor from private.commercial_price_revisions where days in(90,365) order by package_id,days,revision desc) p),'[]'::jsonb),
 'campaigns',coalesce((select jsonb_agg(to_jsonb(x) order by x.created_at desc) from (select c.id,c.package_id,c.days,c.revision,c.title,c.offer_minor,c.starts_at,c.ends_at,c.created_at,case when r.campaign_id is not null then 'revoked' when c.ends_at<=clock_timestamp() then 'expired' when c.revision<>(select max(p.revision) from private.commercial_price_revisions p where p.package_id=c.package_id and p.days=c.days) then 'superseded' when c.starts_at>clock_timestamp() then 'scheduled' else 'active' end as status from private.commercial_test_template_campaigns c left join private.commercial_test_template_campaign_revocations r on r.campaign_id=c.id order by c.created_at desc limit 100)x),'[]'::jsonb));
end $$;
revoke all on function public.commercial_test_schedule_template_offer(text,integer,integer,text,integer,timestamptz,timestamptz,text),public.commercial_test_stop_template_offer(uuid,text),public.commercial_test_list_template_offers() from public,anon,authenticated,service_role;
grant execute on function public.commercial_test_schedule_template_offer(text,integer,integer,text,integer,timestamptz,timestamptz,text),public.commercial_test_stop_template_offer(uuid,text),public.commercial_test_list_template_offers() to authenticated;
create or replace function private.commercial_test_account_catalogue_review(p_package text,p_days integer)
returns jsonb language plpgsql stable security definer set search_path='' as $$
declare package text:=p_package; price private.commercial_price_revisions%rowtype; first_purchase boolean; due int; personal int; reason text; exceptional private.commercial_test_exception_offers%rowtype; campaign private.commercial_test_template_campaigns%rowtype;
begin
 if auth.uid() is null or not coalesce(private.is_active_account_for_write(),false) then raise insufficient_privilege; end if;
 if p_days is null or p_days not in (90,365) then raise exception 'fixed_review_term_invalid';end if;
 select * into strict price from private.commercial_price_revisions where package_id=package and days=p_days order by revision desc limit 1;
 select not exists(select 1 from private.commercial_test_acquisitions where account_id=auth.uid()) into first_purchase;
 select * into campaign from private.commercial_test_active_campaign(package,p_days,price.revision);
 due:=case when first_purchase then coalesce(campaign.offer_minor,price.first_minor) else price.standard_minor end;
 reason:=case when due<price.standard_minor then 'introductory' else 'standard' end;
 select min(f.final_minor) into personal from private.commercial_test_private_offers f where f.customer_id=auth.uid()
 and f.package_id=package and f.days=p_days and f.revision=price.revision and f.revoked_at is null and f.expires_at>statement_timestamp()
 and not exists(select 1 from private.commercial_test_offer_holds h where h.offer_id=f.id and h.state in ('held','redeemed'));
 if personal<due then due:=personal; reason:='personal'; end if;
 if exists(select 1 from private.commercial_test_exception_checkout_release where singleton and enabled) then
 select e.* into exceptional from private.commercial_test_exception_offers e where e.customer_id=auth.uid() and e.package_id=package and e.days=p_days and e.revision=price.revision and e.standard_minor=price.standard_minor and e.created_at<=statement_timestamp() and (e.expires_at is null or e.expires_at>statement_timestamp()) and e.final_minor<due
 and not exists(select 1 from private.commercial_test_exception_revocations r where r.kind='offer' and r.exception_id=e.id)
 and not exists(select 1 from private.commercial_test_offer_holds h where h.offer_id=e.id and h.state in ('held','redeemed')) order by e.final_minor,e.created_at desc,e.id limit 1;
 if found then return jsonb_build_object('review_only',true,'currency','INR','days',price.days,'revision',price.revision,'due_minor',exceptional.final_minor,'renewal_minor',price.standard_minor,'price_reason','exceptional','exception_offer_id',exceptional.id,'discount_bps',exceptional.discount_bps,'effective_first_minor',coalesce(campaign.offer_minor,price.first_minor),'campaign',case when campaign.id is not null then jsonb_build_object('title',campaign.title,'ends_at',campaign.ends_at) end); end if;
 end if;
 return jsonb_build_object('review_only',true,'currency','INR','days',price.days,'revision',price.revision,
  'due_minor',due,'renewal_minor',price.standard_minor,'price_reason',reason,'campaign_ends_at',case when reason='introductory' then campaign.ends_at end,'effective_first_minor',coalesce(campaign.offer_minor,price.first_minor),'campaign',case when campaign.id is not null then jsonb_build_object('title',campaign.title,'ends_at',campaign.ends_at) end);
end $$;
revoke all on function private.commercial_test_account_catalogue_review(text,integer) from public,anon,authenticated,service_role;
create or replace function public.commercial_test_template_catalogue(p_package text)
returns jsonb language plpgsql stable security definer set search_path='' as $$
declare prices jsonb; monthly jsonb; flex jsonb;
begin
 if auth.uid() is null or not coalesce(private.is_active_account_for_write(),false) then raise insufficient_privilege; end if;
 select coalesce(jsonb_agg(jsonb_build_object('days',r.days,'revision',r.revision,'first_minor',(q.value->>'effective_first_minor')::int,
 'standard_minor',r.standard_minor,'account_price',jsonb_build_object('due_minor',q.value->'due_minor','price_reason',q.value->'price_reason','discount_bps',q.value->'discount_bps'),'campaign',q.value->'campaign') order by r.days),'[]'::jsonb) into prices
 from (select distinct on (days) days,revision,first_minor,standard_minor from private.commercial_price_revisions
 where package_id=p_package and days in (90,365) order by days,revision desc) r
 cross join lateral (select private.commercial_test_account_catalogue_review(p_package,r.days) as value) q;
 select jsonb_build_object('kind','monthly','sku','commercial_test_monthly','days',30,'revision',m.revision,'amount_minor',m.amount_minor,'review_only',true,'payment_enabled',false)
 into monthly from private.commercial_test_monthly_catalogue m where m.package_id=p_package order by m.revision desc limit 1;
 select jsonb_build_object('kind','flex','sku','commercial_test_flex','revision',f.revision,'daily_minor',f.daily_minor,'max_days',30,'review_only',true,
 'payment_enabled',false) into flex from private.commercial_test_flex_prices f where f.package_id=p_package order by f.revision desc limit 1;
 return jsonb_build_object('review_only',true,'currency','INR','package_id',p_package,'prices',prices,'monthly',monthly,'flex',flex);
end $$;
revoke all on function public.commercial_test_template_catalogue(text) from public,anon,authenticated,service_role;
grant execute on function public.commercial_test_template_catalogue(text) to authenticated;
CREATE OR REPLACE FUNCTION public.commercial_test_prepare_quote(p_draft uuid, p_days integer)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
 actor uuid := auth.uid();
 terms record;
 saved private.commercial_test_quotes%rowtype;
 started timestamptz;
begin
 if actor is null or not coalesce(private.is_active_account_for_write(),false) then raise insufficient_privilege; end if;
 perform pg_advisory_xact_lock(hashtextextended(actor::text,0));
 perform pg_advisory_xact_lock(hashtextextended('commercial-test-quote:'||actor::text,0));
 started := clock_timestamp();
 select d.project_id,d.package_id,q.value as price,coalesce(o.id,e.id) as offer_id,least(coalesce(o.expires_at,e.expires_at),(q.value->>'campaign_ends_at')::timestamptz) as offer_expiry into strict terms
 from public.site_drafts d join public.site_projects p on p.id=d.project_id and p.owner_user_id=actor
 cross join lateral (select public.commercial_test_review_my_price(d.id,p_days) as value) q
 left join lateral (
   select f.id,f.expires_at from private.commercial_test_private_offers f
   where (q.value->>'price_reason')='personal' and f.customer_id=actor and f.package_id=d.package_id
     and f.days=p_days and f.revision=(q.value->>'revision')::integer
     and f.final_minor=(q.value->>'due_minor')::integer and f.revoked_at is null and f.expires_at>started
     and not exists(select 1 from private.commercial_test_offer_holds h where h.offer_id=f.id and h.state in ('held','redeemed'))
   order by f.created_at desc,f.id limit 1
 ) o on true
 left join private.commercial_test_exception_offers e on e.id=(q.value->>'exception_offer_id')::uuid and e.customer_id=actor
 where d.id=p_draft and d.owner_user_id=actor;
 if terms.price->>'price_reason' in ('personal','exceptional') and terms.offer_id is null then
   raise exception 'Offer changed. Refresh the price.';
 end if;
 select * into saved from private.commercial_test_quotes
 where account_id=actor and draft_id=p_draft and project_id=terms.project_id and package_id=terms.package_id
   and days=p_days and revision=(terms.price->>'revision')::integer and expires_at>started
   and price_reason=terms.price->>'price_reason' and due_minor=(terms.price->>'due_minor')::int
   and (terms.offer_expiry is null or expires_at<=terms.offer_expiry)
   and offer_id is not distinct from terms.offer_id
   and flex_daily_minor is not distinct from (terms.price->>'daily_minor')::int
   and exception_discount_bps is not distinct from (terms.price->>'discount_bps')::int
 order by created_at desc limit 1;
 if not found then
   insert into private.commercial_test_quotes(account_id,project_id,draft_id,package_id,days,revision,
     due_minor,renewal_minor,price_reason,offer_id,created_at,expires_at,flex_daily_minor,exception_discount_bps)
   values(actor,terms.project_id,p_draft,terms.package_id,p_days,(terms.price->>'revision')::int,
     (terms.price->>'due_minor')::int,(terms.price->>'renewal_minor')::int,terms.price->>'price_reason',
     terms.offer_id,started,least(started+interval '15 minutes',terms.offer_expiry),(terms.price->>'daily_minor')::int,(terms.price->>'discount_bps')::int)
   returning * into saved;
 end if;
 return jsonb_build_object('quote_id',saved.id,'review_only',true,'days',saved.days,'revision',saved.revision,
   'currency','INR','due_minor',saved.due_minor,'renewal_minor',saved.renewal_minor,'price_reason',saved.price_reason,
   'expires_at',saved.expires_at,'flex_daily_minor',saved.flex_daily_minor,'exception_discount_bps',saved.exception_discount_bps);
end $function$;
