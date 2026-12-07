#!/usr/bin/env python3
"""Stage only the reviewed unified webhook candidate, never deploy."""
import hashlib,json,sys
from pathlib import Path
ROOT=Path(__file__).resolve().parent.parent
PINS={
  "supabase/proposals/live-webhook-routing/index.ts": "f06baf3697e14befa23b41416baa9ea1a6800333",
  "supabase/proposals/live-webhook-routing/handler.ts": "e48c6d556c15e0b19ddd065f4286d3b1d67fe75a",
  "supabase/proposals/live-webhook-routing/routing.mjs": "53de69f5c383f97a312860366717b01a01d853b7",
  "supabase/functions/_shared/request-body.ts": "4862b00c0026e4031589e7eef62107e2305bb718",
  "supabase/functions/_shared/razorpay-webhook-core.js": "efa1736ea326a36a0a950ebcbbe30fbbc254d468"
}
DEST={
  "supabase/proposals/live-webhook-routing/index.ts": "functions/razorpay-live-site-publishing-webhook/index.ts",
  "supabase/proposals/live-webhook-routing/handler.ts": "functions/razorpay-live-site-publishing-webhook/handler.ts",
  "supabase/proposals/live-webhook-routing/routing.mjs": "functions/razorpay-live-site-publishing-webhook/routing.mjs",
  "supabase/functions/_shared/request-body.ts": "functions/_shared/request-body.ts",
  "supabase/functions/_shared/razorpay-webhook-core.js": "functions/_shared/razorpay-webhook-core.js"
}
def build():
 staged={}
 for path,pin in PINS.items():
  data=(ROOT/path).read_bytes()
  if hashlib.sha1(f'blob {len(data)}\0'.encode()+data).hexdigest()!=pin:raise ValueError('source drift: '+path)
  text=data.decode()
  if path.endswith('/handler.ts'):
   old='../../functions/_shared/'
   if text.count(old)!=2:raise ValueError('unexpected import layout')
   text=text.replace(old,'../_shared/')
  staged[DEST[path]]=text
 return staged
def stage(output):
 files=build()
 out=Path(output)
 out.mkdir(parents=True,exist_ok=False)
 for path,content in files.items():
  file=out/path
  file.parent.mkdir(parents=True,exist_ok=True)
  file.write_bytes(content.encode())
 manifest={'status':'review_only_no_deployment','project':'gttcbcmwibafbvkebhhh','function':'razorpay-live-site-publishing-webhook','verify_jwt':False,'event':'order.paid','sha256':{p:hashlib.sha256(c.encode()).hexdigest() for p,c in files.items()}}
 (out/'BUNDLE.json').write_text(json.dumps(manifest,indent=2)+'\n')
if __name__=='__main__':
 if len(sys.argv)!=2:raise SystemExit('usage: stage-unified-live-webhook.py NEW_OUTPUT_DIRECTORY')
 stage(sys.argv[1])
