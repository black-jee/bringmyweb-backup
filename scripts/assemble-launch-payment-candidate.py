#!/usr/bin/env python3
"""Assemble pinned review-only SQL into one transaction. Never connects to a database."""
import argparse
import hashlib
import json
from pathlib import Path
import re
import sys

ROOT = Path(__file__).resolve().parent.parent
MANIFEST = ROOT / "supabase/production-packages/live-payment-v1/ATOMIC-CANDIDATE.json"
PREFIX = {"production":"supabase/proposals/production-payment-", "testing001":"supabase/validation/site_test_payment_"}
EXPECTED_COUNTS = {"production":10, "testing001":5}

def blob_hash(data):
    return hashlib.sha1(f"blob {len(data)}\0".encode()+data).hexdigest()

def strip_transaction(source):
    # Only remove the outer transaction lines; PL/pgSQL bodies stay intact.
    # Every module is content-pinned; do not accept additional input files.
    begin = list(re.finditer(r"(?im)^\s*begin;[ \t]*$", source))
    end = list(re.finditer(r"(?im)^\s*commit;[ \t]*$", source))
    if len(begin) != 1 or len(end) != 1 or begin[0].start() >= end[0].start():
        raise ValueError("Expected exactly one outer transaction")
    if source[end[0].end():].strip():
        raise ValueError("Unexpected content after COMMIT")
    prefix = source[:begin[0].start()]
    if any(line.strip() and not line.lstrip().startswith("--") for line in prefix.splitlines()):
        raise ValueError("Unexpected statement before BEGIN")
    if re.search(r"(?m)^\s*\\", source):
        raise ValueError("psql commands not permitted in installation modules")
    return prefix + source[begin[0].end():end[0].start()]

def assemble(lane):
    manifest=json.loads(MANIFEST.read_text())
    if manifest["version"] != 1 or lane not in PREFIX:
        raise ValueError("Unsupported package")
    modules=manifest[lane]
    if len(modules) != EXPECTED_COUNTS[lane] or len({m["path"] for m in modules}) != len(modules):
        raise ValueError("Invalid module inventory")
    parts=["-- REVIEW ONLY; hosted installation not authorized. Lane: "+lane+"\nbegin;\n"]
    for m in modules:
        path=m["path"]
        if not path.startswith(PREFIX[lane]) or not path.endswith(".sql"):
            raise ValueError("Cross-environment module")
        p=(ROOT/path).resolve()
        if not p.is_relative_to(ROOT):
            raise ValueError("Invalid source path")
        data=p.read_bytes()
        if blob_hash(data) != m["git_blob"]:
            raise ValueError("Source drift: "+path)
        parts.append("\n-- Pinned module: "+path+"\n"+strip_transaction(data.decode("utf-8"))+"\n")
    parts.append("\ncommit;\n")
    return "".join(parts)

def main():
    p=argparse.ArgumentParser(description=__doc__)
    p.add_argument("--lane", choices=sorted(PREFIX), required=True)
    args=p.parse_args()
    sys.stdout.write(assemble(args.lane))

if __name__=="__main__":
    main()
