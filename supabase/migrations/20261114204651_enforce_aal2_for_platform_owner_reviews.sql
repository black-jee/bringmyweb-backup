-- Enforce a genuine Supabase Auth AAL2 session for platform-owner review actions.
-- This helper is consumed by review_event_publication and review_organizer_application.
-- Keep organizer payment review separate: it is an organizer-owned workflow, not a platform-owner action.
CREATE OR REPLACE FUNCTION private.is_platform_owner_aal2()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path TO ''
AS $function$
  SELECT
    (SELECT private.is_platform_owner())
    AND coalesce((SELECT auth.jwt() ->> 'aal'), '') = 'aal2';
$function$;

COMMENT ON FUNCTION private.is_platform_owner_aal2() IS
  'True only for the signed-in platform owner when the current Supabase JWT has aal=aal2.';
