#!/usr/bin/env python3
"""Materialize review-only Production R2 deletion Edge bundle, never deploy."""
import hashlib,json,shutil
from pathlib import Path
ROOT=Path(__file__).resolve().parent.parent
BASE=ROOT/'supabase/production-packages/customer-deletion-v1/CANDIDATE.json'
DEST=ROOT/'dist-production-r2-deletion'
def build():
    spec=json.loads(BASE.read_text())
    if spec['target_project']!='gttcbcmwibafbvkebhhh' or not spec['verify_jwt'] or spec['excluded_functions']!=['manage-user-accounts']:raise ValueError('wrong base candidate')
    files={}
    for f in spec['files']:
        path=f['path'];data=(ROOT/path).read_bytes()
        if hashlib.sha1(f'blob {len(data)}\0'.encode()+data).hexdigest()!=f['git_blob']:raise ValueError('source drift: '+path)
        if path.endswith('/r2-deletion-gate.mjs'):continue
        if path.endswith('/delete-account/index.ts'):
            s=data.decode()
            if s.count('createR2DeletionGate')!=2:raise ValueError('deletion gate drift')
            s=s.replace('createR2DeletionGate','createProductionR2DeletionGate').replace('R2_CLEANUP_ENDPOINT','R2_PRODUCTION_CLEANUP_ENDPOINT').replace('R2_CLEANUP_TOKEN','R2_PRODUCTION_CLEANUP_TOKEN')
            data=s.encode()
        files[path]=data
    gate_path='supabase/production-packages/customer-deletion-r2-v1/r2-deletion-gate.mjs'
    gate=(ROOT/gate_path).read_bytes()
    if hashlib.sha1(f'blob {len(gate)}\0'.encode()+gate).hexdigest()!='77786666e652afd23545ee45a053d400133a01ee':raise ValueError('source drift: '+gate_path)
    files['supabase/functions/_shared/r2-deletion-gate.mjs']=gate
    if len(files)!=6:raise ValueError('unexpected dependency count')
    for p,data in files.items():
        dest=DEST/p;dest.parent.mkdir(parents=True,exist_ok=True);dest.write_bytes(data)
    manifest={'target_project':'gttcbcmwibafbvkebhhh','status':'review_only_no_hosted_deployment','slug':'delete-account','verify_jwt':True,'required_secret_names':['R2_PRODUCTION_CLEANUP_ENDPOINT','R2_PRODUCTION_CLEANUP_TOKEN'],'excluded_functions':['manage-user-accounts'],'files':[{'path':p,'sha256':hashlib.sha256(data).hexdigest()} for p,data in sorted(files.items())]}
    (DEST/'manifest.json').write_text(json.dumps(manifest,indent=2)+'\n')
    print('PASS: six-file Production R2 deletion candidate, no Preview gate, JWT required; no deployment')
if __name__=='__main__':build()
