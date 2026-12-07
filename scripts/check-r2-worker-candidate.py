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
    if set(spec["activation_blockers"]) != {"provider_concurrency_receipt","permanent_fence_retention_review","least_privilege_credentials","authenticated_browser_acceptance","stored_orphan_sql_concurrency","durable_retry_schema","orphan_authenticated_acceptance"}:
        raise ValueError("activation prerequisite drift")
    migration_ids = ["20261206185204","20261207042854","20261207051523","20261207072312","20261207080656","20261207081847","20261207125513"]
    if spec.get("required_hosted_migrations") != migration_ids:
        raise ValueError("hosted migration inventory drift")
    preflight = (root / "supabase/verification/testing001-r2-activation-preflight.sql").read_text()
    match = re.search(r"expected_migration\(version\) as \(values(.*?)\), expected_trigger", preflight, re.S)
    if not match or re.findall(r"'(\d{14})'", match.group(1)) != migration_ids:
        raise ValueError("hosted SQL preflight migration inventory drift")
    sql_pins = {"supabase/proposals/r2-active-account-recovery-retry.sql":"99209be3fbf631951fe300f5237c326e412c426c","supabase/proposals/r2-stored-orphan-protection.sql":"f1830e883102e270068c9e88cce71ee36bd45e9a","supabase/proposals/r2-preview-shared-budget.sql":"392b39a6c3af01212fd46bef4ce7d6b05e3c438b"}
    if spec.get("required_sql_proposals") != sql_pins or any(digest((root / p).read_bytes()) != h for p,h in sql_pins.items()):
        raise ValueError("SQL prerequisite pin drift")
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
    if config.get("vars") != {"R2_STORED_ORPHAN_RECOVERY_ENABLED":"false","R2_ACTIVE_RECOVERY_SCHEDULE_ENABLED":"false","R2_ACTIVE_RECOVERY_ENABLED":"false","R2_UPLOAD_ENABLED":"false","R2_CLEANUP_ENABLED":"false","R2_UNCERTAIN_FENCE_ENABLED":"false","R2_OWNER_READ_ENABLED":"false","R2_PUBLIC_READ_ENABLED":"false","R2_ALLOWED_ORIGINS":""}:
        raise ValueError("unsafe flags")
    pins = {f["path"]: f["git_blob"] for f in spec["files"]}
    if len(pins) != len(spec["files"]) or len(pins) != 20:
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
    assert verify(spec) == 20
    print("PASS: 20 pinned Worker modules and closed config")
    mutations = [
        ("wrong project", lambda s: s.update(target_project="production")),
        ("activation", lambda s: s.update(status="enabled")),
        ("missing dependency", lambda s: s["files"].pop()),
        ("changed source pin", lambda s: s["files"][0].update(git_blob="0"*40)),
        ("changed config pin", lambda s: s["config"].update(git_blob="0"*40)),
        ("missing hosted migration", lambda s: s["required_hosted_migrations"].pop()),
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
