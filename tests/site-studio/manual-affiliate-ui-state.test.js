import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {createRequire} from "node:module";
const ts=createRequire(import.meta.url)("typescript");
// Isolated component control-flow rehearsal, not a React DOM/browser test.
function mount(name,props){
 const values=[],effects=[];let index=0,queued=[];
 const react={createElement:(type,props,...children)=>({type,props:props||{},children}),useState(initial){const i=index++;if(!(i in values))values[i]=initial;return [values[i],v=>{values[i]=typeof v==="function"?v(values[i]):v;}];},useRef(initial){const i=index++;if(!(i in values))values[i]={current:initial};return values[i];},useEffect(fn,deps){const i=index++,old=effects[i];if(!old||deps.some((v,j)=>v!==old.deps[j]))queued.push(()=>{old?.cleanup?.();effects[i]={deps,cleanup:fn()};});}};
 const source=readFileSync(new URL(`../../src/site-studio/affiliate/${name}.jsx`,import.meta.url),"utf8");
 const js=ts.transpileModule(source,{compilerOptions:{jsx:ts.JsxEmit.React,module:ts.ModuleKind.CommonJS,esModuleInterop:true}}).outputText;
 const exports={};new Function("require","exports",js)(name=>{assert.equal(name,"react");return react;},exports);
 function render(){index=0;queued=[];const tree=exports.default(props);for(const fn of queued)fn();return tree;}
 return {render};
}
const flatten=node=>Array.isArray(node)?node.flatMap(flatten):node&&typeof node==="object"?[node,...node.children.flatMap(flatten)]:[];
const text=node=>Array.isArray(node)?node.map(text).join(""):node&&typeof node==="object"?text(node.children):typeof node==="string"?node:"";
const button=(tree,label)=>{const result=flatten(tree).find(n=>n.type==="button"&&text(n)===label);assert.ok(result,label);return result;};
const flush=()=>new Promise(resolve=>setImmediate(resolve));
test("failed fresh clearance removes previously displayed payment instructions without disabling completed-transfer reconciliation",async()=>{
 let fail=false;const calls=[];const supabase={auth:{mfa:{getAuthenticatorAssuranceLevel:async()=>({data:{currentLevel:"aal2"}})}},rpc:async(name,args)=>{calls.push({name,args});return fail?{error:{message:"not cleared"}}:{data:{vpa:"fixture@bank",amount_minor:50000,already_prepared:false}};}};
 const component=mount("AffiliateManualTransfer",{supabase,payout:{payout_id:"fixture",amount_minor:50000}});
 await button(component.render(),"Check eligibility & show payment details").props.onClick();assert.match(text(component.render()),/fixture@bank/);
 fail=true;const pending=button(component.render(),"Check eligibility & show payment details").props.onClick();assert.doesNotMatch(text(component.render()),/fixture@bank/);await pending;
 const tree=component.render();assert.doesNotMatch(text(tree),/fixture@bank/);assert.match(text(tree),/Record completed transfer/);assert.equal(calls.length,2);assert.ok(calls.every(c=>c.name==="bmw_affiliate_owner_prepare_manual_transfer"));
});
test("destination refresh clears stale verified state and blocks form after read failure",async()=>{
 let fail=false;const client={manualDestinationStatus:async()=>{if(fail)throw Error("unavailable");return "approved";},submitManualDestination:()=>assert.fail("unexpected write")};
 const component=mount("AffiliateManualDestination",{client});component.render();await flush();assert.match(text(component.render()),/manually reviewed/);
 fail=true;button(component.render(),"Refresh UPI status").props.onClick();const loading=component.render();assert.equal(flatten(loading).some(n=>n.type==="form"),false);await flush();const tree=component.render();assert.equal(flatten(tree).some(n=>n.type==="form"),false);assert.doesNotMatch(text(tree),/manually reviewed/);assert.match(text(tree),/Unable to update UPI details/);
});
