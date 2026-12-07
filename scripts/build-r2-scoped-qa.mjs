// Separate review-only QA artifact, no deployment or secret material.
import {readFileSync,mkdirSync,writeFileSync,cpSync,rmSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {resolve} from 'node:path';
const base=resolve('dist-r2-closed'),out=resolve('dist-r2-scoped-qa');
const m=JSON.parse(readFileSync(base+'/bundle.json','utf8'));
if(m.files.length!==20||m.entrypoint!=='supabase/proposals/r2-assets/worker.mjs')throw Error('Unexpected reviewed base bundle');
for(const f of m.files){
 if(!resolve(base,f.path).startsWith(base+'/')||createHash('sha256').update(readFileSync(resolve(base,f.path))).digest('hex')!==f.sha256)throw Error('Bundle source drift');
}
rmSync(out,{recursive:true,force:true});cpSync(base,out,{recursive:true});
const p='supabase/proposals/r2-assets/qa-scope.mjs',e='supabase/proposals/r2-assets/qa-entry.mjs';
const scope=readFileSync('scripts/r2-scoped-qa-worker.mjs','utf8');
const entry="import application from './worker.mjs';\nimport {createTestingR2Backend} from './supabase-adapter.mjs';\nimport {createScopedQaWorker} from './qa-scope.mjs';\nexport default createScopedQaWorker({application,createBackend:createTestingR2Backend});\n";
for(const [path,body] of [[p,scope],[e,entry]]){writeFileSync(resolve(out,path),body);m.files.push({path,sha256:createHash('sha256').update(body).digest('hex')});}
writeFileSync(out+'/bundle.json',JSON.stringify({...m,entrypoint:e,status:'review_only_scoped_qa_not_deployed',worker:'bringmyweb-assets-preview',bucket:'bringmyweb-assets-preview',target_project:'vctyqqzedytovfsayqae'},null,2)+'\n');
console.log('22-module review-only scoped QA artifact; no deployment');
