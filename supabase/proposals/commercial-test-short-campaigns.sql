-- TESTING001 only. Timed first-paid-purchase short-plan rates. Apply last.
-- Campaign rates are immutable ordinary catalogue revisions with separate
-- metadata. Existing exact-price foreign keys and payment contracts stay intact.
alter table private.commercial_test_monthly_catalogue
 add column campaign_base_revision integer,
 add column campaign_title text,
 add column campaign_starts_at timestamptz,
 add column campaign_ends_at timestamptz,
 add foreign key(package_id,campaign_base_revision) references private.commercial_test_monthly_catalogue(package_id,revision),
 add check((campaign_base_revision is null and campaign_title is null and campaign_starts_at is null and campaign_ends_at is null) or
 (campaign_base_revision is not null and campaign_base_revision<revision and campaign_title is not null and length(campaign_title) between 3 and 80 and campaign_starts_at is not null and campaign_ends_at is not null and campaign_ends_at>campaign_starts_at));
alter table private.commercial_test_flex_prices
 add column campaign_base_revision integer,
 add column campaign_title text,
 add column campaign_starts_at timestamptz,
 add column campaign_ends_at timestamptz,
 add foreign key(package_id,campaign_base_revision) references private.commercial_test_flex_prices(package_id,revision),
 add check((campaign_base_revision is null and campaign_title is null and campaign_starts_at is null and campaign_ends_at is null) or
 (campaign_base_revision is not null and campaign_base_revision<revision and campaign_title is not null and length(campaign_title) between 3 and 80 and campaign_starts_at is not null and campaign_ends_at is not null and campaign_ends_at>campaign_starts_at));
create table private.commercial_test_short_campaign_stops(
 kind text not null check(kind in ('monthly','flex')),package_id text not null,revision integer not null,
 stopped_by uuid not null,reason text not null check(length(btrim(reason)) between 8 and 500),
 stopped_at timestamptz not null default clock_timestamp(),primary key(kind,package_id,revision)
);
alter table private.commercial_test_short_campaign_stops enable row level security;
revoke all on private.commercial_test_short_campaign_stops from public,anon,authenticated,service_role;
create trigger short_campaign_stop_immutable before update or delete on private.commercial_test_short_campaign_stops for each row execute function private.commercial_test_immutable_evidence();
create view private.commercial_test_short_rates with (security_invoker=true) as
 select 'monthly'::text kind,package_id,revision,amount_minor rate_minor,campaign_base_revision,campaign_title,campaign_starts_at,campaign_ends_at,created_at from private.commercial_test_monthly_catalogue
 union all
 select 'flex',package_id,revision,daily_minor,campaign_base_revision,campaign_title,campaign_starts_at,campaign_ends_at,created_at from private.commercial_test_flex_prices;
revoke all on private.commercial_test_short_rates from public,anon,authenticated,service_role;
create function private.commercial_test_short_effective_revision(p_package text,p_kind text)
returns integer language sql stable security definer set search_path='' as $$
 with base as (select revision from private.commercial_test_short_rates where kind=p_kind and package_id=p_package and campaign_base_revision is null order by revision desc limit 1)
 select coalesce((select c.revision from private.commercial_test_short_rates c,base b
 where c.kind=p_kind and c.package_id=p_package and c.campaign_base_revision=b.revision
 and c.campaign_starts_at<=statement_timestamp() and c.campaign_ends_at>statement_timestamp()
 and auth.uid() is not null and not exists(select 1 from private.commercial_test_acquisitions a where a.account_id=auth.uid())
 and not exists(select 1 from private.site_test_payment_orders a where a.owner_user_id=auth.uid() and a.status='paid')
 and not exists(select 1 from private.site_test_payment_upgrade_orders a where a.owner_user_id=auth.uid() and a.status='paid')
 and not exists(select 1 from private.site_publishing_orders a where a.owner_user_id=auth.uid() and a.status='paid')
 and not exists(select 1 from private.commercial_test_short_campaign_stops s where (s.kind,s.package_id,s.revision)=(c.kind,c.package_id,c.revision))
 order by c.revision desc limit 1),(select revision from base))
