#!/usr/bin/env python3
"""Verify pinned release inputs and reject modifications without database/network."""
import json,runpy,shutil,subprocess,sys,tempfile
from pathlib import Path
ROOT=Path(__file__).resolve().parent.parent
assembler='scripts/assemble-production-r2-closed.py'
builder='scripts/build-production-r2-deletion.py'
helper='scripts/assemble-launch-payment-candidate.py'
manifest='supabase/production-packages/customer-deletion-v1/CANDIDATE.json'
gate='supabase/production-packages/customer-deletion-r2-v1/r2-deletion-gate.mjs'
spec=runpy.run_path(str(ROOT/assembler))
closed=[p for p,_ in spec['PINS']+spec['OVERLAY_PINS']]
release=spec['SERVICE_RELEASE_PIN'][0]
assert len(closed)==len(set(closed))==15 and release not in closed
with tempfile.TemporaryDirectory(prefix='bmw-release-pins-') as tmp:
    fixture=Path(tmp)
    deletion=json.loads((ROOT/manifest).read_text())
    for path in set(closed+[release,assembler,builder,helper,manifest,gate]+[f['path'] for f in deletion['files']]):
        dest=fixture/path
        dest.parent.mkdir(parents=True,exist_ok=True)
        shutil.copyfile(ROOT/path,dest)
    def call(script,*args):
        return subprocess.run([sys.executable,str(fixture/script),*args],cwd=fixture,capture_output=True)
    closed_result=call(assembler)
    assert closed_result.returncode==0,closed_result.stderr.decode()
    assert closed_result.stdout.endswith(b'commit;\n')
    separate=call(assembler,'--service-release')
    assert separate.returncode==0,separate.stderr.decode()
    assert separate.stdout==(ROOT/release).read_bytes()
    assert separate.stdout not in closed_result.stdout
    assert call(assembler).stdout==closed_result.stdout
    assert call(assembler,'--unknown').returncode!=0
    for path in closed+[release]:
        p=fixture/path
        original=p.read_bytes()
        p.write_bytes(original+b'\n-- drift fixture\n')
        result=call(assembler,*(['--service-release'] if path==release else []))
        assert result.returncode!=0 and result.stdout==b'' and b'R2 candidate drift:' in result.stderr,path
        p.write_bytes(original)
    print('PASS: 15 closed sources and one separate release pin; all 16 drift cases rejected before SQL output')
    good=call(builder)
    assert good.returncode==0,good.stderr.decode()
    out=fixture/'dist-production-r2-deletion'
    assert len(json.loads((out/'manifest.json').read_text())['files'])==6
    shutil.rmtree(out)
    p=fixture/gate
    p.write_bytes(p.read_bytes()+b'\n// drift fixture\n')
    bad=call(builder)
    assert bad.returncode!=0 and b'source drift:' in bad.stderr and not out.exists()
    print('PASS: R2 account-deletion gate drift rejected before bundle output')
