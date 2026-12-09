-- Existing requests retain the duration originally offered to each customer.
alter table public.consultation_requests
  add column intro_account_id uuid references auth.users(id) on delete set null,
  add column contact_consent_at timestamptz,
  drop constraint consultation_requests_consultation_duration_minutes_check,
  add constraint consultation_requests_consultation_duration_minutes_check
    check (consultation_duration_minutes in (15, 30)),
  add constraint consultation_intro_consent_required
    check (intro_account_id is null or (request_kind = 'template-on-demand' and contact_consent_at is not null));
create unique index consultation_one_intro_per_account
  on public.consultation_requests (intro_account_id) where intro_account_id is not null;
-- Row-level policies continue to govern which operators can update a request.
grant update (consultation_duration_minutes) on public.consultation_requests to authenticated;