$$;
revoke all on function private.commercial_test_short_effective_revision(text,text) from public,anon,authenticated,service_role;
create function public.commercial_test_schedule_short_offer(p_kind text,p_package text,p_base_revision integer,p_title text,p_rate_minor integer,p_starts_at timestamptz,p_ends_at timestamptz,p_reason text)
returns integer language plpgsql security definer set search_path='' as $$
declare actor uuid:=private.commercial_test_require_exception_owner(); base record; started timestamptz:=coalesce(p_starts_at,clock_timestamp()); next_revision integer;
begin
 if actor is null then raise insufficient_privilege;end if;
 if current_setting('transaction_isolation')<>'read committed' then raise exception 'commercial_requires_read_committed';end if;
 if p_kind is null or p_kind not in ('monthly','flex') or p_package is null or p_base_revision is null or p_rate_minor is null or p_rate_minor<1000 or p_ends_at is null or not isfinite(started) or not isfinite(p_ends_at) or p_ends_at<=greatest(started,clock_timestamp()) or started<clock_timestamp()-interval '5 minutes' or length(btrim(coalesce(p_title,''))) not between 3 and 80 or length(btrim(coalesce(p_reason,''))) not between 8 and 500 then raise exception 'short_campaign_invalid';end if;
 perform pg_advisory_xact_lock(hashtextextended('commercial-'||p_kind||'-price:'||p_package,0));
 select * into strict base from private.commercial_test_short_rates where kind=p_kind and package_id=p_package and campaign_base_revision is null order by revision desc limit 1;
 if base.revision<>p_base_revision or p_rate_minor>=base.rate_minor then raise exception 'short_campaign_price_or_revision_changed';end if;
 if exists(select 1 from private.commercial_test_short_rates c where c.kind=p_kind and c.package_id=p_package and c.campaign_base_revision=base.revision and c.campaign_starts_at<p_ends_at and c.campaign_ends_at>started and not exists(select 1 from private.commercial_test_short_campaign_stops s where (s.kind,s.package_id,s.revision)=(c.kind,c.package_id,c.revision))) then raise exception 'short_campaign_overlap';end if;
 select max(revision)+1 into next_revision from private.commercial_test_short_rates where kind=p_kind and package_id=p_package;
 if p_kind='monthly' then
 insert into private.commercial_test_monthly_catalogue(package_id,revision,amount_minor,changed_by,reason,campaign_base_revision,campaign_title,campaign_starts_at,campaign_ends_at) values(p_package,next_revision,p_rate_minor,actor,btrim(p_reason),base.revision,btrim(p_title),started,p_ends_at);
 else
 insert into private.commercial_test_flex_prices(package_id,revision,daily_minor,changed_by,reason,campaign_base_revision,campaign_title,campaign_starts_at,campaign_ends_at) values(p_package,next_revision,p_rate_minor,actor,btrim(p_reason),base.revision,btrim(p_title),started,p_ends_at);
 end if;
 return next_revision;
end $$;
create function public.commercial_test_stop_short_offer(p_kind text,p_package text,p_revision integer,p_reason text)
returns boolean language plpgsql security definer set search_path='' as $$
declare actor uuid:=private.commercial_test_require_exception_owner();
begin
 if actor is null then raise insufficient_privilege;end if;
 if p_kind is null or p_kind not in ('monthly','flex') or p_package is null or p_revision is null or length(btrim(coalesce(p_reason,''))) not between 8 and 500 then raise exception 'short_campaign_invalid';end if;
 perform pg_advisory_xact_lock(hashtextextended('commercial-'||p_kind||'-price:'||p_package,0));
 if not exists(select 1 from private.commercial_test_short_rates where kind=p_kind and package_id=p_package and revision=p_revision and campaign_base_revision is not null) then raise exception 'short_campaign_not_found';end if;
 insert into private.commercial_test_short_campaign_stops(kind,package_id,revision,stopped_by,reason) values(p_kind,p_package,p_revision,actor,btrim(p_reason)) on conflict do nothing;
 return true;
