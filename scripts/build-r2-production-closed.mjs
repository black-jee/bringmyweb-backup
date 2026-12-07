// Separate closed Production artifact. No deploy, no secrets, no runtime lane selector.
import ts from 'typescript';
import {readFileSync,mkdirSync,writeFileSync} from 'node:fs';
import {dirname,resolve} from 'node:path';
import {createHash} from 'node:crypto';
const m=JSON.parse(readFileSync('supabase/proposals/R2-CLOSED-WORKER-CANDIDATE.json','utf8'));
if(m.status!=='closed_review_only'||m.target_project!=='vctyqqzedytovfsayqae'||m.files.length!==20)throw Error('Wrong base manifest');
const out=resolve('dist-r2-production-closed');
const output=[];
const target='https://gttcbcmwibafbvkebhhh.supabase.co';
function exact(s,a,b){if(s.split(a).length!==2)throw Error('Source transform drift: '+a);return s.replace(a,()=>b);}
for(const f of m.files){
 const bytes=readFileSync(f.path);
 if(createHash('sha1').update('blob '+bytes.length+'\0').update(bytes).digest('hex')!==f.git_blob)throw Error('Source drift: '+f.path);
 let source=bytes.toString('utf8');
 if(f.path.endsWith('/supabase-adapter.ts')){
  source=exact(source,'https://vctyqqzedytovfsayqae.supabase.co',target);
  source=exact(source,'createTestingR2Backend','createProductionR2Backend');
  source=exact(source,'// Preview-only server adapter.','// Production-only server adapter.');
  // Production uses dedicated modern keys only. Legacy JWT service keys are not accepted.
  source=exact(source,'if(!(/^sb_publishable_[A-Za-z0-9_-]+$/.test(config.publicKey)||legacy.test(config.publicKey))||!(modernSecret||legacy.test(config.serviceKey))||config.publicKey===config.serviceKey)','if(!/^sb_publishable_[A-Za-z0-9_-]+$/.test(config.publicKey)||!modernSecret||config.publicKey===config.serviceKey)');
 }
 if(f.path.endsWith('/worker.ts')){
  if(source.split('createTestingR2Backend').length!==5)throw Error('Backend factory call inventory drift');
  source=source.replaceAll('createTestingR2Backend','createProductionR2Backend').replace('// Preview only.','// Production only.');
 }
 if(source.includes('vctyqqzedytovfsayqae')||source.includes('createTestingR2Backend')||source.includes('bringmyweb-assets-preview'))throw Error('Preview source leaked into Production artifact');
 const compiled=ts.transpileModule(source,{fileName:f.path,reportDiagnostics:true,compilerOptions:{target:ts.ScriptTarget.ES2022,module:ts.ModuleKind.ESNext,allowJs:true}});
 if(compiled.diagnostics?.some(d=>d.category===ts.DiagnosticCategory.Error))throw Error('Compilation error: '+f.path);
 const path=f.path.replace(/\.(ts|mjs|js)$/,'.mjs');
 const code=compiled.outputText.replace(/(\bfrom\s*['"]|\bimport\s*['"])(\.[^'"]+)\.(ts|mjs|js)(['"])/g,(_,a,b,c,d)=>a+b+'.mjs'+d);
 const dest=resolve(out,path);if(!dest.startsWith(out+'/'))throw Error('Unsafe output path');
 mkdirSync(dirname(dest),{recursive:true});writeFileSync(dest,code);
 output.push({path,sha256:createHash('sha256').update(code).digest('hex')});
}
writeFileSync(resolve(out,'bundle.json'),JSON.stringify({status:'closed_review_only',worker:'bringmyweb-assets-production',bucket:'bringmyweb-assets-production',target_project:'gttcbcmwibafbvkebhhh',entrypoint:m.entrypoint.replace(/\.ts$/,'.mjs'),source_commit:m.source_commit,files:output},null,2)+'\n');
console.log('20 pinned Production modules compiled without Preview target or deployment.');
