#!/usr/bin/env python3
"""Verify offline the exact Test function file inventory. Never deploys."""
import hashlib
import json
from pathlib import Path
import re
import posixpath

ROOT = Path(__file__).resolve().parent.parent
BASE = "supabase/functions/"
MANIFEST = ROOT / "supabase/production-packages/live-payment-v1/TESTING001-EDGE-CANDIDATE.json"
EXPECTED = {
    "create-site-test-payment-order", "create-site-test-payment-upgrade-order",
    "delete-account", "manage-user-accounts",
    "reconcile-site-test-payment-order", "reconcile-site-test-payment-upgrade-order",
}
ALLOWED_REMOTE = {
    "jsr:@supabase/functions-js/edge-runtime.d.ts",
    "https://esm.sh/@supabase/supabase-js@2.57.0",
}
# Static imports/export-from used by the pinned current handlers.
IMPORT = re.compile(r'''(?:\bfrom\s*|\bimport\s*)["']([^"']+)["']''')

def verify(spec, root=ROOT):
    if spec["version"] != 1 or spec["lane"] != "testing001" or spec["target_project"] != "vctyqqzedytovfsayqae":
        raise ValueError("wrong deployment target")
    if spec.get("status") != "hosted_source_verified_review_only":
        raise ValueError("unsafe candidate status")
    items = spec["functions"]
    if len(items) != len(EXPECTED) or {x["slug"] for x in items} != EXPECTED:
        raise ValueError("wrong function inventory")
    if sum(len(x["files"]) for x in items) != 29:
        raise ValueError("wrong file inventory")
    atomic = json.loads((root / "supabase/production-packages/live-payment-v1/ATOMIC-CANDIDATE.json").read_text())
    sql = {Path(m["path"]).name for m in atomic["testing001"]}
    if len(sql) != spec["required_atomic_sql_modules"]:
        raise ValueError("SQL candidate inventory drift")
    for item in items:
        slug = item["slug"]
        entry = BASE + slug + "/index.ts"
        if item["entrypoint"] != entry or item["verify_jwt"] is not True:
            raise ValueError("entrypoint/JWT mismatch")
        files = {f["path"]: f["git_blob"] for f in item["files"]}
        if len(files) != len(item["files"]) or entry not in files:
            raise ValueError("invalid source inventory")
        seen = set()
        pending = [entry]
        while pending:
            path = pending.pop()
            if path in seen:
                continue
            if path not in files or not path.startswith((BASE + slug + "/", BASE + "_shared/")):
                raise ValueError("missing or cross-function dependency: " + path)
            data = (root / path).read_bytes()
            digest = hashlib.sha1(f"blob {len(data)}\0".encode() + data).hexdigest()
            if files[path] != digest:
                raise ValueError("source drift: " + path)
            source = data.decode("utf-8")
            if re.search(r"\bimport\s*\(", source):
                raise ValueError("dynamic import requires explicit review")
            for dep in IMPORT.findall(source):
                if dep.startswith("."):
                    pending.append(posixpath.normpath(posixpath.join(posixpath.dirname(path), dep)))
                elif dep not in ALLOWED_REMOTE:
                    raise ValueError("unreviewed remote dependency: " + dep)
            seen.add(path)
        if seen != set(files):
            raise ValueError("unreachable dependency in " + slug)
        if not item["sql_prerequisites"] or not set(item["sql_prerequisites"]) <= sql:
            raise ValueError("missing SQL prerequisite")
        if slug in {"delete-account", "manage-user-accounts"}:
            if BASE + "_shared/r2-deletion-gate.mjs" not in files:
                raise ValueError("missing R2 cleanup boundary")
            if item.get("testing001_r2_migration") != "20261207042854_r2_preview_validated_read_cleanup_session_receipts":
                raise ValueError("missing Testing001 R2 migration prerequisite")
        print(f"PASS: {slug}, JWT required, {len(seen)} pinned local files")
    return len(items)

if __name__ == "__main__":
    spec = json.loads(MANIFEST.read_text())
    assert verify(spec) == 6
    # Negative controls: target drift, missing file, altered pin and JWT disable.
    from copy import deepcopy
    for case in ("target", "dependency", "pin", "jwt", "r2_migration"):
        bad = deepcopy(spec)
        if case == "target":
            bad["target_project"] = "gttcbcmwibafbvkebhhh"
        elif case == "dependency":
            bad["functions"][0]["files"].pop()
        elif case == "pin":
            bad["functions"][0]["files"][0]["git_blob"] = "0" * 40
        elif case == "jwt":
            bad["functions"][0]["verify_jwt"] = False
        else:
            next(x for x in bad["functions"] if x["slug"] == "delete-account").pop("testing001_r2_migration")
        try:
            verify(bad)
        except ValueError:
            print("PASS: rejected " + case)
        else:
            raise AssertionError("unsafe manifest accepted: " + case)
