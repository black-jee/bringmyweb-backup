import { execFileSync } from "node:child_process";
import { readdir } from "node:fs/promises";

const databaseUrl = process.env.DATABASE_URL;
if (!databaseUrl) throw new Error("DATABASE_URL must target the disposable local Supabase database.");

const migrationFiles = (await readdir("supabase/migrations"))
  .filter((name) => name.endsWith(".sql"))
  .sort((a, b) => a.localeCompare(b));
const expected = migrationFiles.map((filename) => ({
  version: filename.slice(0, 14),
  name: filename.slice(15, -4),
  filename,
}));

if (expected.some(({ version, name }) => !/^\d{14}$/.test(version) || !name)) {
  throw new Error("A migration filename does not follow the YYYYMMDDHHMMSS_name.sql convention.");
}
if (new Set(expected.map(({ version }) => version)).size !== expected.length) {
  throw new Error("Repository migration versions are not unique.");
}

const output = execFileSync("psql", [
  databaseUrl,
  "-XAt",
  "-v",
  "ON_ERROR_STOP=1",
  "-c",
  "select version || E'\t' || coalesce(name, '') from supabase_migrations.schema_migrations order by version",
], { encoding: "utf8" });
const applied = output.trim()
  ? output.trim().split(/\r?\n/).map((line) => {
    const separator = line.indexOf("\t");
    if (separator < 0) throw new Error("Migration ledger query did not return version/name pairs.");
    return { version: line.slice(0, separator), name: line.slice(separator + 1) };
  })
  : [];

const key = ({ version, name }) => JSON.stringify([version, name]);
const expectedKeys = new Set(expected.map(key));
const appliedKeys = new Set(applied.map(key));
const missing = expected.filter((entry) => !appliedKeys.has(key(entry)));
const unexpected = applied.filter((entry) => !expectedKeys.has(key(entry)));
const duplicateAppliedVersions = applied
  .filter((entry, index) => applied.findIndex((candidate) => candidate.version === entry.version) !== index)
  .map((entry) => entry.version);
const duplicateAppliedPairs = applied
  .filter((entry, index) => applied.findIndex((candidate) => key(candidate) === key(entry)) !== index)
  .map(key);

if (
  missing.length ||
  unexpected.length ||
  duplicateAppliedVersions.length ||
  duplicateAppliedPairs.length ||
  applied.length !== expected.length
) {
  throw new Error(JSON.stringify({
    expectedCount: expected.length,
    appliedCount: applied.length,
    missing,
    unexpected,
    duplicateAppliedVersions,
    duplicateAppliedPairs,
  }, null, 2));
}

console.log(
  `Verified exact migration version/name ledger parity: ${applied.length}/${expected.length} unique versions.`,
);
