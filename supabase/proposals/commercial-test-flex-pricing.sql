-- Flex Publish: immutable daily-price catalogue and customer price review.
-- Testing001 proposal only. No payable quote, provider request or entitlement mutation.
-- Install after the commercial and Growth Studio proposals; first paid acquisition
-- remains account-wide, regardless of amount. No threshold or extra commission.
create table private.commercial_test_flex_prices(
 package_id text not null check(package_id in ('tpl_biostudio_v1','tpl_skillbridge_education_v1')),
 revision integer not null check(revision>0),
 daily_minor integer not null check(daily_minor between 1000 and 10000),
 changed_by uuid,
 reason text not null check(length(btrim(reason)) between 8 and 500),
 created_at timestamptz not null default clock_timestamp(),
 primary key(package_id,revision),
 check((revision=1)=(changed_by is null))
);
insert into private.commercial_test_flex_prices(package_id,revision,daily_minor,reason)
values('tpl_biostudio_v1',1,1500,'Proposed launch daily price'),('tpl_skillbridge_education_v1',1,1900,'Proposed launch daily price');
alter table private.commercial_test_flex_prices enable row level security;
revoke all on private.commercial_test_flex_prices from public,anon,authenticated,service_role;
create trigger commercial_test_flex_price_immutable before update or delete on private.commercial_test_flex_prices
 for each row execute function private.commercial_test_immutable_evidence();

create function private.commercial_test_flex_calculate(p_rate integer,p_days integer,p_budget integer)
returns jsonb language plpgsql immutable set search_path='' as $$
declare days integer;
begin
 if p_rate is null or p_rate not between 1000 and 10000 or (p_days is null)=(p_budget is null) then
  raise exception 'flex_input_invalid' using errcode='22023';end if;
 if p_days is not null then
  if p_days not between 1 and 30 then raise exception 'flex_duration_invalid' using errcode='22023';end if;
  days:=p_days;
 else
  if p_budget not between 0 and 10000000 then raise exception 'flex_budget_invalid' using errcode='22023';end if;
  days:=least(30,p_budget/p_rate);
 end if;
 return jsonb_build_object('days',days,'duration_hours',days*24,'daily_minor',p_rate,'due_minor',days*p_rate,
  'unspent_budget_minor',case when p_budget is null then null else p_budget-days*p_rate end,
  'currency','INR','minimum_minor',p_rate,'maximum_days',30);
end $$;
revoke all on function private.commercial_test_flex_calculate(integer,integer,integer) from public,anon,authenticated,service_role;

create function public.commercial_test_review_flex(p_draft uuid,p_days integer default null,p_budget_minor integer default null)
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
 select * into price from private.commercial_test_flex_prices x where x.package_id=d.package_id order by revision desc limit 1;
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

-- Owner may revise draft prices before any payment release; never changes an order.
create function public.commercial_test_owner_flex_prices()
returns jsonb language plpgsql security definer set search_path='' as $$
begin
 perform private.commercial_test_require_exception_owner();
 return (select jsonb_agg(to_jsonb(x) order by x.package_id) from
 (select distinct on(package_id) package_id,revision,daily_minor,created_at,reason from private.commercial_test_flex_prices order by package_id,revision desc) x);
end $$;
create function public.commercial_test_owner_revise_flex(p_package text,p_revision integer,p_daily_minor integer,p_reason text)
returns integer language plpgsql security definer set search_path='' as $$
declare actor uuid:=private.commercial_test_require_exception_owner(); price private.commercial_test_flex_prices%rowtype;
begin
 if p_daily_minor is null or p_daily_minor not between 1000 and 10000 or p_reason is null or length(btrim(p_reason)) not between 8 and 500 then raise exception 'flex_price_invalid';end if;
 perform pg_advisory_xact_lock(hashtextextended('commercial-flex-price:'||p_package,0));
 select * into price from private.commercial_test_flex_prices x where x.package_id=p_package order by revision desc limit 1;
 if not found then raise exception 'flex_template_unavailable';end if;
 if price.revision is distinct from p_revision then raise exception 'flex_catalog_changed' using errcode='40001';end if;
 if price.daily_minor=p_daily_minor then return price.revision;end if;
 insert into private.commercial_test_flex_prices(package_id,revision,daily_minor,changed_by,reason)
 values(p_package,price.revision+1,p_daily_minor,actor,btrim(p_reason));
 return price.revision+1;
end $$;
revoke all on function public.commercial_test_owner_flex_prices(),public.commercial_test_owner_revise_flex(text,integer,integer,text) from public,anon,authenticated,service_role;
grant execute on function public.commercial_test_owner_flex_prices(),public.commercial_test_owner_revise_flex(text,integer,integer,text) to authenticated;
