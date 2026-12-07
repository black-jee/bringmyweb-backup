#!/usr/bin/env python3
"""Offline exact Production Worker config checks. Never contacts Cloudflare."""
import copy, runpy, tomllib
from pathlib import Path
ROOT=Path(__file__).resolve().parent.parent
EXPECTED=copy.deepcopy(runpy.run_path(str(ROOT/'scripts/check-r2-release-config.py'))['EXPECTED'])
EXPECTED.update(name='bringmyweb-assets-production',main='dist-r2-production-closed/supabase/proposals/r2-assets/worker.mjs',r2_buckets=[{'binding':'ASSETS','bucket_name':'bringmyweb-assets-production'}])
def verify(cfg):
    if cfg!=EXPECTED: raise ValueError('Production closed Worker config drift')
if __name__=='__main__':
    cfg=tomllib.loads((ROOT/'wrangler.r2-production.toml').read_text())
    verify(cfg)
    mutations=[('Preview bucket',lambda c:c['r2_buckets'][0].update(bucket_name='bringmyweb-assets-preview')),('Preview Worker',lambda c:c.update(name='bringmyweb-assets-preview')),('Preview entrypoint',lambda c:c.update(main='supabase/proposals/r2-assets/worker.ts')),('public URL',lambda c:c.update(workers_dev=True)),('version URL',lambda c:c.update(preview_urls=True)),('route',lambda c:c.update(routes=['example.invalid/*'])),('cron',lambda c:c.update(triggers={'crons':['* * * * *']})),('override',lambda c:c.update(env={'production':{}})),('plaintext credential',lambda c:c['vars'].update(SUPABASE_SERVICE_KEY='synthetic')),('origin',lambda c:c['vars'].update(R2_ALLOWED_ORIGINS='*'))]
    for flag in EXPECTED['vars']:
        if flag.endswith('_ENABLED'):mutations.append((flag,lambda c,flag=flag:c['vars'].update({flag:'true'})))
    for name,mutate in mutations:
        candidate=copy.deepcopy(cfg);mutate(candidate)
        try:verify(candidate)
        except ValueError:print('PASS: reject '+name)
        else:raise AssertionError('unsafe config accepted: '+name)
    print('PASS: exact Production closed config and '+str(len(mutations))+' unsafe mutations')