end $$;
create function public.commercial_test_list_short_offers()
returns jsonb language plpgsql security definer set search_path='' as $$
begin
 perform private.commercial_test_require_exception_owner();
 return jsonb_build_object('catalogue',coalesce((select jsonb_agg(to_jsonb(x) order by x.kind,x.package_id) from (select distinct on(kind,package_id) kind,package_id,revision,rate_minor from private.commercial_test_short_rates where campaign_base_revision is null order by kind,package_id,revision desc)x),'[]'::jsonb),
 'campaigns',coalesce((select jsonb_agg(to_jsonb(x) order by x.created_at desc) from (select c.kind,c.package_id,c.revision,c.rate_minor,c.campaign_title,c.campaign_starts_at,c.campaign_ends_at,c.created_at,case when s.revision is not null then 'revoked' when c.campaign_ends_at<=statement_timestamp() then 'expired' when c.campaign_base_revision<>(select max(b.revision) from private.commercial_test_short_rates b where b.kind=c.kind and b.package_id=c.package_id and b.campaign_base_revision is null) then 'superseded' when c.campaign_starts_at>statement_timestamp() then 'scheduled' else 'active' end status from private.commercial_test_short_rates c left join private.commercial_test_short_campaign_stops s on (s.kind,s.package_id,s.revision)=(c.kind,c.package_id,c.revision) where c.campaign_base_revision is not null order by c.created_at desc limit 100)x),'[]'::jsonb));
end $$;
revoke all on function public.commercial_test_schedule_short_offer(text,text,integer,text,integer,timestamptz,timestamptz,text),public.commercial_test_stop_short_offer(text,text,integer,text),public.commercial_test_list_short_offers() from public,anon,authenticated,service_role;
grant execute on function public.commercial_test_schedule_short_offer(text,text,integer,text,integer,timestamptz,timestamptz,text),public.commercial_test_stop_short_offer(text,text,integer,text),public.commercial_test_list_short_offers() to authenticated;


create or replace function private.commercial_test_review_monthly(p_draft uuid)
returns jsonb language plpgsql stable security definer set search_path='' as $$
declare d record; m private.commercial_test_monthly_catalogue%rowtype;
begin
 if auth.uid() is null or not coalesce(private.is_active_account_for_write(),false) then raise insufficient_privilege;end if;
 select x.project_id,x.package_id into strict d from public.site_drafts x join public.site_projects p on p.id=x.project_id and p.owner_user_id=auth.uid()
 where x.id=p_draft and x.owner_user_id=auth.uid() and p.status in ('draft','published');
 if exists(select 1 from private.commercial_test_access_bindings b where b.account_id=auth.uid() and (b.project_id,b.package_id) is distinct from (d.project_id,d.package_id)) then raise exception 'access_account_already_bound';end if;
 select * into strict m from private.commercial_test_monthly_catalogue where package_id=d.package_id and revision=private.commercial_test_short_effective_revision(d.package_id,'monthly');
 return jsonb_build_object('review_only',true,'currency','INR','days',30,'revision',m.revision,'due_minor',m.amount_minor,'renewal_minor',m.amount_minor,'price_reason','monthly','campaign_ends_at',m.campaign_ends_at);
end $$;
revoke all on function private.commercial_test_review_monthly(uuid) from public,anon,authenticated,service_role;

create or replace function public.commercial_test_prepare_monthly_quote(p_draft uuid)
returns jsonb language plpgsql security definer set search_path='' as $$
declare actor uuid:=auth.uid(); d record; price jsonb; saved private.commercial_test_quotes%rowtype; started timestamptz;
begin
 if actor is null or not coalesce(private.is_active_account_for_write(),false) then raise insufficient_privilege;end if;
 if current_setting('transaction_isolation')<>'read committed' then raise exception 'commercial_requires_read_committed';end if;
 perform pg_advisory_xact_lock(hashtextextended(actor::text,0));
 perform pg_advisory_xact_lock(hashtextextended('commercial-test-quote:'||actor::text,0));
 perform 1 from private.commercial_test_monthly_release where singleton and enabled for share;
 if not found then raise exception 'monthly_checkout_unavailable' using errcode='55000';end if;
 select x.project_id,x.package_id into strict d from public.site_drafts x join public.site_projects p on p.id=x.project_id and p.owner_user_id=actor
 where x.id=p_draft and x.owner_user_id=actor and p.status in ('draft','published');
 perform pg_advisory_xact_lock(hashtextextended('commercial-monthly-price:'||d.package_id,0));
 started:=clock_timestamp();price:=private.commercial_test_review_monthly(p_draft);
 select * into saved from private.commercial_test_quotes where account_id=actor and draft_id=p_draft and project_id=d.project_id and package_id=d.package_id
 and price_reason='monthly' and days=30 and revision=(price->>'revision')::int and due_minor=(price->>'due_minor')::int and expires_at>started and ((price->>'campaign_ends_at') is null or expires_at<=(price->>'campaign_ends_at')::timestamptz) order by created_at desc limit 1;
 if not found then
 insert into private.commercial_test_quotes(account_id,project_id,draft_id,package_id,days,revision,due_minor,renewal_minor,price_reason,created_at,expires_at)
 values(actor,d.project_id,p_draft,d.package_id,30,(price->>'revision')::int,(price->>'due_minor')::int,(price->>'renewal_minor')::int,'monthly',started,least(started+interval '15 minutes',(price->>'campaign_ends_at')::timestamptz)) returning * into saved;
 end if;
 return jsonb_build_object('quote_id',saved.id,'review_only',true,'currency','INR','days',30,'revision',saved.revision,'due_minor',saved.due_minor,'renewal_minor',saved.renewal_minor,'price_reason','monthly','expires_at',saved.expires_at);
