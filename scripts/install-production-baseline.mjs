#!/usr/bin/env node
/**
 * Controlled installer for the frozen 20-module Site Studio Production baseline.
 *
 * Local validation:
 *   DATABASE_URL=... node scripts/install-production-baseline.mjs --local-test
 *
 * Production execution is deliberately opt-in and requires all of:
 *   --production
 *   --project-ref gttcbcmwibafbvkebhhh
 *   --confirm-project-ref gttcbcmwibafbvkebhhh
 *   --confirm-production-install
 *   either PRODUCTION_BACKUP_REFERENCE=<provider restore-point/backup reference>
 *   or BOTH --accept-no-backup-risk and PRODUCTION_NO_BACKUP_RISK_ACCEPTED=YES
 *   PRODUCTION_EMPTY_CATALOG_CONFIRMED=YES
 *   PRODUCTION_SQL_PACKAGE_APPROVAL=YES
 *
 * Each module body and its checksum ledger row execute in one PostgreSQL
 * transaction. The source modules' outer BEGIN/COMMIT lines are removed only
 * after their exact single-boundary structure has been checked.
 */
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { execFileSync } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const MANIFEST = path.join(ROOT, "docs/PRODUCTION-BASELINE-MANIFEST-2026-12-02.md");
const TARGET_PROJECT_REF = "gttcbcmwibafbvkebhhh";

function argValue(name) {
  const index = process.argv.indexOf(name);
  return index < 0 ? null : process.argv[index + 1] || null;
}
const localTest = process.argv.includes("--local-test");
const production = process.argv.includes("--production");
const projectRef = argValue("--project-ref");
const confirmedRef = argValue("--confirm-project-ref");
const productionConfirmed = process.argv.includes("--confirm-production-install");
if (localTest === production) {
  throw new Error("Choose exactly one mode: --local-test or --production.");
}
if (process.argv.includes("--help")) {
  console.log("Use --local-test for localhost validation, or the fully gated --production options documented in this file.");
  process.exit(0);
}

const databaseUrl = process.env.DATABASE_URL;
if (!databaseUrl) throw new Error("DATABASE_URL is required.");
const db = new URL(databaseUrl);
if (localTest && !["localhost", "127.0.0.1", "::1"].includes(db.hostname)) {
  throw new Error("--local-test refuses non-local database hosts.");
}
if (production) {
  if (projectRef !== TARGET_PROJECT_REF || confirmedRef !== TARGET_PROJECT_REF || !productionConfirmed) {
    throw new Error("Production target confirmation is missing or does not match the approved Production project ref.");
  }
  if (db.hostname !== `db.${TARGET_PROJECT_REF}.supabase.co`) {
    throw new Error("DATABASE_URL host does not match the dedicated Production project.");
  }
  const backupReference = process.env.PRODUCTION_BACKUP_REFERENCE?.trim();
  const noBackupFlag = process.argv.includes("--accept-no-backup-risk");
  const noBackupEnv = process.env.PRODUCTION_NO_BACKUP_RISK_ACCEPTED === "YES";
  if (backupReference && (noBackupFlag || noBackupEnv)) {
    throw new Error("Choose either a backup reference or the explicit no-backup risk path, not both.");
  }
  if (!backupReference && !(noBackupFlag && noBackupEnv)) {
    throw new Error("Without a backup, both --accept-no-backup-risk and PRODUCTION_NO_BACKUP_RISK_ACCEPTED=YES are required.");
  }
  if (!backupReference) {
    console.warn("WARNING: OWNER-ACCEPTED NO-BACKUP INSTALL. No provider-supported restore point is recorded; recovery may be impossible after a failed or incorrect Production change.");
  }
  if (process.env.PRODUCTION_EMPTY_CATALOG_CONFIRMED !== "YES") {
    throw new Error("Fresh read-only empty-catalog confirmation is required.");
  }
  if (process.env.PRODUCTION_SQL_PACKAGE_APPROVAL !== "YES") {
    throw new Error("Exact SQL package approval is required.");
  }
}
if (process.env.PRODUCTION_BASELINE_TEST_FAIL_AFTER_MODULE && !localTest) {
  throw new Error("Failure injection is permitted only in --local-test mode.");
}

