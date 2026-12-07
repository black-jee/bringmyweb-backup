#!/usr/bin/env python3
"""Build a review-only single-transaction Production R2 closed candidate. No database connection."""
import hashlib, runpy, sys
from pathlib import Path
ROOT=Path(__file__).resolve().parent.parent
PINS=[["supabase/proposals/production-r2/01-quota-foundation.sql","09cd5f8a9b1717849d27c7be71c899d0b2862d64"],["supabase/proposals/production-r2/02-read-authorization.sql","685da4e1fc2f79d152a382548eff4342f9ca3c48"],["supabase/proposals/r2-account-cleanup.sql","be2562503a688b2b1b4e81285c0296f55a6b4b90"],["supabase/proposals/r2-upload-session-authorization.sql","8174fd6fc58da1a3e5605c32954408e2b1264cbc"],["supabase/proposals/production-r2/05-put-receipt.sql","26ab2275950b26a930b9ab762984f9c89c52786e"],["supabase/proposals/r2-uncertain-put-fence.sql","d90aad5438f86bd272cb9bf3e08b3d414f5f296c"],["supabase/proposals/r2-active-account-recovery-discovery.sql","48e9c955e5bb72671a304d690657beeb64ff051a"],["supabase/proposals/r2-active-account-recovery-claim.sql","800dd5f7a49288768fd1887d9bf1b459bccafcab"],["supabase/proposals/r2-active-account-recovery-finalizer.sql","a6f7af4a5bba9b87158dc36df3669be0599e3f88"],["supabase/proposals/r2-active-account-recovery-retry.sql","99209be3fbf631951fe300f5237c326e412c426c"],["supabase/proposals/r2-stored-orphan-protection.sql","f1830e883102e270068c9e88cce71ee36bd45e9a"]]
OVERLAY_PINS=[["supabase/proposals/production-r2/00-closed-install-guard.sql","c18bc3a1b34308ed2a9a6da5df7570c1cd7d3644"],["supabase/proposals/production-r2/11b-shared-budget.sql","61b8b8e85505ed9a2dd40d635f0a1691a3856d03"],["supabase/proposals/production-r2/12-closed-install-acls.sql","f134efabc01a1a84241baf19a3f918017dad5f8b"],["supabase/proposals/production-r2/13-auth-deletion-guard.sql","f761932bd99b5dec33fd1a2312fe005296e2d43e"]]
SERVICE_RELEASE_PIN=["supabase/proposals/production-r2/14-service-rpc-release.sql","516273c5b1ea6f1dc9f8d170ae9cd3efe583ee18"]
def read_pinned(path,pin):
    data=(ROOT/path).read_bytes()
    if hashlib.sha1(f'blob {len(data)}\0'.encode()+data).hexdigest()!=pin:
        raise ValueError('R2 candidate drift: '+path)
    return data.decode('utf-8')
def assemble():
    strip=runpy.run_path(str(ROOT/'scripts/assemble-launch-payment-candidate.py'))['strip_transaction']
    # Verify all 15 closed-install sources before returning any SQL.
    guard,budget,acl,auth_guard=[read_pinned(*entry) for entry in OVERLAY_PINS]
    parts=['-- REVIEW ONLY; not authorized for hosted installation. Production closed R2.\nbegin;\n',guard]
    for path,pin in PINS:
        parts.append('\n-- Pinned module: '+path+'\n'+strip(read_pinned(path,pin))+'\n')
    parts.extend([strip(budget),acl,auth_guard,'\ncommit;\n'])
    return ''.join(parts)
def assemble_service_release():
    # Separate artifact; never implicitly enable service-role access at install.
    source=read_pinned(*SERVICE_RELEASE_PIN)
    strip=runpy.run_path(str(ROOT/'scripts/assemble-launch-payment-candidate.py'))['strip_transaction']
    strip(source)
    return source
if __name__=='__main__':
    if sys.argv[1:]==[]:sys.stdout.write(assemble())
    elif sys.argv[1:]==['--service-release']:sys.stdout.write(assemble_service_release())
    else:raise SystemExit('usage: assemble-production-r2-closed.py [--service-release]')