end $$;
revoke all on function public.commercial_test_prepare_monthly_quote(uuid) from public,anon,authenticated,service_role;
grant execute on function public.commercial_test_prepare_monthly_quote(uuid) to authenticated;

create or replace function public.commercial_test_review_my_price(p_draft uuid,p_days integer)
returns jsonb language plpgsql stable security definer set search_path='' as $$
declare package text; flex private.commercial_test_flex_prices%rowtype;
begin
 if auth.uid() is null or not coalesce(private.is_active_account_for_write(),false) then raise insufficient_privilege; end if;
 select d.package_id into strict package from public.site_drafts d join public.site_projects p on p.id=d.project_id
 where d.id=p_draft and d.owner_user_id=auth.uid() and p.owner_user_id=auth.uid();
 if p_days between 1 and 30 then
   select * into strict flex from private.commercial_test_flex_prices f where f.package_id=package and f.revision=private.commercial_test_short_effective_revision(package,'flex');
   return jsonb_build_object('review_only',true,'currency','INR','days',p_days,'revision',flex.revision,
     'due_minor',p_days*flex.daily_minor,'renewal_minor',p_days*flex.daily_minor,'price_reason','flex','daily_minor',flex.daily_minor,'campaign_ends_at',flex.campaign_ends_at);
 end if;
 return private.commercial_test_account_catalogue_review(package,p_days);
end $$;
revoke all on function public.commercial_test_review_my_price(uuid,integer) from public,anon,authenticated,service_role;
grant execute on function public.commercial_test_review_my_price(uuid,integer) to authenticated;

create or replace function public.commercial_test_review_flex(p_draft uuid,p_days integer default null,p_budget_minor integer default null)
returns jsonb language plpgsql security definer set search_path='' as $$
declare actor uuid:=auth.uid(); d record; price private.commercial_test_flex_prices%rowtype; result jsonb; long_price private.commercial_price_revisions%rowtype; first_paid boolean; long_due int;
begin
 if actor is null or not coalesce(private.is_active_account_for_write(),false) then raise exception 'account_unavailable' using errcode='42501';end if;
 if current_setting('transaction_isolation')<>'read committed' then raise exception 'flex_requires_read_committed' using errcode='40001';end if;
 perform pg_advisory_xact_lock(hashtextextended(actor::text,0));
 select x.project_id,x.package_id into d from public.site_drafts x join public.site_projects s on s.id=x.project_id and s.owner_user_id=actor
 where x.id=p_draft and x.owner_user_id=actor and s.status in ('draft','published');
 if not found then raise exception 'flex_site_unavailable' using errcode='42501';end if;
 if exists(select 1 from private.commercial_test_access_bindings b where b.account_id=actor and (b.project_id,b.package_id) is distinct from (d.project_id,d.package_id)) then raise exception 'access_account_already_bound';end if;
 perform private.commercial_test_assert_new_intent(actor,d.project_id,null);
 if not private.site_legal_public_access_allowed(d.project_id) or not private.site_legal_action_allowed(actor,d.project_id,null,null) then raise exception 'flex_site_unavailable' using errcode='42501';end if;
 perform pg_advisory_xact_lock(hashtextextended('commercial-flex-price:'||d.package_id,0));
 select * into price from private.commercial_test_flex_prices x where x.package_id=d.package_id and x.revision=private.commercial_test_short_effective_revision(d.package_id,'flex');
 if not found then raise exception 'flex_template_unavailable';end if;
 result:=private.commercial_test_flex_calculate(price.daily_minor,p_days,p_budget_minor);
 select * into strict long_price from private.commercial_price_revisions x where x.package_id=d.package_id and x.days=90 order by revision desc limit 1;
 first_paid:=not exists(select 1 from private.commercial_test_acquisitions x where x.account_id=actor)
 and not exists(select 1 from private.site_test_payment_orders x where x.owner_user_id=actor and x.status='paid')
 and not exists(select 1 from private.site_test_payment_upgrade_orders x where x.owner_user_id=actor and x.status='paid')
 and not exists(select 1 from private.site_publishing_orders x where x.owner_user_id=actor and x.status='paid');
 long_due:=case when first_paid then long_price.first_minor else long_price.standard_minor end;
 return result||jsonb_build_object('review_only',true,'payment_enabled',false,'project_id',d.project_id,'draft_id',p_draft,
  'package_id',d.package_id,'revision',price.revision,'reviewed_at',clock_timestamp(),'first_paid_purchase',first_paid,
  'comparison_90d_minor',long_due,'comparison_90d_revision',long_price.revision,'comparison_90d_introductory',long_due<long_price.standard_minor,
  'commission_rule','first_eligible_paid_purchase_only','auto_renew',false);
