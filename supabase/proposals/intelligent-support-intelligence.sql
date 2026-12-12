-- Phase 06 proposal only. Requires Phase 03 proposal. Not installed.
begin;
alter table private.site_customer_support_settings add column intelligence_enabled boolean not null default false;
create table private.support_intelligence_questions(
 actor_id uuid not null references auth.users(id) on delete cascade,
 event_id uuid not null, topic text not null check(topic in ('start','edit','publish','payment','refund','bio','skill','human','price','renew','trial','cancel','preview','save','image','status','unknown')),
 knowledge_version text not null check(knowledge_version='2026-12-12.1'),
 created_at timestamptz not null default clock_timestamp(),
 solved boolean, feedback_at timestamptz,
 primary key(actor_id,event_id),check((solved is null)=(feedback_at is null))
);
create index support_intelligence_questions_date on private.support_intelligence_questions(created_at,topic);
create index support_intelligence_questions_actor_date on private.support_intelligence_questions(actor_id,created_at);
create table private.support_intelligence_confirmations(
 ticket_id uuid not null references private.site_customer_support_tickets(id) on delete cascade,
 resolution_at timestamptz not null, confirmed_at timestamptz not null default clock_timestamp(),
 primary key(ticket_id,resolution_at)
);
create table private.support_intelligence_seed_reviews(
 article_id text not null, revision integer not null check(revision=1),
 knowledge_version text not null check(knowledge_version='2026-12-12.1'),
 catalogue_blob text not null check(catalogue_blob='a9b557b47c7d51664f5a1e5def28f0be88168e20'),
 reviewer uuid references auth.users(id) on delete set null,
 reviewed_at timestamptz, decision text check(decision in ('approved','changes_requested')),
 primary key(article_id,revision),check((reviewed_at is null)=(decision is null))
);
insert into private.support_intelligence_seed_reviews(article_id,revision,knowledge_version,catalogue_blob) values
 ('start',1,'2026-12-12.1','a9b557b47c7d51664f5a1e5def28f0be88168e20'),
 ('edit',1,'2026-12-12.1','a9b557b47c7d51664f5a1e5def28f0be88168e20'),
 ('publish',1,'2026-12-12.1','a9b557b47c7d51664f5a1e5def28f0be88168e20'),
 ('payment',1,'2026-12-12.1','a9b557b47c7d51664f5a1e5def28f0be88168e20'),
 ('refund',1,'2026-12-12.1','a9b557b47c7d51664f5a1e5def28f0be88168e20'),
 ('bio',1,'2026-12-12.1','a9b557b47c7d51664f5a1e5def28f0be88168e20'),
 ('skill',1,'2026-12-12.1','a9b557b47c7d51664f5a1e5def28f0be88168e20'),
 ('human',1,'2026-12-12.1','a9b557b47c7d51664f5a1e5def28f0be88168e20'),
 ('price',1,'2026-12-12.1','a9b557b47c7d51664f5a1e5def28f0be88168e20'),
 ('renew',1,'2026-12-12.1','a9b557b47c7d51664f5a1e5def28f0be88168e20'),
 ('trial',1,'2026-12-12.1','a9b557b47c7d51664f5a1e5def28f0be88168e20'),
 ('cancel',1,'2026-12-12.1','a9b557b47c7d51664f5a1e5def28f0be88168e20'),
 ('preview',1,'2026-12-12.1','a9b557b47c7d51664f5a1e5def28f0be88168e20'),
 ('save',1,'2026-12-12.1','a9b557b47c7d51664f5a1e5def28f0be88168e20'),
 ('image',1,'2026-12-12.1','a9b557b47c7d51664f5a1e5def28f0be88168e20'),
 ('status',1,'2026-12-12.1','a9b557b47c7d51664f5a1e5def28f0be88168e20');
alter table private.support_intelligence_questions enable row level security;
alter table private.support_intelligence_confirmations enable row level security;
alter table private.support_intelligence_seed_reviews enable row level security;
revoke all on private.support_intelligence_questions,private.support_intelligence_confirmations,private.support_intelligence_seed_reviews from public,anon,authenticated,service_role;

create function private.require_support_intelligence() returns void language plpgsql stable security definer set search_path='' as $$
begin
 perform private.require_support_threads();
 if not exists(select 1 from private.site_customer_support_settings where singleton and intelligence_enabled) then raise exception 'support_intelligence_disabled' using errcode='55000';end if;
end $$;
revoke all on function private.require_support_intelligence() from public,anon,authenticated,service_role;

