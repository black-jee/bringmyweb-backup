-- Cover the three existing foreign keys flagged by the Production advisor.
-- These tables are currently small; ordinary transactional index creation is appropriate.
begin;

create index if not exists platform_finance_entries_organizer_id_idx
  on public.platform_finance_entries (organizer_id);

create index if not exists platform_finance_entries_recorded_by_idx
  on public.platform_finance_entries (recorded_by);

create index if not exists platform_storage_settings_updated_by_idx
  on public.platform_storage_settings (updated_by);

commit;