end $$;
revoke all on function public.commercial_test_review_flex(uuid,integer,integer) from public,anon,authenticated,service_role;
grant execute on function public.commercial_test_review_flex(uuid,integer,integer) to authenticated;

create or replace function public.commercial_test_owner_monthly_prices()
returns jsonb language plpgsql security definer set search_path='' as $$
begin
 perform private.commercial_test_require_exception_owner();
 return coalesce((select jsonb_agg(to_jsonb(x) order by x.package_id) from
 (select distinct on(package_id) package_id,revision,amount_minor,created_at,reason
 from private.commercial_test_monthly_catalogue where campaign_base_revision is null order by package_id,revision desc) x),'[]'::jsonb);
end $$;
create or replace function public.commercial_test_owner_revise_monthly(p_package text,p_revision integer,p_amount_minor integer,p_reason text)
returns integer language plpgsql security definer set search_path='' as $$
declare actor uuid:=private.commercial_test_require_exception_owner(); price private.commercial_test_monthly_catalogue%rowtype;
begin
 if actor is null then raise insufficient_privilege;end if;
 if current_setting('transaction_isolation')<>'read committed' then raise exception 'commercial_requires_read_committed';end if;
 if p_package is null or p_revision is null or p_amount_minor is null or p_amount_minor not between 1000 and 10000000 or length(btrim(coalesce(p_reason,''))) not between 8 and 500 then raise exception 'monthly_price_invalid';end if;
 perform pg_advisory_xact_lock(hashtextextended('commercial-monthly-price:'||p_package,0));
 select * into price from private.commercial_test_monthly_catalogue where package_id=p_package and campaign_base_revision is null order by revision desc limit 1;
 if not found then raise exception 'monthly_template_unavailable';end if;
 if price.revision is distinct from p_revision then raise exception 'monthly_catalog_changed' using errcode='40001';end if;
 if price.amount_minor=p_amount_minor then return price.revision;end if;
 insert into private.commercial_test_monthly_catalogue(package_id,revision,amount_minor,changed_by,reason)
 values(p_package,(select max(revision)+1 from private.commercial_test_monthly_catalogue where package_id=p_package),p_amount_minor,actor,btrim(p_reason)) returning revision into price.revision;
 return price.revision;
end $$;
revoke all on function public.commercial_test_owner_monthly_prices(),public.commercial_test_owner_revise_monthly(text,integer,integer,text) from public,anon,authenticated,service_role;
grant execute on function public.commercial_test_owner_monthly_prices(),public.commercial_test_owner_revise_monthly(text,integer,integer,text) to authenticated;

create or replace function public.commercial_test_owner_flex_prices()
returns jsonb language plpgsql security definer set search_path='' as $$
begin
 perform private.commercial_test_require_exception_owner();
 return (select jsonb_agg(to_jsonb(x) order by x.package_id) from
 (select distinct on(package_id) package_id,revision,daily_minor,created_at,reason from private.commercial_test_flex_prices where campaign_base_revision is null order by package_id,revision desc) x);
