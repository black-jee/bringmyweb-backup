begin;

create table public.platform_finance_entries (
  id uuid primary key default gen_random_uuid(),
  entry_type text not null,
  category text not null,
  amount_paise bigint not null,
  note text not null default '',
  organizer_id uuid references public.organizers(id) on delete set null,
  recorded_by uuid not null references auth.users(id) on delete restrict,
  created_at timestamptz not null default now(),
  constraint platform_finance_entries_amount_paise_check
    check (amount_paise > 0),
  constraint platform_finance_entries_category_check
    check (category in (
      'subscription',
      'founding-pilot',
      'other-income',
      'infrastructure',
      'payment-fee',
      'refund',
      'development',
      'other-expense'
    )),
  constraint platform_finance_entries_entry_type_check
    check (entry_type in ('income', 'expense')),
  constraint platform_finance_entries_note_check
    check (char_length(note) <= 500)
);

create index platform_finance_entries_created_at_idx
  on public.platform_finance_entries (created_at desc);
create index platform_finance_entries_type_created_at_idx
  on public.platform_finance_entries (entry_type, created_at desc);

alter table public.platform_finance_entries enable row level security;
revoke all on table public.platform_finance_entries from anon;
grant select, insert, update, delete on table public.platform_finance_entries to authenticated;

create policy platform_finance_entries_owner_select
on public.platform_finance_entries
for select to authenticated
using ((select private.is_platform_owner()));

create policy platform_finance_entries_owner_insert
on public.platform_finance_entries
for insert to authenticated
with check (
  (select private.is_platform_owner())
  and recorded_by = (select auth.uid())
);

create policy platform_finance_entries_owner_update
on public.platform_finance_entries
for update to authenticated
using ((select private.is_platform_owner()))
with check (
  (select private.is_platform_owner())
  and recorded_by = (select auth.uid())
);

create policy platform_finance_entries_owner_delete
on public.platform_finance_entries
for delete to authenticated
using ((select private.is_platform_owner()));

commit;
