#!/usr/bin/env python3
"""Read-only anonymous hosted API smoke checks. No customer rows or response bodies logged."""
import json
import os
import sys
from urllib.request import Request, build_opener, HTTPRedirectHandler
from urllib.error import HTTPError, URLError
from urllib.parse import urlencode

# These are public browser-facing publishable keys, not secret/service keys.
# Keep all privileged credentials out of this script.
TARGETS = [
  {
    "label": "testing001",
    "url": "https://vctyqqzedytovfsayqae.supabase.co",
    "publishable_key": "sb_publishable_zpeF37y6b6McFayNlTqzrA_6c4z56Pn"
  },
  {
    "label": "production",
    "url": "https://gttcbcmwibafbvkebhhh.supabase.co",
    "publishable_key": "sb_publishable_JniWZz81WAzw9oQNfwFMAw_39U-9o68"
  }
]
class NoRedirect(HTTPRedirectHandler):
    def redirect_request(self, req, fp, code, msg, headers, newurl):
        return None

def probe(opener, target, route, params, schema):
    key = target["publishable_key"]
    if not key.startswith("sb_publishable_"):
        raise ValueError("Only publishable keys are permitted")
    req = Request(target["url"] + "/rest/v1/" + route + "?" + urlencode(params),
                  headers={"apikey":key, "Accept-Profile":schema, "Accept":"application/json"},
                  method="GET")
    try:
        with opener.open(req, timeout=12) as res:
            status, raw = res.status, res.read(65536)
    except HTTPError as exc:
        status, raw = exc.code, exc.read(65536)
    except URLError:
        return 0, None
    try:
        body = json.loads(raw)
    except (UnicodeError, ValueError):
        body = None
    return status, body

def run():
    if os.environ.get("GITHUB_ACTIONS") != "true":
        raise RuntimeError("Run only in the approved CI smoke job")
    opener = build_opener(NoRedirect())
    failures = 0
    for target in TARGETS:
        zero = "00000000-0000-0000-0000-000000000000"
        tests = [
            ("public wrapper returns false for nonexistent project", "rpc/site_project_has_public_entitlement",
             {"p_project_id":zero}, "public", lambda s,b: s==200 and b is False),
            ("private table schema rejected", "site_publishing_orders", {"select":"id","limit":"0"},
             "private", lambda s,b: s==406 and isinstance(b,dict) and b.get("code")=="PGRST106"),
            ("private RPC schema rejected", "rpc/is_active_account", {},
             "private", lambda s,b: s==406 and isinstance(b,dict) and b.get("code")=="PGRST106"),
        ]
        if target["label"] == "production":
            # These deployed RPCs are STABLE and read-only, independently
            # inspected in the hosted catalog. Never invoke a write RPC.
            synthetic_slug = "__bmw_release_boundary_nonexistent_20261207__"
            denied = lambda status, body: status == 401 and isinstance(body, dict) and body.get("code") == "42501"
            empty = lambda status, body: status == 200 and body == []
            tests += [
                ("unknown public site returns no document", "rpc/get_published_site",
                 {"p_slug":synthetic_slug}, "public", empty),
                ("unknown public site has no reviews", "rpc/list_public_site_reviews",
                 {"p_slug":synthetic_slug,"p_limit":"1"}, "public", empty),
                ("closed Live payment history denied", "rpc/get_my_site_live_payment_history",
                 {"p_project_id":zero,"p_limit":"1"}, "public", denied),
                ("closed Live refund reviews denied", "rpc/get_my_site_live_refund_reviews",
                 {"p_order_ids":"{"+zero+"}"}, "public", denied),
                ("closed publishing entitlement denied", "rpc/get_my_site_publishing_entitlement",
                 {"p_project_id":zero}, "public", denied),
                ("private payment evidence schema denied", "site_publishing_payment_evidence",
                 {"select":"id","limit":"0"}, "private", lambda s,b: s==406 and isinstance(b,dict) and b.get("code")=="PGRST106"),
                ("private refund review schema denied", "site_live_payment_refund_reviews",
                 {"select":"id","limit":"0"}, "private", lambda s,b: s==406 and isinstance(b,dict) and b.get("code")=="PGRST106"),
                ("private support ticket schema denied", "site_customer_support_tickets",
                 {"select":"id","limit":"0"}, "private", lambda s,b: s==406 and isinstance(b,dict) and b.get("code")=="PGRST106"),
            ]
        for name,route,params,schema,check in tests:
            status,body = probe(opener,target,route,params,schema)
            ok = check(status,body)
            failures += not ok
            code = body.get("code") if isinstance(body,dict) else None
            safe_code = code if isinstance(code,str) and (code.startswith("PGRST") or code.isdigit()) and len(code)<16 else "-"
            print(f"{target['label']}: {'PASS' if ok else 'FAIL'}: {name}; HTTP {status}; code {safe_code}", flush=True)
    return int(bool(failures))
if __name__ == "__main__":
    sys.exit(run())
