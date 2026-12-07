// Build the verified closed Worker using the repository's locked TypeScript version.
import ts from 'typescript';
import {readFileSync,mkdirSync,writeFileSync} from 'node:fs';
import {dirname,resolve} from 'node:path';
import {createHash} from 'node:crypto';
const manifest=JSON.parse(readFileSync('supabase/proposals/R2-CLOSED-WORKER-CANDIDATE.json','utf8'));
if(manifest.status!=='closed_review_only'||manifest.worker!=='bringmyweb-assets-preview'||manifest.bucket!==manifest.worker||manifest.target_project!=='vctyqqzedytovfsayqae')throw Error('Unexpected release target');
const root=resolve('dist-r2-closed');
const names=new Set(manifest.files.map(f=>f.path));
if(names.size!==20||!names.has(manifest.entrypoint))throw Error('Unexpected source inventory');
const output=[];
for(const f of [...manifest.files,manifest.config]){
 const bytes=readFileSync(f.path);
 const hash=createHash('sha1').update('blob '+bytes.length+'\0').update(bytes).digest('hex');
 if(hash!==f.git_blob)throw Error('Source mismatch: '+f.path);
 if(f.path===manifest.config.path)continue;
 const source=bytes.toString('utf8');
 const compiled=ts.transpileModule(source,{fileName:f.path,reportDiagnostics:true,compilerOptions:{target:ts.ScriptTarget.ES2022,module:ts.ModuleKind.ESNext,allowJs:true}});
 if(compiled.diagnostics?.some(d=>d.category===ts.DiagnosticCategory.Error))throw Error('Compilation error: '+f.path);
 // Preserve relative directory layout; use JavaScript module extensions.
 const path=f.path.replace(/\.(ts|mjs|js)$/,'.mjs');
 const code=compiled.outputText.replace(/(\bfrom\s*['"]|\bimport\s*['"])(\.[^'"]+)\.(ts|mjs|js)(['"])/g,'$1$2.mjs$4');
 const dest=resolve(root,path);
 if(!dest.startsWith(root+'/'))throw Error('Unsafe output path');
 mkdirSync(dirname(dest),{recursive:true});writeFileSync(dest,code);
 output.push({path,sha256:createHash('sha256').update(code).digest('hex')});
}
writeFileSync(resolve(root,'bundle.json'),JSON.stringify({entrypoint:manifest.entrypoint.replace(/\.ts$/,'.mjs'),source_commit:manifest.source_commit,files:output},null,2)+'\n');
console.log('Compiled '+output.length+' verified modules; no deployment performed.');