create function private.record_support_question(p_event uuid,p_topic text,p_version text) returns boolean language plpgsql security definer set search_path='' as $$
declare actor uuid:=auth.uid(); old_topic text; old_version text;
begin
 perform private.require_support_intelligence();
 if actor is null then raise exception 'support_intelligence_denied' using errcode='42501';end if;
 perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(actor::text,0));
 if not coalesce(private.is_active_account_for_write(),false) then raise exception 'support_intelligence_denied' using errcode='42501';end if;
 if p_event is null or p_topic is null or p_topic not in ('start','edit','publish','payment','refund','bio','skill','human','price','renew','trial','cancel','preview','save','image','status','unknown') or p_version is distinct from '2026-12-12.1' then raise exception 'support_intelligence_invalid' using errcode='22023';end if;
 select topic,knowledge_version into old_topic,old_version from private.support_intelligence_questions where actor_id=actor and event_id=p_event;
 if found then
  if old_topic<>p_topic or old_version<>p_version then raise exception 'support_intelligence_conflict' using errcode='22023';end if;
  return true;
 end if;
 if (select count(*) from private.support_intelligence_questions where actor_id=actor and created_at>=clock_timestamp()-interval '24 hours')>=50 then return false;end if;
 insert into private.support_intelligence_questions(actor_id,event_id,topic,knowledge_version) values(actor,p_event,p_topic,p_version);
 return true;
end $$;
create function private.record_support_question_feedback(p_event uuid,p_solved boolean) returns boolean language plpgsql security definer set search_path='' as $$
declare actor uuid:=auth.uid(); prior boolean;
begin
 perform private.require_support_intelligence();
 if actor is null then raise exception 'support_intelligence_denied' using errcode='42501';end if;
 perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(actor::text,0));
 if not coalesce(private.is_active_account_for_write(),false) then raise exception 'support_intelligence_denied' using errcode='42501';end if;
 if p_solved is null then raise exception 'support_intelligence_invalid' using errcode='22023';end if;
 select solved into prior from private.support_intelligence_questions where actor_id=actor and event_id=p_event and topic<>'unknown' and created_at>=clock_timestamp()-interval '30 days' for update;
 if not found then raise exception 'support_intelligence_unavailable' using errcode='42501';end if;
 if prior is not null then return prior=p_solved;end if;
 update private.support_intelligence_questions set solved=p_solved,feedback_at=clock_timestamp() where actor_id=actor and event_id=p_event;
 return true;
end $$;

create function private.support_resolution_state(p_ticket uuid) returns jsonb language plpgsql security definer set search_path='' as $$
declare t private.site_customer_support_tickets%rowtype;
begin
 perform private.require_support_intelligence();
 t:=private.support_thread_access(p_ticket,false);
 return jsonb_build_object('ticket_id',t.id,'resolution_at',t.resolved_at,'confirmed',exists(select 1 from private.support_intelligence_confirmations c where c.ticket_id=t.id and c.resolution_at=t.resolved_at));
end $$;
create function private.confirm_support_resolution(p_ticket uuid,p_resolution timestamptz) returns boolean language plpgsql security definer set search_path='' as $$
declare t private.site_customer_support_tickets%rowtype;
begin
 perform private.require_support_intelligence();
 if auth.uid() is null then raise exception 'support_intelligence_denied' using errcode='42501';end if;
 perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(auth.uid()::text,0));
 if not coalesce(private.is_active_account_for_write(),false) then raise exception 'support_intelligence_denied' using errcode='42501';end if;
 t:=private.support_thread_access(p_ticket,false);
 select * into t from private.site_customer_support_tickets s where s.id=p_ticket and s.owner_user_id=auth.uid() and (to_jsonb(s)->>'test_refund_payment_id') is null for update;
 if not found or p_resolution is null or t.status not in ('resolved','closed') or t.resolved_at is distinct from p_resolution then raise exception 'support_resolution_changed' using errcode='55000';end if;
 insert into private.support_intelligence_confirmations(ticket_id,resolution_at) values(t.id,p_resolution) on conflict do nothing;
 return true;
end $$;

create function private.owner_support_intelligence() returns jsonb language plpgsql security definer set search_path='' as $$
declare result jsonb; since timestamptz:=statement_timestamp()-interval '30 days';
begin
 perform private.require_support_intelligence();perform private.require_site_customer_support_owner();
 with tickets as (select id,owner_user_id,subject,status,created_at,resolved_at from private.site_customer_support_tickets t where (to_jsonb(t)->>'test_refund_payment_id') is null),
 questions as (select actor_id,topic,solved from private.support_intelligence_questions where created_at>=since),
 topics as (select topic,count(*)::int as questions,count(distinct actor_id)::int as customers,count(*) filter(where solved is true)::int as solved,count(*) filter(where solved is not null)::int as feedback from questions group by topic),
 queue as (select id as ticket_id,subject,status,created_at from tickets where status in ('new','in_progress') order by created_at,id limit 10),
 reviews as (select article_id,revision,knowledge_version,catalogue_blob,decision,reviewed_at from private.support_intelligence_seed_reviews)
 select jsonb_build_object('version',1,'as_of',statement_timestamp(),'since',since,
 'open_requests',(select count(*) from tickets where status in ('new','in_progress')),
 'open_customers',(select count(distinct owner_user_id) from tickets where status in ('new','in_progress')),
 'question_customers',(select count(distinct actor_id) from questions),
 'question_count',(select count(*) from questions),
 'guide_confirmed',(select count(*) from questions where solved is true),
 'guide_feedback',(select count(*) from questions where solved is not null),
 'ticket_confirmed',(select count(*) from tickets t join private.support_intelligence_confirmations c on c.ticket_id=t.id and c.resolution_at=t.resolved_at where t.status in ('resolved','closed') and c.confirmed_at>=since),
 'topics',(select coalesce(jsonb_agg(to_jsonb(topics) order by customers desc,topic),'[]'::jsonb) from topics),
 'priority',(select coalesce(jsonb_agg(to_jsonb(queue) order by created_at,ticket_id),'[]'::jsonb) from queue),
 'reviews',(select coalesce(jsonb_agg(to_jsonb(reviews) order by article_id),'[]'::jsonb) from reviews)) into result;
 return result;
