#!/usr/bin/env python3
"""Check the closed R2 release configuration without contacting Cloudflare."""
import copy
from pathlib import Path
import tomllib

ROOT = Path(__file__).resolve().parent.parent
EXPECTED = {
    "name": "bringmyweb-assets-preview",
    "main": "supabase/proposals/r2-assets/worker.ts",
    "compatibility_date": "2026-12-06",
    "workers_dev": False,
    "preview_urls": False,
    "r2_buckets": [{"binding": "ASSETS", "bucket_name": "bringmyweb-assets-preview"}],
    "vars": {
        "R2_ACTIVE_RECOVERY_ENABLED": "false",
        "R2_ACTIVE_RECOVERY_SCHEDULE_ENABLED": "false",
        "R2_STORED_ORPHAN_RECOVERY_ENABLED": "false",
        "R2_UPLOAD_ENABLED": "false",
        "R2_CLEANUP_ENABLED": "false",
        "R2_UNCERTAIN_FENCE_ENABLED": "false",
        "R2_OWNER_READ_ENABLED": "false",
        "R2_PUBLIC_READ_ENABLED": "false",
        "R2_ALLOWED_ORIGINS": "",
    },
}

def verify(config):
    # Exact reviewed inventory: no additional route, binding, schedule, env,
    # secret or other override may silently enter the closed release config.
    if config != EXPECTED or config.get("workers_dev") is not False or config.get("preview_urls") is not False:
        raise ValueError("R2 closed-release configuration drift; review before changing")

if __name__ == "__main__":
    config = tomllib.loads((ROOT / "wrangler.r2-preview.toml").read_text())
    verify(config)
    print("PASS: exact private R2 configuration")
    mutations = [
        ("public URL", lambda c: c.update(workers_dev=True)),
        ("version URL", lambda c: c.update(preview_urls=True)),
        ("custom route", lambda c: c.update(routes=["example.com/*"])),
        ("environment override", lambda c: c.update(env={"production": {}})),
        ("cron trigger", lambda c: c.update(triggers={"crons": ["* * * * *"]})),
        ("foreign bucket", lambda c: c["r2_buckets"][0].update(bucket_name="other")),
        ("unexpected secret", lambda c: c["vars"].update(SUPABASE_SERVICE_KEY="synthetic")),
        ("wildcard origins", lambda c: c["vars"].update(R2_ALLOWED_ORIGINS="*")),
    ]
    for name in EXPECTED["vars"]:
        if name.endswith("_ENABLED"):
            mutations.append((name, lambda c, name=name: c["vars"].update({name: "true"})))
    for name, mutate in mutations:
        candidate = copy.deepcopy(config)
        mutate(candidate)
        try:
            verify(candidate)
        except ValueError:
            print("PASS: rejected " + name)
        else:
            raise AssertionError("unsafe config accepted: " + name)
