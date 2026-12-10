import {test} from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {runInNewContext} from "node:vm";
import ts from "typescript";

// Execute the real component's event handlers with a minimal deterministic hook harness.
// This is component-logic coverage, not a DOM/browser or backend integration test.
const source=readFileSync(new URL("../../src/site-studio/commercial/BusinessHome.jsx",import.meta.url),"utf8");
const compiled=ts.transpileModule(source,{compilerOptions:{jsx:ts.JsxEmit.React,module:ts.ModuleKind.CommonJS,esModuleInterop:true}}).outputText;
function harness(legalPreview=false,affiliateEnabled=false,supportEnabled=false){
  const state=[];let cursor=0;
  const react={createElement:(type,props,...children)=>({type,props:props||{},children}),useState(initial){const index=cursor++;if(!(index in state))state[index]=initial;return [state[index],value=>{state[index]=typeof value==="function"?value(state[index]):value;}];}};
  const exports={};
  const denied=()=>{throw new Error("Public sample attempted an external side effect");};
  runInNewContext(compiled,{exports,URL,encodeURIComponent,require:id=>{if(id==="react")return react;if(id==="./business-home.css")return {};if(id==="lucide-react")return new Proxy({},{get:(_,name)=>String(name)});return denied();},fetch:denied,XMLHttpRequest:denied,navigator:{sendBeacon:denied},window:{open:denied,location:{assign:denied,replace:denied}},localStorage:{setItem:denied},sessionStorage:{setItem:denied}});
  return ()=>{cursor=0;return exports.default({legalPreview,affiliateEnabled,supportEnabled});};
}
function nodes(x){return Array.isArray(x)?x.flatMap(nodes):x&&typeof x==="object"&&x.type?[x,...nodes(x.children)]:[];}
function words(x){return Array.isArray(x)?x.map(words).join(""):x&&typeof x==="object"?words(x.children):typeof x==="string"?x:"";}
function click(render,label){const button=nodes(render()).find(x=>x.type==="button"&&(x.props["aria-label"]===label||words(x).includes(label)));assert.ok(button,label);assert.equal(button.props.type,"button");button.props.onClick();return render();}
function status(tree){return nodes(tree).find(x=>x.props.role==="status");}

test("seller and tutor sample enquiries stay local and reset when goals change",()=>{
  const render=harness();assert.match(words(render()),/BioStudio/);assert.ok(!status(render()));
  assert.match(words(status(click(render,"Try a WhatsApp enquiry"))),/Nothing was sent in this sample\./);
  const tutor=click(render,"I teach or coach");assert.match(words(tutor),/My SkillBridge/);assert.ok(!status(tutor));
  assert.match(words(status(click(render,"Try a course enquiry"))),/Nothing was sent in this sample\./);
  assert.ok(!status(click(render,"I sell products")));
});
test("sample device and colour controls change local presentation only",()=>{
  const render=harness();const sample=tree=>nodes(tree).find(x=>x.props.className?.startsWith("bh-demo-site"));
  assert.match(sample(click(render,"Mobile")).props.className,/is-mobile/);
  const stage=tree=>nodes(tree).find(x=>x.props.className==="bh-demo-stage");
  assert.equal(stage(click(render,"Ocean blue")).props.style["--demo-accent"],"#2f5ca6");
  assert.equal(stage(click(render,"Forest green")).props.style["--demo-accent"],"#286653");
  assert.equal(stage(click(render,"Lavender")).props.style["--demo-accent"],"#6750a4");
  assert.doesNotMatch(sample(click(render,"Desktop")).props.className,/is-mobile/);
});
test("public landing exposes only informational and authentication links, no purchase or submission form",()=>{
  for(const legalPreview of [false,true]){
    const render=harness(legalPreview);const tree=render();const all=nodes(tree);
    const allowed=new Set(["/","#free-access","/login",...(legalPreview?["/?legal-preview=1"]:[])]);
    const checkLinks=(tree,packageId)=>{const links=nodes(tree).filter(x=>x.type==="a");let starts=0;for(const link of links){const href=link.props.href;if(allowed.has(href))continue;if(href==="https://www.pexels.com/photo/set-of-skincare-products-placed-on-white-table-6621462/"||href==="https://www.pexels.com/photo/a-person-writing-on-the-notebook-on-the-work-desk-6931032/"){assert.equal(link.props.target,"_blank");assert.equal(link.props.rel,"noopener noreferrer");continue;}const u=new URL(href,"https://example.invalid");assert.equal(u.origin,"https://example.invalid");assert.equal(u.pathname,"/signup");assert.equal(u.searchParams.get("next"),"/studio?page=template-preview&template="+packageId);assert.equal([...u.searchParams.keys()].length,1);starts++;}assert.equal(starts,3);};
    checkLinks(tree,"tpl_biostudio_v1");
    checkLinks(click(render,"I teach or coach"),"tpl_skillbridge_education_v1");
    assert.ok(!all.some(x=>x.type==="form"||x.props.onSubmit));
    for(const button of all.filter(x=>x.type==="button"))assert.equal(button.props.type,"button");
  }
});

test("affiliate and support navigation follows enabled workspace features",()=>{
 for(const affiliate of [false,true])for(const support of [false,true]){
  const links=nodes(harness(false,affiliate,support)()).filter(x=>x.type==="a").map(x=>x.props.href);
  assert.equal(links.filter(x=>x==="/studio?page=affiliate").length,affiliate?2:0);
  assert.equal(links.filter(x=>x==="/studio?page=help").length,support?2:0);
 }
});

test("released affiliate and support links preserve the authenticated destination; closed modules are hidden",()=>{
 const routes={affiliate:"/login?next="+encodeURIComponent("/studio?page=affiliate"),help:"/login?next="+encodeURIComponent("/studio?page=help")};
 const links=tree=>nodes(tree).filter(x=>x.type==="a").map(x=>x.props.href);
 for(const affiliate of [false,true])for(const support of [false,true]){
  const tree=harness(false,affiliate,support)(),hrefs=links(tree);
  assert.equal(hrefs.filter(h=>h===routes.affiliate).length,affiliate?3:0);
  assert.equal(hrefs.filter(h=>h===routes.help).length,support?3:0);
 }
});
test("licensed sample photos switch with the goal and failed images have a functional fallback",()=>{
 const render=harness();
 const photo=tree=>nodes(tree).find(x=>x.type==="img");
 let img=photo(render());assert.match(img.props.src,/^https:\/\/images\.pexels\.com\/photos\/6621462\//);
 assert.ok(img.props.alt);assert.equal(img.props.referrerPolicy,"no-referrer");
 img.props.onError();assert.ok(!photo(render()));assert.ok(nodes(render()).some(x=>x.props.className==="bh-photo-fallback"));
 img=photo(click(render,"I teach or coach"));assert.match(img.props.src,/^https:\/\/images\.pexels\.com\/photos\/6931032\//);assert.ok(img.props.alt);
});