end $$;
create function private.review_support_seed(p_article text,p_revision integer,p_version text,p_blob text,p_decision text) returns boolean language plpgsql security definer set search_path='' as $$
declare prior text;
begin
 perform private.require_support_intelligence();perform private.require_site_customer_support_owner();
 perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(auth.uid()::text,0));
 if not coalesce(private.is_active_account_for_write(),false) then raise exception 'support_intelligence_denied' using errcode='42501';end if;
 if p_decision is null or p_decision not in ('approved','changes_requested') then raise exception 'support_intelligence_invalid' using errcode='22023';end if;
 select decision into prior from private.support_intelligence_seed_reviews where article_id=p_article and revision=p_revision and knowledge_version=p_version and catalogue_blob=p_blob for update;
 if not found then raise exception 'support_knowledge_revision_changed' using errcode='55000';end if;
 if prior is not null then return prior=p_decision;end if;
 update private.support_intelligence_seed_reviews set decision=p_decision,reviewer=auth.uid(),reviewed_at=clock_timestamp() where article_id=p_article and revision=p_revision;
 return true;
end $$;
-- Explicit wrappers, no table grants; each privileged function checks identity/gates.
revoke all on function private.record_support_question(uuid,text,text) from public,anon,authenticated,service_role;
grant execute on function private.record_support_question(uuid,text,text) to authenticated;
create function public.record_support_question(p_event uuid,p_topic text,p_version text) returns boolean language sql security invoker set search_path='' as $$select private.record_support_question(p_event,p_topic,p_version)$$;
revoke all on function public.record_support_question(uuid,text,text) from public,anon,authenticated,service_role;
grant execute on function public.record_support_question(uuid,text,text) to authenticated;
revoke all on function private.record_support_question_feedback(uuid,boolean) from public,anon,authenticated,service_role;
grant execute on function private.record_support_question_feedback(uuid,boolean) to authenticated;
create function public.record_support_question_feedback(p_event uuid,p_solved boolean) returns boolean language sql security invoker set search_path='' as $$select private.record_support_question_feedback(p_event,p_solved)$$;
revoke all on function public.record_support_question_feedback(uuid,boolean) from public,anon,authenticated,service_role;
grant execute on function public.record_support_question_feedback(uuid,boolean) to authenticated;
revoke all on function private.support_resolution_state(uuid) from public,anon,authenticated,service_role;
grant execute on function private.support_resolution_state(uuid) to authenticated;
create function public.support_resolution_state(p_ticket uuid) returns jsonb language sql security invoker set search_path='' as $$select private.support_resolution_state(p_ticket)$$;
revoke all on function public.support_resolution_state(uuid) from public,anon,authenticated,service_role;
grant execute on function public.support_resolution_state(uuid) to authenticated;
revoke all on function private.confirm_support_resolution(uuid,timestamptz) from public,anon,authenticated,service_role;
grant execute on function private.confirm_support_resolution(uuid,timestamptz) to authenticated;
create function public.confirm_support_resolution(p_ticket uuid,p_resolution timestamptz) returns boolean language sql security invoker set search_path='' as $$select private.confirm_support_resolution(p_ticket,p_resolution)$$;
revoke all on function public.confirm_support_resolution(uuid,timestamptz) from public,anon,authenticated,service_role;
grant execute on function public.confirm_support_resolution(uuid,timestamptz) to authenticated;
revoke all on function private.owner_support_intelligence() from public,anon,authenticated,service_role;
grant execute on function private.owner_support_intelligence() to authenticated;
create function public.owner_support_intelligence() returns jsonb language sql security invoker set search_path='' as $$select private.owner_support_intelligence()$$;
revoke all on function public.owner_support_intelligence() from public,anon,authenticated,service_role;
grant execute on function public.owner_support_intelligence() to authenticated;
revoke all on function private.review_support_seed(text,integer,text,text,text) from public,anon,authenticated,service_role;
grant execute on function private.review_support_seed(text,integer,text,text,text) to authenticated;
create function public.review_support_seed(p_article text,p_revision integer,p_version text,p_blob text,p_decision text) returns boolean language sql security invoker set search_path='' as $$select private.review_support_seed(p_article,p_revision,p_version,p_blob,p_decision)$$;
revoke all on function public.review_support_seed(text,integer,text,text,text) from public,anon,authenticated,service_role;
grant execute on function public.review_support_seed(text,integer,text,text,text) to authenticated;
commit;