const manifestText = readFileSync(MANIFEST, "utf8");
const entries = [...manifestText.matchAll(/^\|\s*(\d+)\s*\|\s*`([^`]+)`\s*\|\s*`([0-9a-f]{40})`\s*\|\s*(\d+)\s*\|$/gm)]
  .map((m) => ({ order: Number(m[1]), file: m[2], gitBlob: m[3], bytes: Number(m[4]) }));
assert.equal(entries.length, 20, "manifest must contain exactly 20 ordered modules");
entries.forEach((entry, index) => {
  assert.equal(entry.order, index + 1, "manifest module order must be contiguous");
  assert.equal(entry.file, `supabase/production-baseline/${String(index + 1).padStart(3, "0")}_${path.basename(entry.file).split("_").slice(1).join("_")}`);
});

function sha256(buffer) {
  return createHash("sha256").update(buffer).digest("hex");
}
function gitBlobSha1(buffer) {
  return createHash("sha1").update(`blob ${buffer.length}\0`).update(buffer).digest("hex");
}
function sqlLiteral(value) {
  return "'" + String(value).replaceAll("'", "''") + "'";
}
function runPsql(args, options = {}) {
  const output = execFileSync("psql", [databaseUrl, "-X", "-q", "-A", "-t", "-v", "ON_ERROR_STOP=1", ...args], {
    encoding: "utf8",
    stdio: options.inherit ? "inherit" : ["ignore", "pipe", "pipe"],
  });
  return typeof output === "string" ? output.trim() : "";
}

const modules = entries.map((entry) => {
  const absolute = path.join(ROOT, entry.file);
  const source = readFileSync(absolute);
  if (source.length !== entry.bytes || gitBlobSha1(source) !== entry.gitBlob) {
    throw new Error(`Frozen manifest mismatch: ${entry.file}`);
  }
  const text = source.toString("utf8");
  const begins = [...text.matchAll(/^\s*begin\s*;\s*$/gim)].length;
  const commits = [...text.matchAll(/^\s*commit\s*;\s*$/gim)].length;
  if (begins !== 1 || commits !== 1) {
    throw new Error(`Expected exactly one outer BEGIN and COMMIT in ${entry.file}; refusing to wrap uncertain SQL.`);
  }
  const body = text
    .replace(/^\s*begin\s*;\s*$/im, "-- outer BEGIN wrapped by production baseline installer")
    .replace(/^\s*commit\s*;\s*$/im, "-- outer COMMIT wrapped by production baseline installer");
  return { ...entry, absolute, sha256: sha256(source), body };
});

const preflight = runPsql(["-c", `
select
  (select count(*) from pg_class c join pg_namespace n on n.oid=c.relnamespace
    where n.nspname in ('public','private') and c.relkind in ('r','p','v','m','S','f')
      and not (n.nspname='private' and c.relname='production_baseline_installations')) +
  (select count(*) from pg_proc p join pg_namespace n on n.oid=p.pronamespace
    where n.nspname in ('public','private')) +
  (select count(*) from pg_trigger t join pg_class c on c.oid=t.tgrelid
    join pg_namespace n on n.oid=c.relnamespace
    where n.nspname in ('public','private') and not t.tgisinternal) +
  (select count(*) from pg_policies where schemaname in ('public','private')) +
  (select count(*) from auth.users) +
  (select count(*) from storage.buckets) +
  (select count(*) from storage.objects);
`]);
const customTypes = runPsql(["-c", `
select count(*) from pg_type t
join pg_namespace n on n.oid=t.typnamespace
where n.nspname in ('public','private')
  and t.typtype in ('e','r','d')
