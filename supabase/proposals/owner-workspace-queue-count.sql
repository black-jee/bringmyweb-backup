-- Proposal only: owner notification aggregates. Not a deployed migration.
-- Independent requests per queue keep one unavailable service from masking others.
-- Preserve existing owner authorization and list visibility; never return contact data.
begin;
create or replace function private.owner_workspace_queue_count(p_queue text)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare n bigint;
begin
  perform private.require_platform_problem_report_owner();
  case p_queue
    when 'support' then
      perform private.require_site_customer_support_owner();
      select count(*) into n from private.site_customer_support_tickets t
        join auth.users u on u.id=t.owner_user_id
        where t.status in ('new','in_progress');
    when 'reviews' then
      perform private.require_site_review_moderator();
      select count(*) into n from private.site_customer_reviews r
        join public.site_projects p on p.id=r.project_id
        where r.status='pending';
    when 'reports' then
      select count(*) into n from private.platform_problem_reports r
        where r.status in ('new','reviewing');
    when 'template_requests' then
      select count(*) into n from public.consultation_requests r
        where r.request_kind='template-on-demand' and r.status='new';
    else
      raise exception 'Invalid notification queue' using errcode='22023';
  end case;
  return jsonb_build_object('version',1,'queue',p_queue,'outstanding',n);
end;
$$;
revoke all on function private.owner_workspace_queue_count(text) from public,anon,authenticated,service_role;
grant execute on function private.owner_workspace_queue_count(text) to authenticated;
create or replace function public.owner_workspace_queue_count(p_queue text)
returns jsonb language sql stable security invoker set search_path = '' as $$
  select private.owner_workspace_queue_count(p_queue);
$$;
revoke all on function public.owner_workspace_queue_count(text) from public,anon,authenticated,service_role;
grant execute on function public.owner_workspace_queue_count(text) to authenticated;
commit;

-- Before installation: prove counts match full independent queries, including >100
-- synthetic records in an isolated fixture; verify anonymous/non-owner/inactive
-- denial, unsupported queue denial, disabled support failure, grants, no mutations.
-- Frontend must call only enabled queues, validate version/queue/nonnegative safe
-- integer, show unknown on failure and use existing inbox navigation.
-- No financial queue, payment, refund or affiliate authorization changes.
