#!/usr/bin/env python3
"""Non-destructive hosted Testing001 Edge gateway checks. No real user tokens or deletion payloads."""
import importlib.util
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
        raise RuntimeError("Unexpected project or credential")
    opener = build_opener(module.NoRedirect())
    failures = 0
    for slug in ("delete-account", "manage-user-accounts", "reconcile-site-test-payment-order", "reconcile-site-test-payment-upgrade-order"):
        for mode in ("missing", "invalid"):
            headers = {"apikey": target["publishable_key"], "Content-Type": "application/json"}
            if mode == "invalid":
                headers["Authorization"] = "Bearer invalid.synthetic.token"
            # Empty JSON deliberately contains no action, email, target or confirmation.
            request = Request(target["url"] + "/functions/v1/" + slug, method="POST", headers=headers, data=b"{}")
            status = 0
            try:
                with opener.open(request, timeout=12) as response:
                    status = response.status
            except HTTPError as error:
                status = error.code
            except URLError:
                pass
            ok = status == 401
            failures += not ok
            print(f"{'PASS' if ok else 'FAIL'}: {slug}, {mode} bearer, HTTP {status}", flush=True)
    return int(bool(failures))

if __name__ == "__main__":
    sys.exit(main())
