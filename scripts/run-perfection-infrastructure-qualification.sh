#!/usr/bin/env bash
# Qualification only: no application entrypoints, fixture suites or hosted endpoints.
set -euo pipefail
test "$GITHUB_ACTIONS" = true
test "$GITHUB_REF_NAME" = work/perfection-combined-validation-20261212
test "$PG_DATABASE" = bringmyweb_acl_fixture
export BMW_QUAL_SENTINEL=synthetic-not-a-credential
bash scripts/run-combined-browser-offline.sh <<'BMW_QUAL_BROWSER'
set -euo pipefail
test "$(id -u)" -ne 0
grep -Eq '^NoNewPrivs:[[:space:]]+1$' /proc/self/status
test ! -S /run/docker.sock && test ! -S /var/run/docker.sock
test -z "$(printenv BMW_QUAL_SENTINEL || true)"
python3 - <<'PY'
import os, socket, errno
assert not any(k in os.environ for k in ('GITHUB_TOKEN','GH_TOKEN','ACTIONS_RUNTIME_TOKEN','SUPABASE_SERVICE_ROLE_KEY','RAZORPAY_KEY_SECRET','GEMINI_API_KEY','HTTP_PROXY','HTTPS_PROXY','ALL_PROXY','BMW_QUAL_SENTINEL'))
for family, address in [(socket.AF_INET,('192.0.2.1',443)),(socket.AF_INET6,('2001:db8::1',443,0,0))]:
    with socket.socket(family,socket.SOCK_STREAM) as s:
        s.settimeout(2)
        assert s.connect_ex(address) in (errno.ENETUNREACH,errno.EHOSTUNREACH,errno.EAFNOSUPPORT), 'Expected unreachable TEST-NET address'
print('Offline network and environment probes passed')
PY
node --input-type=module <<'JS'
import assert from 'node:assert/strict';
import http from 'node:http';
import {chromium} from 'playwright';
const server=http.createServer((req,res)=>{res.writeHead(200,{'content-type':'text/html'});res.end('<h1>Disposable infrastructure probe</h1>');});
await new Promise((resolve,reject)=>{server.once('error',reject);server.listen(0,'127.0.0.1',resolve);});
let browser;
try {
 browser=await chromium.launch({headless:true});
 const context=await browser.newContext({serviceWorkers:'block'});
 await context.route('**/*',route=>new URL(route.request().url()).origin==='http://127.0.0.1:'+server.address().port?route.continue():route.abort());
 const page=await context.newPage();
 await page.goto('http://127.0.0.1:'+server.address().port);
 assert.equal(await page.locator('h1').innerText(),'Disposable infrastructure probe');
 console.log('Synthetic Chromium loopback probe passed:',browser.version());
} finally {try{await browser?.close();}finally{await new Promise(resolve=>server.close(resolve));}}
JS
python - <<'PY'
from playwright.sync_api import sync_playwright
with sync_playwright() as p:
    browser=p.chromium.launch(headless=True)
    try:
        page=browser.new_page()
        page.set_content('<h1>Python adapter</h1>')
        assert page.locator('h1').inner_text()=='Python adapter'
    finally:
        browser.close()
print('Python Playwright probe passed')
PY
node --version
npm --version
npm ls --depth=0
npx --yes deno@2.9.6 --version
# Re-run the exact graph acquisition helper with network removed; no entrypoints execute.
GITHUB_REF_NAME=work/perfection-combined-validation-20261212 node scripts/cache-combined-deno.mjs
npx --yes deno@2.9.6 check --node-modules-dir=auto --cached-only supabase/functions/affiliate-reconciliation-worker/index.ts
BMW_QUAL_BROWSER
namespaces=$(sudo ip netns list)
if grep -Eq "^bmw-combined-$GITHUB_RUN_ID-$GITHUB_RUN_ATTEMPT-" <<< "$namespaces"; then echo 'Leaked browser namespace'; exit 1; fi
# Failure propagation uses only a deliberately failing synthetic shell command.
if bash scripts/run-combined-browser-offline.sh <<'BMW_QUAL_FAIL'
exit 42
BMW_QUAL_FAIL
then echo 'Browser wrapper accepted failed command'; exit 1; else test "$?" -eq 42; fi
namespaces=$(sudo ip netns list)
if grep -Eq "^bmw-combined-$GITHUB_RUN_ID-$GITHUB_RUN_ATTEMPT-" <<< "$namespaces"; then echo 'Leaked failed browser namespace'; exit 1; fi
bash scripts/run-combined-postgres-offline.sh run <<'BMW_QUAL_PG'
set -euo pipefail
test "$(id -u)" -ne 0
grep -Eq '^NoNewPrivs:[[:space:]]+1$' /proc/self/status
test ! -S /run/docker.sock && test ! -S /var/run/docker.sock
test -z "$(printenv BMW_QUAL_SENTINEL || true)"
test "$PGHOST" = 127.0.0.1 && test "$PGPORT" = 5432
test "$PG_DATABASE" = bringmyweb_acl_fixture
python3 - <<'PY'
import os, socket, errno
assert not any(k in os.environ for k in ('GITHUB_TOKEN','GH_TOKEN','ACTIONS_RUNTIME_TOKEN','SUPABASE_SERVICE_ROLE_KEY','RAZORPAY_KEY_SECRET','GEMINI_API_KEY','HTTP_PROXY','HTTPS_PROXY','ALL_PROXY','BMW_QUAL_SENTINEL'))
for family, address in [(socket.AF_INET,('192.0.2.1',443)),(socket.AF_INET6,('2001:db8::1',443,0,0))]:
    with socket.socket(family,socket.SOCK_STREAM) as s:
        s.settimeout(2)
        assert s.connect_ex(address) in (errno.ENETUNREACH,errno.EHOSTUNREACH,errno.EAFNOSUPPORT)
PY
local_psql(){ docker exec -i "$PG_CONTAINER" psql -X -qAt -U postgres -d "$PG_DATABASE" -v ON_ERROR_STOP=1 "$@"; }
test "$(local_psql -c 'select current_database()')" = bringmyweb_acl_fixture
version=$(local_psql -c 'show server_version_num')
[[ "$version" =~ ^17[0-9]{4}$ ]]
printf 'PostgreSQL version number: %s\n' "$version"
test "$(local_psql <<'SQL'
begin;
create temporary table bmw_qualification_probe (value integer not null);
insert into bmw_qualification_probe values (42);
select value from bmw_qualification_probe;
rollback;
SQL
)" = 42
test "$(local_psql -c "select to_regclass('pg_temp.bmw_qualification_probe') is null")" = t
if local_psql -c 'select 1/0'; then echo 'SQL error not propagated'; exit 1; fi
if docker exec wrong-container psql -X -U postgres -d "$PG_DATABASE" -v ON_ERROR_STOP=1 -c 'select 1'; then exit 1; fi
if docker exec "$PG_CONTAINER" psql -X -U postgres -d foreign_database -v ON_ERROR_STOP=1 -c 'select 1'; then exit 1; fi
if docker exec "$PG_CONTAINER" psql -X -U postgres -d "$PG_DATABASE" -h 192.0.2.1 -v ON_ERROR_STOP=1 -c 'select 1'; then exit 1; fi
if docker exec "$PG_CONTAINER" psql -X -U postgres -d "$PG_DATABASE" -v ON_ERROR_STOP=0 -c 'select 1'; then exit 1; fi
echo 'Disposable PostgreSQL and adapter probes passed'
BMW_QUAL_PG
git diff --exit-code
echo 'INFRASTRUCTURE_QUALIFICATION_ONLY_PASSED'
