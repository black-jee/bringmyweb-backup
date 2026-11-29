import { readdir } from "node:fs/promises";
import { join } from "node:path";

const directory = "supabase/migrations";
const entries = (await readdir(directory))
  .filter((name) => name.endsWith(".sql"))
  .sort((left, right) => left.localeCompare(right));

const versions = entries.map((name) => name.slice(0, 14));
const malformed = entries.filter((name) => !/^\d{14}_[a-z0-9_]+\.sql$/.test(name));
const duplicates = versions.filter((version, index) => versions.indexOf(version) !== index);
const unsorted = entries.some((name, index) => index > 0 && entries[index - 1].localeCompare(name) > 0);

if (entries.length === 0) throw new Error("No SQL migrations were found.");
if (malformed.length) throw new Error(`Malformed migration filenames: ${malformed.join(", ")}`);
if (duplicates.length) throw new Error(`Duplicate migration versions: ${[...new Set(duplicates)].join(", ")}`);
if (unsorted) throw new Error("Migration filenames are not in lexical timestamp order.");

console.log(`Migration inventory: ${entries.length} files, ${new Set(versions).size} unique versions.`);
console.log("The disposable PostgreSQL job will replay this exact inventory with Supabase CLI.");