end $$;
create or replace function public.commercial_test_owner_revise_flex(p_package text,p_revision integer,p_daily_minor integer,p_reason text)
returns integer language plpgsql security definer set search_path='' as $$
declare actor uuid:=private.commercial_test_require_exception_owner(); price private.commercial_test_flex_prices%rowtype;
begin
 if p_daily_minor is null or p_daily_minor not between 1000 and 10000 or p_reason is null or length(btrim(p_reason)) not between 8 and 500 then raise exception 'flex_price_invalid';end if;
 perform pg_advisory_xact_lock(hashtextextended('commercial-flex-price:'||p_package,0));
 select * into price from private.commercial_test_flex_prices x where x.package_id=p_package and x.campaign_base_revision is null order by revision desc limit 1;
 if not found then raise exception 'flex_template_unavailable';end if;
 if price.revision is distinct from p_revision then raise exception 'flex_catalog_changed' using errcode='40001';end if;
 if price.daily_minor=p_daily_minor then return price.revision;end if;
 insert into private.commercial_test_flex_prices(package_id,revision,daily_minor,changed_by,reason)
 values(p_package,(select max(revision)+1 from private.commercial_test_flex_prices where package_id=p_package),p_daily_minor,actor,btrim(p_reason)) returning revision into price.revision;
 return price.revision;
end $$;
revoke all on function public.commercial_test_owner_flex_prices(),public.commercial_test_owner_revise_flex(text,integer,integer,text) from public,anon,authenticated,service_role;
grant execute on function public.commercial_test_owner_flex_prices(),public.commercial_test_owner_revise_flex(text,integer,integer,text) to authenticated;

-- TESTING001 proposal, apply after scheduled offers and monthly/Flex checkout.
-- Review-only availability hints; checkout, quote, legal, account and provider
-- checks remain authoritative. Never activates a release flag.
create or replace function public.commercial_test_template_catalogue(p_package text)
returns jsonb language plpgsql stable security definer set search_path='' as $$
declare prices jsonb; monthly jsonb; flex jsonb; checkout_enabled boolean;
begin
 if auth.uid() is null or not coalesce(private.is_active_account_for_write(),false) then raise insufficient_privilege; end if;
 select exists(select 1 from private.commercial_test_checkout_release where singleton and enabled) into checkout_enabled;
 select coalesce(jsonb_agg(jsonb_build_object('days',r.days,'revision',r.revision,'first_minor',(q.value->>'effective_first_minor')::int,
 'standard_minor',r.standard_minor,'account_price',jsonb_build_object('due_minor',q.value->'due_minor','price_reason',q.value->'price_reason','discount_bps',q.value->'discount_bps'),'campaign',q.value->'campaign') order by r.days),'[]'::jsonb) into prices
 from (select distinct on (days) days,revision,first_minor,standard_minor from private.commercial_price_revisions
 where package_id=p_package and days in (90,365) order by days,revision desc) r
 cross join lateral (select private.commercial_test_account_catalogue_review(p_package,r.days) as value) q;
 select jsonb_build_object('kind','monthly','sku','commercial_test_monthly','days',30,'revision',m.revision,'amount_minor',m.amount_minor,'regular_minor',b.amount_minor,'campaign',case when m.campaign_base_revision is not null then jsonb_build_object('title',m.campaign_title,'ends_at',m.campaign_ends_at) end,'review_only',true,'payment_enabled',checkout_enabled and exists(select 1 from private.commercial_test_monthly_release where singleton and enabled))
 into monthly from private.commercial_test_monthly_catalogue m join private.commercial_test_monthly_catalogue b on b.package_id=m.package_id and b.revision=coalesce(m.campaign_base_revision,m.revision) where m.package_id=p_package and m.revision=private.commercial_test_short_effective_revision(p_package,'monthly');
 select jsonb_build_object('kind','flex','sku','commercial_test_flex','revision',f.revision,'daily_minor',f.daily_minor,'regular_minor',b.daily_minor,'campaign',case when f.campaign_base_revision is not null then jsonb_build_object('title',f.campaign_title,'ends_at',f.campaign_ends_at) end,'max_days',30,'review_only',true,
 'payment_enabled',checkout_enabled and exists(select 1 from private.commercial_test_flex_release where singleton and enabled)) into flex from private.commercial_test_flex_prices f join private.commercial_test_flex_prices b on b.package_id=f.package_id and b.revision=coalesce(f.campaign_base_revision,f.revision) where f.package_id=p_package and f.revision=private.commercial_test_short_effective_revision(p_package,'flex');
 return jsonb_build_object('review_only',true,'currency','INR','package_id',p_package,'payment_enabled',checkout_enabled,'prices',prices,'monthly',monthly,'flex',flex);
end $$;
revoke all on function public.commercial_test_template_catalogue(text) from public,anon,authenticated,service_role;
grant execute on function public.commercial_test_template_catalogue(text) to authenticated;