;
`]);
const privateSchemaExists = runPsql(["-c", "select exists(select 1 from pg_namespace where nspname='private')"]);
const ledgerExists = runPsql(["-c", "select to_regclass('private.production_baseline_installations') is not null"]);
const ledgerCount = ledgerExists === "t"
  ? runPsql(["-c", "select count(*) from private.production_baseline_installations"])
  : "0";
if (customTypes !== "0") {
  throw new Error(`Clean-catalog preflight failed: found ${customTypes} pre-existing custom types/domains in public/private. No changes made.`);
}
if (ledgerExists !== "t" && privateSchemaExists === "t") {
  throw new Error("Clean-catalog preflight failed: private schema exists without the installer ledger. No changes made.");
}
if ((ledgerExists !== "t" || ledgerCount === "0") && preflight !== "0") {
  throw new Error(`Clean-catalog preflight failed: found ${preflight} existing application objects/policies/Auth users/Storage objects. No changes made.`);
}

runPsql(["-c", `
create schema if not exists private;
create table if not exists private.production_baseline_installations (
  module_order integer primary key check (module_order between 1 and 20),
  module_name text not null unique,
  git_blob_sha1 text not null check (git_blob_sha1 ~ '^[0-9a-f]{40}$'),
  sha256 text not null check (sha256 ~ '^[0-9a-f]{64}$'),
  applied_at timestamptz not null default clock_timestamp()
);
revoke all on table private.production_baseline_installations from public, anon, authenticated;
`]);

const rowsRaw = runPsql(["-c", "select module_order || '|' || module_name || '|' || git_blob_sha1 || '|' || sha256 from private.production_baseline_installations order by module_order"]);
const rows = rowsRaw ? rowsRaw.split(/\r?\n/).map((line) => {
  const [order, file, gitBlob, digest] = line.split("|");
  return { order: Number(order), file, gitBlob, sha256: digest };
}) : [];
if (rows.length > 20) throw new Error("Installer ledger contains more than 20 modules; refusing to continue.");
for (let i = 0; i < rows.length; i++) {
  const row = rows[i], expected = modules[i];
  if (!expected || row.order !== i + 1 || row.file !== expected.file ||
      row.gitBlob !== expected.gitBlob || row.sha256 !== expected.sha256) {
    throw new Error(`Installer ledger mismatch at position ${i + 1}; refusing to continue.`);
  }
}

const tempDir = mkdtempSync(path.join(os.tmpdir(), "site-studio-baseline-"));
try {
  for (const module of modules) {
    const existing = rows[module.order - 1];
    if (existing) {
      console.log(`SKIP ${module.order}/20 ${module.file} (verified checksum ledger)`);
      continue;
    }
    const ledgerInsert = `
insert into private.production_baseline_installations
  (module_order, module_name, git_blob_sha1, sha256)
values
  (${module.order}, ${sqlLiteral(module.file)}, ${sqlLiteral(module.gitBlob)}, ${sqlLiteral(module.sha256)});
`;
    const wrapped = path.join(tempDir, `${String(module.order).padStart(3, "0")}.sql`);
    const guardedSql = [
      "begin;",
      "select pg_advisory_xact_lock(7412026, 1203);",
      `select exists(select 1 from private.production_baseline_installations where module_order=${module.order}) as module_already_applied \\gset`,
      "\\if :module_already_applied",
      `  select (module_name=${sqlLiteral(module.file)} and git_blob_sha1=${sqlLiteral(module.gitBlob)} and sha256=${sqlLiteral(module.sha256)}) as module_matches from private.production_baseline_installations where module_order=${module.order} \\gset`,
      "  \\if :module_matches",
      "    commit;",
      "  \\else",
      `    \\echo ERROR: ledger mismatch at ${module.file}`,
      "    \\quit 43",
      "  \\endif",
      "\\else",
      module.body,
      ledgerInsert,
      "  commit;",
      "\\endif",
    ].join("\n");
    writeFileSync(wrapped, guardedSql, { mode: 0o600 });
    console.log(`APPLY ${module.order}/20 ${module.file}`);
    runPsql(["-f", wrapped], { inherit: true });

    const failAfter = Number(process.env.PRODUCTION_BASELINE_TEST_FAIL_AFTER_MODULE || 0);
    if (localTest && failAfter === module.order) {
      throw new Error(`Intentional local-test interruption after committed module ${module.order}.`);
    }
  }
  console.log("PASS: all 20 frozen baseline modules are installed and checksum-ledger verified.");
} finally {
  rmSync(tempDir, { recursive: true, force: true });
}
