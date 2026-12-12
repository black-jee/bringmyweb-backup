-- Approval-gated operational rollback, only after all six proposals are installed.
-- No data deletion, no financial changes. Disable external server transport first.
begin;
update private.support_ai_provider_settings set enabled=false where singleton;
update private.support_ai_mock_settings set enabled=false where singleton;
update private.site_customer_support_settings set intelligence_enabled=false,threads_enabled=false where singleton;
commit;
