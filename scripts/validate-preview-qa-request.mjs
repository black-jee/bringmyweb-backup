// Non-secret trigger contract. No provider calls, credentials or deployment.
import {readFileSync} from 'node:fs';
import {pathToFileURL} from 'node:url';
import {API,PREVIEW} from './preview-authenticated-policy.mjs';
export function validateRequest(request){
 if(!request||typeof request!=='object'||Array.isArray(request))throw Error('invalid QA request');
 const keys=Object.keys(request).sort().join(',');
 if(keys!=='api,preview,request_id,scope'||request.api!==API||request.preview!==PREVIEW||!['read_only_four_template_gallery','read_only_four_template_previews','read_only_workspace_billing_profile','read_only_r2_authenticated_boundary','read_only_integrated_release_candidate'].includes(request.scope)||typeof request.request_id!=='string'||!/^[a-zA-Z0-9_-]{8,80}$/.test(request.request_id))throw Error('unapproved QA scope or target');
 return true;
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
 validateRequest(JSON.parse(readFileSync(new URL('../.github/qa/preview-authenticated-request.json',import.meta.url),'utf8')));
 console.log('PASS: exact read-only Preview QA trigger');
}
