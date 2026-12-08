# Two-template new-website launch gate

BioStudio and SkillBridge are the only templates available for new customer creation. Retired renderers and existing package registrations remain installed for historical websites and payment fulfillment.

Testing001 uses a public invoker wrapper and a private privileged implementation. Production uses a different public function. Each candidate preserves the exact observed implementation, owner, ACL and search path; only an allowlist guard after input/auth validation is added. Preflight fails if the observed function has changed. No changes to is_active, payment functions, or customer rows. Do not install the wrong environment's candidate. Rollback restores the exact previous function after a drift check.

Acceptance: authenticated new creation succeeds for each active template; other registered IDs, unknown IDs and null IDs are rejected; anonymous creation remains denied; existing retired drafts still load, save and retain their existing entitlement. Verify payment and republishing regression in the appropriate mode before Production. Do not install automatically.
