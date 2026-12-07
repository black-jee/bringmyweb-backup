#!/usr/bin/env python3
"""Offline exact-source check for the CLOSED Preview Worker candidate. Never deploy."""
import copy
import hashlib
import json
import posixpath
import re
from pathlib import Path
import tomllib

ROOT = Path(__file__).resolve().parent.parent
BASE = "supabase/proposals/r2-assets/"
SHARED = {"supabase/functions/_shared/site-asset-content.ts", "supabase/functions/_shared/site-public-assets.ts"}
MANIFEST = ROOT / "supabase/proposals/R2-CLOSED-WORKER-CANDIDATE.json"
IMPORT = re.compile(r"""(?:\bfrom\s*|\bimport\s*)["']([^"']+)["']""")

def digest(data):
    return hashlib.sha1(f"blob {len(data)}\0".encode() + data).hexdigest()

def verify(spec, root=ROOT):
    if (spec["version"], spec["status"], spec["worker"], spec["bucket"], spec["target_project"], spec["entrypoint"], spec["required_hosted_migration"]) != (1, "closed_review_only", "bringmyweb-assets-preview", "bringmyweb-assets-preview", "vctyqqzedytovfsayqae", BASE+"worker.ts", "20261207042854"):
        raise ValueError("target or release status drift")
    if set(spec["required_secret_names"]) != {"SUPABASE_PUBLIC_KEY","SUPABASE_SERVICE_KEY","R2_CLEANUP_TOKEN"} or len(spec["required_secret_names"]) != 3:
        raise ValueError("secret name inventory drift")
    if set(spec["activation_blockers"]) != {"provider_concurrency_receipt","permanent_fence_retention_review","least_privilege_credentials","authenticated_browser_acceptance"}:
        raise ValueError("activation prerequisite drift")
    cfg = spec["config"]
    if cfg["path"] != "wrangler.r2-preview.toml":
        raise ValueError("config path drift")
    raw = (root / cfg["path"]).read_bytes()
    if digest(raw) != cfg["git_blob"]:
        raise ValueError("config source drift")
    config = tomllib.loads(raw.decode())
    if config.get("workers_dev") is not False or config.get("preview_urls") is not False or config.get("r2_buckets") != [{"binding":"ASSETS","bucket_name":"bringmyweb-assets-preview"}]:
        raise ValueError("unsafe routing or binding")
    if set(config) != {"name","main","compatibility_date","workers_dev","preview_urls","r2_buckets","vars"} or config.get("name") != spec["worker"] or config.get("main") != spec["entrypoint"]:
        raise ValueError("unexpected routing/config")
    if config.get("vars") != {"R2_ACTIVE_RECOVERY_SCHEDULE_ENABLED":"false","R2_ACTIVE_RECOVERY_ENABLED":"false","R2_UPLOAD_ENABLED":"false","R2_CLEANUP_ENABLED":"false","R2_UNCERTAIN_FENCE_ENABLED":"false","R2_OWNER_READ_ENABLED":"false","R2_PUBLIC_READ_ENABLED":"false","R2_ALLOWED_ORIGINS":""}:
        raise ValueError("unsafe flags")
    pins = {f["path"]: f["git_blob"] for f in spec["files"]}
    if len(pins) != len(spec["files"]) or len(pins) != 19:
        raise ValueError("wrong dependency inventory")
    pending = [spec["entrypoint"]]
    seen = set()
    while pending:
        path = pending.pop()
        if path in seen:
            continue
        if path not in pins or not (path in SHARED or (path.startswith(BASE) and "/.." not in path and ".test." not in path and "r2-provider-" not in path)):
            raise ValueError("unreviewed dependency: "+path)
        raw = (root / path).read_bytes()
        if digest(raw) != pins[path]:
            raise ValueError("source drift: "+path)
        source = raw.decode()
        if re.search(r"\bimport\s*\(", source):
            raise ValueError("dynamic dependency")
        for dep in IMPORT.findall(source):
            if not dep.startswith("."):
                raise ValueError("external dependency: "+dep)
            pending.append(posixpath.normpath(posixpath.join(posixpath.dirname(path),dep)))
        seen.add(path)
    if seen != set(pins):
        raise ValueError("unreachable dependency")
    return len(seen)

if __name__ == "__main__":
    spec = json.loads(MANIFEST.read_text())
    assert verify(spec) == 19
    print("PASS: 19 pinned Worker modules and closed config")
    mutations = [
        ("wrong project", lambda s: s.update(target_project="production")),
        ("activation", lambda s: s.update(status="enabled")),
        ("missing dependency", lambda s: s["files"].pop()),
        ("changed source pin", lambda s: s["files"][0].update(git_blob="0"*40)),
        ("changed config pin", lambda s: s["config"].update(git_blob="0"*40)),
        ("missing prerequisite", lambda s: s["activation_blockers"].pop()),
    ]
    for name, mutate in mutations:
        candidate = copy.deepcopy(spec)
        mutate(candidate)
        try:
            verify(candidate)
        except ValueError:
            print("PASS: rejected "+name)
        else:
            raise AssertionError("unsafe candidate accepted: "+name)
