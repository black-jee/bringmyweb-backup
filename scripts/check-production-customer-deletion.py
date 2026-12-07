#!/usr/bin/env python3
"""Offline, review-only Production self-service account deletion candidate."""
import copy, hashlib, json, posixpath, re
from pathlib import Path
ROOT=Path(__file__).resolve().parent.parent
PATH=ROOT/'supabase/production-packages/customer-deletion-v1/CANDIDATE.json'
BASE='supabase/functions/'
ENTRY=BASE+'delete-account/index.ts'
REQUIRED={'prepare_account_deletion','prepare_site_asset_deletion','resume_account_deletion_storage','mark_account_deletion_storage_cleanup_complete','complete_account_deletion_storage'}
BLOCKERS={'authenticated_customer_acceptance','production_r2_deletion_parity_if_enabled','operator_recovery_runbook','explicit_production_approval'}
REMOTE={'jsr:@supabase/functions-js/edge-runtime.d.ts','https://esm.sh/@supabase/supabase-js@2.57.0'}
IMPORT=re.compile(r"""(?:\bfrom\s*|\bimport\s*)["']([^"']+)["']""")
def verify(s):
    if (s['version'],s['status'],s['target_project'],s['slug'],s['verify_jwt'],s['entrypoint'],s['storage_mode'])!=(1,'review_only_no_hosted_deployment','gttcbcmwibafbvkebhhh','delete-account',True,ENTRY,'supabase_private_only_r2_not_installed'):
        raise ValueError('target, JWT or storage mode drift')
    if set(s['required_rpc'])!=REQUIRED or set(s['activation_blockers'])!=BLOCKERS or s['excluded_functions']!=['manage-user-accounts']:
        raise ValueError('missing release boundary')
    pins={f['path']:f['git_blob'] for f in s['files']}
    if len(pins)!=6 or len(s['files'])!=6: raise ValueError('source count drift')
    seen=set(); pending=[ENTRY]
    while pending:
        path=pending.pop()
        if path in seen: continue
        if path not in pins or not (path==ENTRY or path.startswith(BASE+'_shared/')): raise ValueError('dependency drift')
        data=(ROOT/path).read_bytes()
        if hashlib.sha1(f'blob {len(data)}\0'.encode()+data).hexdigest()!=pins[path]: raise ValueError('source pin drift')
        source=data.decode()
        if re.search(r'\bimport\s*\(',source): raise ValueError('dynamic import')
        for dep in IMPORT.findall(source):
            if dep.startswith('.'): pending.append(posixpath.normpath(posixpath.join(posixpath.dirname(path),dep)))
            elif dep not in REMOTE: raise ValueError('remote import drift')
        seen.add(path)
    if seen!=set(pins): raise ValueError('unreachable dependency')
    return len(seen)
if __name__=='__main__':
    s=json.loads(PATH.read_text())
    assert verify(s)==6
    print('PASS: six pinned customer-deletion files, private-storage-only, JWT required')
    for field,value in [('target_project','vctyqqzedytovfsayqae'),('verify_jwt',False),('storage_mode','r2'),('slug','manage-user-accounts'),('activation_blockers',[]),('files',s['files'][:-1])]:
        bad=copy.deepcopy(s);bad[field]=value
        try: verify(bad)
        except ValueError: print('PASS: rejected '+field+' drift')
        else: raise AssertionError('unsafe candidate accepted')
