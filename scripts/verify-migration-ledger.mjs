import { execFileSync } from "node:child_process";
import { readdir } from "node:fs/promises";

const databaseUrl = process.env.DATABASE_URL;
if (!databaseUrl) throw new Error("DATABASE_URL must target the disposable local Supabase database.");

const migrationFiles = (await readdir("supabase/migrations"))
  .filter((name) => name.endsWith(".sql"))
  .sort((a, b) => a.localeCompare(b));
const expectedVersions = migrationFiles.map((name) => name.slice(0, 14));
const expectedCount = expectedVersions.length;

if (expectedVersions.length !== expectedCount) {
  throw new Error(`Expected the approved ${expectedCount}-migration inventory, found ${expectedVersions.length}.`);
}
if (new Set(expectedVersions).size !== expectedVersions.length) {
  throw new Error("Repository migration versions are not unique.");
}

const output = execFileSync("psql", [
  databaseUrl,
  "-XAt",
  "-v",
  "ON_ERROR_STOP=1",
  "-c",
  "select version from supabase_migrations.schema_migrations order by version",
], { encoding: "utf8" });
const appliedVersions = output.trim() ? output.trim().split(/\r?\n/) : [];

const missing = expectedVersions.filter((version) => !appliedVersions.includes(version));
const unexpected = appliedVersions.filter((version) => !expectedVersions.includes(version));
const duplicateApplied = appliedVersions.filter((version, index) => appliedVersions.indexOf(version) !== index);

if (missing.length || unexpected.length || duplicateApplied.length || appliedVersions.length !== expectedVersions.length) {
  throw new Error(JSON.stringify({
    expectedCount,
    appliedCount: appliedVersions.length,
    missing,
    unexpected,
    duplicateApplied,
  }, null, 2));
}

console.log(`Verified exact migration ledger parity: ${appliedVersions.length}/${expectedCount} unique versions applied.`);
