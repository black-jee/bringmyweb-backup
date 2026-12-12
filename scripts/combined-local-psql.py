#!/usr/bin/env python3
"""Compatibility adapter for reviewed disposable Docker psql/copy callers only.
Never invokes Docker, never opens a hosted connection, never relaxes SQL assertions.
"""
import os
import pathlib
import re
import shutil
import sys

def require(ok, reason):
    if not ok:
        raise SystemExit("Disposable psql adapter: " + reason)

require(os.environ.get("GITHUB_ACTIONS") == "true", "Actions required")
require(os.environ.get("GITHUB_REF_NAME") == "work/perfection-combined-validation-20261212", "wrong branch")
args = sys.argv[1:]
container = os.environ["PG_CONTAINER"]
stage = pathlib.Path(os.environ["PG_FIXTURE_STAGE"]).resolve()
root = pathlib.Path(os.environ["GITHUB_WORKSPACE"]).resolve()
require(re.fullmatch(r"[a-f0-9]{64}", container), "wrong container")
def fixture_name(name):
    return re.fullmatch(r"perfection-[a-z0-9-]+\.sql", name) is not None

require(bool(args), "missing command")
if args[0] == "cp":
    require(len(args) == 3, "copy arity")
    src = (root / args[1]).resolve()
    name = src.name
    require(src.parent == root / "tests/security-postgres" and fixture_name(name) and src.is_file(), "copy source")
    require(args[2] == container + ":/tmp/" + name, "copy destination")
    shutil.copyfile(src, stage / "sql" / name)
    sys.exit(0)

require(args.pop(0) == "exec", "only psql exec/copy permitted")
if args and args[0] == "-i":
    args.pop(0)
require(len(args) >= 2 and args[:2] == [container, "psql"], "service or command mismatch")
args = args[2:]
allowed_dbs = {"postgres", "bringmyweb_acl_fixture", "commercial_refund_race", "publishing_fixture", "affiliate_fixture", "affiliate_enrollment_fixture", "affiliate_concurrency_fixture"}
out = []
while args:
    flag = args.pop(0)
    if flag in {"-X", "-qAt", "-XAt"}:
        out.append(flag)
    elif flag in {"-U", "-d", "-v", "-c", "-f"}:
        require(bool(args), "missing flag value")
        value = args.pop(0)
        if flag == "-U":
            require(value == "postgres", "user")
        elif flag == "-d":
            require(value in allowed_dbs, "database")
        elif flag == "-v":
            require(value == "ON_ERROR_STOP=1", "assertion configuration")
        elif flag == "-f":
            name = pathlib.Path(value).name
            require(value == "/tmp/" + name and fixture_name(name), "file path")
            value = str(stage / "sql" / name)
            require(pathlib.Path(value).is_file(), "missing staged fixture")
        out.extend([flag, value])
    else:
        require(False, "unreviewed option " + flag)
require("ON_ERROR_STOP=1" in out and any(x in out for x in ("-X", "-XAt")), "missing fail-closed psql flags")
psql = shutil.which("psql")
require(bool(psql), "psql missing")
os.execv(psql, [psql, "-h", "127.0.0.1", "-p", "5432", *out])
