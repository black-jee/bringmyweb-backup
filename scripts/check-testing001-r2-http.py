#!/usr/bin/env python3
"""Read-only negative HTTP smoke checks on Testing001, only from CI.
Synthetic identifiers, publishable key only; no response bodies logged.
"""
import importlib.util
import json
import os
import sys
from pathlib import Path
from urllib.request import Request, build_opener
from urllib.error import HTTPError, URLError

def main():
    if os.environ.get("GITHUB_ACTIONS") != "true":
        raise RuntimeError("Approved CI only")
    spec = importlib.util.spec_from_file_location("public_boundary", Path(__file__).with_name("check-hosted-public-api-boundary.py"))
    module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    target = next(x for x in module.TARGETS if x["label"] == "testing001")
    if target["url"] != "https://vctyqqzedytovfsayqae.supabase.co" or not target["publishable_key"].startswith("sb_publishable_"):
        raise RuntimeError("Unexpected target or credential")
    opener = build_opener(module.NoRedirect())
    z = "00000000-0000-0000-0000-000000000000"
    asset = {"p_project_id": z, "p_asset_id": "ast_r2_boundary123"}
    owner = {"p_owner_user_id": z, "p_session_id": z}
    cases = [
        ("authorize_site_r2_owner_read", {**asset, **owner}),
        ("get_site_r2_public_read_document", asset),
        ("list_site_r2_account_cleanup", {"p_owner_user_id": z}),
        ("reserve_site_r2_session_upload", {**asset, **owner, "p_bytes": 100}),
        ("record_site_r2_put_receipt", asset),
        ("claim_site_r2_uncertain_put_fence", asset),
        ("finalize_site_r2_uncertain_put_fence", {**asset, "p_claim": z}),
    ]
    failures = 0
    for name, args in cases:
        req = Request(target["url"] + "/rest/v1/rpc/" + name, data=json.dumps(args).encode(), headers={"apikey": target["publishable_key"], "Content-Type": "application/json", "Content-Profile": "public"}, method="POST")
        status, raw = 0, b""
        try:
            with opener.open(req, timeout=12) as res:
                status, raw = res.status, res.read(65536)
        except HTTPError as exc:
            status, raw = exc.code, exc.read(65536)
        except URLError:
            pass
        try:
            body = json.loads(raw)
        except (UnicodeError, ValueError):
            body = None
        code = body.get("code") if isinstance(body, dict) else None
        ok = status in (401, 403) and code == "42501"
        failures += not ok
        print(f"{'PASS' if ok else 'FAIL'}: {name}; HTTP {status}; permission_denied={code == '42501'}", flush=True)
    status, body = module.probe(opener, target, "site_r2_asset_reservations", {"select": "project_id", "limit": "0"}, "private")
    ok = status == 406 and isinstance(body, dict) and body.get("code") == "PGRST106"
    failures += not ok
    print(f"{'PASS' if ok else 'FAIL'}: private R2 schema not exposed; HTTP {status}", flush=True)
    return int(bool(failures))

if __name__ == "__main__":
    sys.exit(main())
