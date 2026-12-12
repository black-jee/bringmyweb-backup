// Dependency-only phase. No application tests or entrypoints executed here.
import assert from "node:assert/strict";
import {readFileSync,existsSync} from "node:fs";
import {execFileSync} from "node:child_process";
assert.equal(process.env.GITHUB_ACTIONS,"true");
assert.equal(process.env.GITHUB_REF_NAME,"work/perfection-combined-validation-20261212");
const pkg=JSON.parse(readFileSync("package.json","utf8")).scripts;
const visited=new Set(),commands=[];
function visit(name){if(visited.has(name))return;visited.add(name);assert.ok(pkg[name],"Missing script "+name);for(const command of pkg[name].split(" && ")){const sub=command.match(/^npm run ([a-z0-9:-]+)$/);if(sub)visit(sub[1]);else if(command.includes("deno@"))commands.push(command);}}
visit("prebuild");
const workflow=readFileSync(".github/workflows/perfection-combined-validation.yml","utf8");
const extra=workflow.slice(workflow.indexOf("- name: Additional support and financial fixtures"),workflow.indexOf("- name: Install pinned Chromium"));
assert.ok(extra.length>0);
commands.push(...extra.split("\n").map(s=>s.trim()).filter(s=>s.startsWith("npx --yes deno@")));
const entries=new Set();
for(const command of commands){assert.match(command,/^npx --yes deno@2\.9\.6 (test|check) /);for(const word of command.split(/\s+/).slice(4)){if(word.startsWith("--"))continue;assert.match(word,/^(tests|supabase)\/[A-Za-z0-9_./-]+\.ts$/);assert.ok(existsSync(word),"Missing entry "+word);entries.add(word);}}
assert.ok(entries.size>30,"Missing dependency entrypoints");
execFileSync("npx",["--yes","deno@2.9.6","--version"],{stdio:"inherit"});
execFileSync("npx",["--yes","deno@2.9.6","install","--entrypoint","--node-modules-dir=auto",...entries],{stdio:"inherit"});
execFileSync("git",["diff","--exit-code","--","package.json","package-lock.json","deno.json"],{stdio:"inherit"});
console.log("Dependency graph warmed for",entries.size,"entrypoints; no tests executed");
