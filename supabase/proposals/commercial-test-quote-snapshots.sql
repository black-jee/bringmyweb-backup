-- Testing001. A quote is price evidence only. It cannot grant publishing access.
create table private.commercial_test_quotes (
 id uuid primary key default gen_random_uuid(),
 account_id uuid not null references auth.users(id) on delete cascade,
 project_id uuid not null,
 draft_id uuid not null,
 package_id text not null,
 days integer not null,
 revision integer not null,
 due_minor integer not null check (due_minor >= 50000),
 renewal_minor integer not null check (renewal_minor >= due_minor),
 price_reason text not null check (price_reason in ('personal','introductory','standard')),
 offer_id uuid,
 created_at timestamptz not null,
 expires_at timestamptz not null check (expires_at > created_at),
 check ((price_reason = 'personal') = (offer_id is not null)),
 foreign key(package_id,days,revision) references private.commercial_price_revisions(package_id,days,revision)
);
create index commercial_test_recent_quote on private.commercial_test_quotes(account_id,draft_id,days,created_at desc);
alter table private.commercial_test_quotes enable row level security;
revoke all on private.commercial_test_quotes from public,anon,authenticated,service_role;

create function public.commercial_test_prepare_quote(p_draft uuid,p_days integer)
returns jsonb language plpgsql security definer set search_path='' as $$
declare
 actor uuid := auth.uid();
 terms record;
 saved private.commercial_test_quotes%rowtype;
 started timestamptz;
begin
 if actor is null or not coalesce(private.is_active_account_for_write(),false) then raise insufficient_privilege; end if;
 perform pg_advisory_xact_lock(hashtextextended('commercial-test-quote:'||actor::text,0));
 started := clock_timestamp();
 select d.project_id,d.package_id,q.value as price,o.id as offer_id,o.expires_at as offer_expiry into strict terms
 from public.site_drafts d join public.site_projects p on p.id=d.project_id and p.owner_user_id=actor
 cross join lateral (select public.commercial_test_review_my_price(d.id,p_days) as value) q
 left join lateral (
   select f.id,f.expires_at from private.commercial_test_private_offers f
   where (q.value->>'price_reason')='personal' and f.customer_id=actor and f.package_id=d.package_id
     and f.days=p_days and f.revision=(q.value->>'revision')::integer
     and f.final_minor=(q.value->>'due_minor')::integer and f.revoked_at is null and f.expires_at>started
   order by f.created_at desc,f.id limit 1
 ) o on true
 where d.id=p_draft and d.owner_user_id=actor;
 if terms.price->>'price_reason'='personal' and terms.offer_id is null then
   raise exception 'Offer changed. Refresh the price.';
 end if;
 select * into saved from private.commercial_test_quotes
 where account_id=actor and draft_id=p_draft and project_id=terms.project_id and package_id=terms.package_id
   and days=p_days and revision=(terms.price->>'revision')::integer and expires_at>started
   and price_reason=terms.price->>'price_reason' and due_minor=(terms.price->>'due_minor')::int
   and offer_id is not distinct from terms.offer_id
 order by created_at desc limit 1;
 if not found then
   insert into private.commercial_test_quotes(account_id,project_id,draft_id,package_id,days,revision,
     due_minor,renewal_minor,price_reason,offer_id,created_at,expires_at)
   values(actor,terms.project_id,p_draft,terms.package_id,p_days,(terms.price->>'revision')::int,
     (terms.price->>'due_minor')::int,(terms.price->>'renewal_minor')::int,terms.price->>'price_reason',
     terms.offer_id,started,least(started+interval '15 minutes',terms.offer_expiry))
   returning * into saved;
 end if;
 return jsonb_build_object('quote_id',saved.id,'review_only',true,'days',saved.days,'revision',saved.revision,
   'currency','INR','due_minor',saved.due_minor,'renewal_minor',saved.renewal_minor,'price_reason',saved.price_reason,
   'expires_at',saved.expires_at);
end $$;
revoke all on function public.commercial_test_prepare_quote(uuid,integer) from public,anon,authenticated,service_role;
grant execute on function public.commercial_test_prepare_quote(uuid,integer) to authenticated;
