import { assertEquals, assertStringIncludes, assertStringNotIncludes } from "jsr:@std/assert@1";

const edge = await Deno.readTextFile(new URL("./index.ts", import.meta.url));
const migration = await Deno.readTextFile(new URL("../../migrations/20261203120000_production_owner_bootstrap_aal2.sql", import.meta.url));

Deno.test("Production bootstrap verifies signed AAL2 claims before owner claim", () => {
  assertStringIncludes(edge, 'admin.auth.getClaims(match[1])');
  assertStringIncludes(edge, 'claims.aal !== "aal2"');
  assertStringIncludes(edge, 'admin.auth.getUser(match[1])');
  assertStringIncludes(edge, 'user.email_confirmed_at');
  assertStringIncludes(edge, 'admin.rpc("claim_initial_platform_owner"');
  assertStringNotIncludes(edge, "req.json()");
});

Deno.test("Production owner claim is one-time, atomic and service-role-only", () => {
  assertStringIncludes(migration, "pg_advisory_xact_lock");
  assertStringIncludes(migration, "initial_owner_already_claimed");
  assertStringIncludes(migration, "platform_role = 'member'");
  assertStringIncludes(migration, "platform_role = 'owner'");
  assertStringIncludes(migration, "to service_role");
  assertStringNotIncludes(migration, "raw_user_meta_data");
  assertStringNotIncludes(migration, "grant execute on function public.claim_initial_platform_owner(uuid) to authenticated");
});

Deno.test("Edge endpoint allows only the verified Production domain", () => {
  assertStringIncludes(edge, 'https://bringmyweb-backup.vercel.app');
  assertStringNotIncludes(edge, "onrender.com");
  assertEquals((edge.match(/Deno\.serve\(/g) ?? []).length, 1);
});
