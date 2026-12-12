import {test} from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {runInNewContext} from "node:vm";
import ts from "typescript";
import * as featuredModel from "../../src/site-studio/commercial/landing-featured-templates.js";

// Execute the real component's event handlers with a minimal deterministic hook harness.
// This is component-logic coverage, not a DOM/browser or backend integration test.
const source=readFileSync(new URL("../../src/site-studio/commercial/BusinessHome.jsx",import.meta.url),"utf8");
const compiled=ts.transpileModule(source,{compilerOptions:{jsx:ts.JsxEmit.React,module:ts.ModuleKind.CommonJS,esModuleInterop:true}}).outputText;
function harness(legalPreview=false,affiliateEnabled=false,supportEnabled=false,featuredReleases=[]){
  const state=[];let cursor=0;
  const react={createElement:(type,props,...children)=>({type,props:props||{},children}),useState(initial){const index=cursor++;if(!(index in state))state[index]=initial;return [state[index],value=>{state[index]=typeof value==="function"?value(state[index]):value;}];}};
  const exports={};
  const denied=()=>{throw new Error("Public sample attempted an external side effect");};
  runInNewContext(compiled,{exports,URL,encodeURIComponent,require:id=>{if(id==="react")return react;if(id==="./business-home.css")return {};if(id==="./landing-featured-templates.js")return featuredModel;if(id==="lucide-react")return new Proxy({},{get:(_,name)=>String(name)});return denied();},fetch:denied,XMLHttpRequest:denied,navigator:{sendBeacon:denied},window:{open:denied,location:{assign:denied,replace:denied}},localStorage:{setItem:denied},sessionStorage:{setItem:denied}});
  return ()=>{cursor=0;return exports.default({legalPreview,affiliateEnabled,supportEnabled,featuredReleases});};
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
  const themes=[["Champagne & Obsidian","#252321","#F5F0E8","#B69B72","#E4D6C3"],["Petrol & Platinum","#153F46","#F0F5F5","#8AABB0","#D5E3E4"],["Midnight & Silver","#202C46","#F0F2F7","#9BA8BF","#D8DFEB"]];
  for(const [name,accent,soft,metal,detail] of themes){
    const tree=click(render,name),style=stage(tree).props.style;
    assert.equal(style["--demo-accent"],accent);
    assert.equal(style["--demo-soft"],soft);
    assert.equal(style["--demo-metal"],metal);
    assert.equal(style["--demo-detail"],detail);
    const swatches=nodes(tree).filter(x=>x.type==="button"&&themes.some(t=>t[0]===x.props["aria-label"]));
    assert.equal(swatches.filter(x=>x.props["aria-pressed"]).length,1);
    assert.equal(swatches.find(x=>x.props["aria-pressed"]).props["aria-label"],name);
  }
  assert.doesNotMatch(sample(click(render,"Desktop")).props.className,/is-mobile/);
});
test("public landing exposes only informational and authentication links, no purchase or submission form",()=>{
  for(const legalPreview of [false,true]){
    const render=harness(legalPreview);const tree=render();const all=nodes(tree);
    const allowed=new Set(["/","#why-us","#free-access","/login",...(legalPreview?["/?legal-preview=1"]:[])]);
    const checkLinks=(tree,packageId)=>{const links=nodes(tree).filter(x=>x.type==="a");let starts=0;for(const link of links){const href=link.props.href;if(allowed.has(href))continue;if(new Set(["https://www.pexels.com/photo/close-up-of-a-necklace-20858950/","https://www.pexels.com/photo/close-up-photo-of-an-elegant-necklace-8100401/","https://www.pexels.com/photo/close-up-of-a-bracelet-11121558/","https://www.pexels.com/photo/teacher-and-students-in-classroom-8419196/","https://www.pexels.com/photo/photo-of-a-notebook-near-laptop-7510780/","https://www.pexels.com/photo/photo-of-teacher-teaching-his-student-6325982/"]).has(href)){assert.equal(link.props.target,"_blank");assert.equal(link.props.rel,"noopener noreferrer");continue;}const u=new URL(href,"https://example.invalid");assert.equal(u.origin,"https://example.invalid");assert.equal(u.pathname,"/signup");assert.ok([ "/studio?page=template-preview&template="+packageId,"/studio?page=templates"].includes(u.searchParams.get("next")));assert.equal([...u.searchParams.keys()].length,1);starts++;}assert.equal(starts,4);assert.equal(nodes(tree).filter(x=>x.type==="a"&&x.props.href===featuredModel.templateGallerySignupHref).length,1);};
    checkLinks(tree,"tpl_biostudio_v1");
    checkLinks(click(render,"I teach or coach"),"tpl_skillbridge_education_v1");
    assert.ok(!all.some(x=>x.type==="form"||x.props.onSubmit));
    for(const button of all.filter(x=>x.type==="button"))assert.equal(button.props.type,"button");
  }
});

test("affiliate and support navigation follows enabled workspace features",()=>{
 for(const affiliate of [false,true])for(const support of [false,true]){
  const links=nodes(harness(false,affiliate,support)()).filter(x=>x.type==="a").map(x=>x.props.href);
  assert.equal(links.filter(x=>x==="/studio?page=affiliate").length,0);
  assert.equal(links.filter(x=>x==="/studio?page=help").length,0);
 }
});

test("released affiliate and support links preserve the authenticated destination; closed modules are hidden",()=>{
 const routes={affiliate:"/login?next="+encodeURIComponent("/studio?page=affiliate"),help:"/login?next="+encodeURIComponent("/studio?page=help")};
 const links=tree=>nodes(tree).filter(x=>x.type==="a").map(x=>x.props.href);
 for(const affiliate of [false,true])for(const support of [false,true]){
  const tree=harness(false,affiliate,support)(),hrefs=links(tree);
  assert.equal(hrefs.filter(h=>h===routes.affiliate).length,affiliate?2:0);
  assert.equal(hrefs.filter(h=>h===routes.help).length,support?2:0);
 }
});
test("complete sample sites contain a photographed hero, two pictured cards, about and footer; images have independent local fallbacks",()=>{
 const render=harness();
 const photos=tree=>nodes(tree).filter(x=>x.type==="img");
 const verify=(tree,ids)=>{
  const imgs=photos(tree);assert.equal(imgs.length,3);
  for(let i=0;i<3;i++){assert.match(imgs[i].props.src,new RegExp("^https://images\\.pexels\\.com/photos/"+ids[i]+"/"));assert.ok(imgs[i].props.alt);assert.equal(imgs[i].props.referrerPolicy,"no-referrer");}
  for(const cls of ["bh-demo-banner","bh-collection-head","bh-mini-about","bh-mini-footer"])assert.ok(nodes(tree).some(x=>x.props.className===cls),cls);
 };
 verify(render(),["20858950","8100401","11121558"]);
 photos(render())[0].props.onError();
 assert.equal(photos(render())[0].props.src,"/sample-content/shop-service.svg");
 assert.match(photos(render())[1].props.src,/8100401/);
 photos(render())[0].props.onError();
 assert.equal(photos(render()).length,2);
 assert.ok(nodes(render()).some(x=>x.props.className==="bh-photo-fallback"));
 verify(click(render,"I teach or coach"),["8419196","7510780","6325982"]);
 photos(render())[1].props.onError();
 assert.equal(photos(render())[1].props.src,"/sample-content/study.svg");
 assert.match(photos(render())[2].props.src,/6325982/);
 assert.match(words(render()),/Explore our courses/);
});

test("universal first impression explains website and private dashboard before a single primary action",()=>{
 const render=harness();
 for(const tree of [render(),click(render,"I teach or coach")]){
  const all=nodes(tree),headings=all.filter(n=>n.type==="h1");
  assert.equal(headings.length,1);
  assert.equal(words(headings[0]),"Your website.Your personal dashboard.");
  const copy=all.find(n=>n.props.className==="bh-hero-copy");
  assert.match(words(copy),/Website & management platform/);
  assert.match(words(copy),/Connect with customers/);
  assert.match(words(copy),/Stay in control/);
  assert.match(words(copy),/Free private creation/);
  assert.match(words(copy),/Eligible 24-hour publishing trial\. Paid hosting after trial/);
  const actions=nodes(copy).filter(n=>n.type==="a"&&n.props.className?.includes("bh-primary"));
  assert.equal(actions.length,1);
  assert.match(words(actions[0]),/Create my website — free/);
  const nav=all.find(n=>n.type==="nav");
  assert.ok(nodes(nav).some(n=>n.type==="a"&&n.props.href==="/login"));
  assert.ok(!nodes(nav).some(n=>n.type==="a"&&n.props.className?.includes("bh-primary")));
 }
});

test("landing headings have explicit readable brand colours without transparent text fill",()=>{
 const css=readFileSync(new URL("../../src/site-studio/commercial/business-home.css",import.meta.url),"utf8");
 assert.match(css,/\.bh \.bh-hero-copy h1\{[^}]*color:var\(--ink\);-webkit-text-fill-color:var\(--ink\)/);
 assert.match(css,/\.bh \.bh-hero-copy h1 em\{[^}]*color:var\(--accent\);background:none;-webkit-text-fill-color:var\(--accent\)/);
 assert.match(css,/\.bh \.bh-free h2[^}]*color:var\(--ink\)/);
 assert.match(css,/--ink:#0f172a;[^}]*--accent:#4338ca;--accent-2:#2563eb;--accent-soft:#eef2ff/);
 assert.match(css,/color-scheme:light/);
 assert.doesNotMatch(css,/-webkit-text-fill-color:\s*transparent/);
});

test("value presentation explains a website, independent editing and the private dashboard without overstating template capabilities",()=>{
 const render=harness();
 for(const tree of [render(),click(render,"I teach or coach"),click(render,"I sell products")]){
  const all=nodes(tree);
  const section=all.find(n=>n.props.className==="bh-value");
  assert.ok(section);
  assert.equal(section.type,"section");
  assert.equal(section.props["aria-labelledby"],"bh-value-title");
  assert.ok(nodes(section).some(n=>n.type==="h2"&&n.props.id==="bh-value-title"));
  assert.match(words(section),/Professional website/);
  assert.match(words(section),/Customer connections/);
  const difference=all.find(n=>n.props.className==="bh-difference");
  assert.match(words(difference),/Update it yourself/);
  assert.match(words(difference),/products or courses where supported/);
  assert.match(words(section),/Personal dashboard/);
  assert.match(words(section),/Manage your site in one place/);
  assert.match(words(section),/Editing control/);
  assert.match(words(section),/Update your website yourself/);
  assert.match(words(difference),/Available tools depend on your template and enabled features/);
  assert.ok(!nodes(section).some(n=>["form","input","button","a"].includes(n.type)||n.props.onSubmit));
 }
});

test("value copy separates WhatsApp conversations from submitted form details",()=>{
 const render=harness();
 const connections=tree=>nodes(tree).find(n=>n.props.className==="bh-value-connections");
 for(const tree of [render(),click(render,"I teach or coach")]){
  const rows=nodes(connections(tree)).filter(n=>n.props.className==="bh-value-connection");
  assert.equal(rows.length,2);
  assert.match(words(rows[0]),/BioStudio: direct WhatsApp contact/);
  assert.match(words(rows[0]),/not a dashboard inbox/);
  assert.doesNotMatch(words(rows[0]),/view submitted customer details/);
  assert.match(words(rows[1]),/SkillBridge: view customer details submitted/);
  assert.match(words(rows[1]),/through enabled enquiry forms/);
 }
});

test("four concise benefits remain scoped to the landing page; connected demo collapses on narrow screens",()=>{
 const css=readFileSync(new URL("../../src/site-studio/commercial/business-home.css",import.meta.url),"utf8");
 assert.match(css,/\.bh \.bh-value-panel\{[^}]*grid-template-columns:repeat\(4,minmax\(0,1fr\)\)/);
 assert.match(css,/@media\(max-width:760px\)\{\.bh \.bh-demo-pair\{grid-template-columns:minmax\(0,1fr\)/);
 assert.match(css,/\.bh \.bh-hero-copy h1\{color:var\(--ink\);-webkit-text-fill-color:var\(--ink\)/);
 assert.match(css,/\.bh \.bh-value-dashboard\{background:var\(--accent-soft\)/);
});

test("featured section hides without authoritative releases while original sample path remains",()=>{
 const tree=harness()();
 assert.ok(!nodes(tree).some(n=>n.props.className==="bh-featured"));
 assert.equal(nodes(tree).filter(n=>n.type==="a"&&n.props.href.startsWith("/signup?")).length,4);
});
test("featured links retain release identity, order and capability distinction independently of sample selection",()=>{
 const rows=featuredModel.FEATURED_TEMPLATE_CATALOGUE.map(c=>({package_id:c.packageId,package_version:c.packageVersion,schema_version:c.schemaVersion,is_active:true}));
 const render=harness(false,false,false,rows);
 for(const tree of [render(),click(render,"I teach or coach")]){
  const section=nodes(tree).find(n=>n.props.className==="bh-featured");
  assert.ok(section);assert.match(words(section),/Featured Templates/);assert.doesNotMatch(words(section),/trending/i);
  const cards=nodes(section).filter(n=>n.props.className==="bh-featured-card");
  assert.deepEqual(cards.map(n=>n.props["data-package-id"]),Array.from(featuredModel.FEATURED_TEMPLATE_ORDER));
  for(const card of cards){
   const a=nodes(card).find(n=>n.type==="a"),url=new URL(a.props.href,"https://example.invalid");
   assert.equal(url.pathname,"/signup");assert.equal(url.searchParams.get("next"),"/studio?page=template-preview&template="+card.props["data-package-id"]);
  }
  assert.ok(nodes(section).some(n=>n.type==="a"&&n.props.href===featuredModel.templateGallerySignupHref));
  assert.match(words(cards[0]),/WhatsApp contact/);assert.doesNotMatch(words(cards[0]),/Enquiry management/);
  assert.match(words(cards[1]),/Enquiry management/);
  assert.ok(!nodes(section).some(n=>n.type==="form"||n.props.onSubmit));
 }
 assert.ok(!nodes(harness(false,false,false,rows.map(r=>({...r,package_version:"wrong"})))()).some(n=>n.props.className==="bh-featured"));
});

test("SkillBridge sample receives one fictional enquiry, reveals details and resets without duplicating",()=>{
 const render=harness(),find=(tree,cls)=>nodes(tree).find(n=>n.props.className===cls);
 let tree=click(render,"I teach or coach");
 assert.equal(find(tree,"bh-demo-count").children[0],0);
 assert.ok(!find(tree,"bh-demo-enquiry"));
 tree=click(render,"Try a course enquiry");assert.equal(find(tree,"bh-demo-count").children[0],1);
 assert.match(words(find(tree,"bh-demo-enquiry")),/Priya Sharma/);
 assert.ok(!find(tree,"bh-demo-detail-list"));
 tree=click(render,"View customer details");assert.match(words(find(tree,"bh-demo-detail-list")),/priya@example.com/);
 assert.match(words(find(tree,"bh-demo-detail-list")),/I would like to know the class timings/);
 tree=click(render,"Hide customer details");assert.ok(!find(tree,"bh-demo-detail-list"));
 tree=click(render,"Try a course enquiry");assert.ok(!status(tree));assert.equal(find(tree,"bh-demo-count").children[0],1);
 tree=click(render,"Try a course enquiry");assert.equal(find(tree,"bh-demo-count").children[0],1);
 tree=click(render,"Reset demonstration");assert.equal(find(tree,"bh-demo-count").children[0],0);assert.ok(!find(tree,"bh-demo-enquiry"));assert.ok(!status(tree));
});
test("BioStudio sample never creates a dashboard inbox and template switching clears all fictional details",()=>{
 const render=harness(),find=(tree,cls)=>nodes(tree).find(n=>n.props.className===cls);
 let tree=render();assert.ok(find(tree,"bh-demo-whatsapp"));assert.ok(!find(tree,"bh-demo-inbox"));assert.ok(!find(tree,"bh-demo-count"));
 tree=click(render,"Try a WhatsApp enquiry");assert.match(words(find(tree,"bh-demo-message")),/Not sent/);assert.ok(!find(tree,"bh-demo-enquiry"));
 tree=click(render,"I teach or coach");assert.ok(!find(tree,"bh-demo-whatsapp"));assert.ok(!find(tree,"bh-demo-message"));
 click(render,"Try a course enquiry");click(render,"View customer details");
 tree=click(render,"I sell products");assert.ok(!find(tree,"bh-demo-inbox"));assert.doesNotMatch(words(find(tree,"bh-demo-dashboard")),/Priya Sharma|priya@example.com/);
 tree=click(render,"I teach or coach");assert.equal(find(tree,"bh-demo-count").children[0],0);assert.ok(!find(tree,"bh-demo-detail-list"));
});
test("sample dashboard remains local, labelled and independent of device, colour and release changes",()=>{
 const rows=featuredModel.FEATURED_TEMPLATE_CATALOGUE.map(c=>({package_id:c.packageId,package_version:c.packageVersion,schema_version:c.schemaVersion,is_active:true}));
 const render=harness(false,false,false,rows);click(render,"I teach or coach");click(render,"Try a course enquiry");
 for(const tree of [click(render,"Mobile"),click(render,"Petrol & Platinum"),click(render,"Desktop")]){
  const section=nodes(tree).find(n=>n.props.className==="bh-demo-dashboard");
  assert.match(words(section),/Fictional data only/);
  assert.equal(nodes(section).find(n=>n.props.className==="bh-demo-count").children[0],1);
  assert.ok(!nodes(section).some(n=>["input","textarea","form","a"].includes(n.type)||n.props.onSubmit));
  assert.ok(nodes(section).filter(n=>n.type==="button").every(n=>n.props.type==="button"));
  assert.ok(nodes(tree).some(n=>n.props.className==="bh-featured"));
 }
});

test("conversion labels follow the selected template and every creation link retains its precise safe return target",()=>{
 const render=harness();
 for(const [tree,name,id] of [[render(),"BioStudio","tpl_biostudio_v1"],[click(render,"I teach or coach"),"My SkillBridge","tpl_skillbridge_education_v1"],[click(render,"I sell products"),"BioStudio","tpl_biostudio_v1"]]){
  const all=nodes(tree);
  assert.match(words(all.find(n=>n.props.className==="bh-start-context")),new RegExp("Start with "+name));
  assert.match(words(all.find(n=>n.props.className==="bh-free-action")),new RegExp("Start with "+name));
  const links=all.filter(n=>n.type==="a"&&n.props.href.startsWith("/signup?"));
  assert.equal(links.length,4);
  for(const link of links){
   const url=new URL(link.props.href,"https://example.invalid");
   assert.equal(url.origin,"https://example.invalid");
   assert.ok(["/studio?page=template-preview&template="+id,"/studio?page=templates"].includes(url.searchParams.get("next")));
   assert.deepEqual([...url.searchParams.keys()],["next"]);
  }
 }
});
test("essential free and paid access disclosures are visible without opening details",()=>{
 const all=nodes(harness()()),section=all.find(n=>n.props.id==="free-access");
 const stages=nodes(section).find(n=>n.props.className==="bh-access-stages");
 assert.equal(stages.type,"ol");assert.equal(nodes(stages).filter(n=>n.type==="li").length,3);
 const copy=words(stages);
 assert.match(copy,/Free private website creation and preview/);
 assert.match(copy,/One 24-hour free publishing trial per eligible account/);
 assert.match(copy,/Choose a paid hosting period/);
 assert.match(copy,/See current plans and prices in your workspace before payment/);
 assert.doesNotMatch(copy,/₹|INR|guaranteed/i);
 const essential=words(nodes(section).find(n=>n.props.className==="bh-access-important"));
 assert.match(essential,/public website pauses unless you purchase publishing access/);
 assert.match(essential,/saved draft remains available/);
 assert.match(essential,/No automatic renewal/);
 const terms=words(nodes(section).find(n=>n.type==="details"));
 assert.match(terms,/BringMyWeb address and hosting during the purchased period/);
 assert.match(terms,/A personal domain is not included/);
 assert.match(terms,/Content and upload limits may apply/);
 assert.ok(!nodes(section).some(n=>n.type==="form"||n.props.onSubmit));
});
test("trust copy is factual and support and legal draft links stay feature gated",()=>{
 for(const legal of [false,true])for(const support of [false,true]){
  const tree=harness(legal,false,support)(),all=nodes(tree);
  const trust=all.find(n=>n.props.className==="bh-trust-note");
  assert.match(words(trust),/supported enquiries in your signed-in workspace/);
  assert.match(words(trust),/not your private dashboard/);
  assert.match(words(all.find(n=>n.props.className==="bh-demo-disclaimer")),/Fictional data only/);
  assert.ok(!nodes(trust).some(n=>n.type==="a"||n.type==="button"));
  assert.equal(all.filter(n=>n.type==="a"&&n.props.href==="/?legal-preview=1").length,legal?1:0);
  const help=all.filter(n=>n.type==="a"&&n.props.href==="/login?next="+encodeURIComponent("/studio?page=help"));
  assert.equal(help.length,support?2:0);
  if(support)assert.ok(help.some(n=>words(n).includes("Help & support")));
 }
});

test("premium demo places controls before the public sample and the dashboard before photograph credits",()=>{
 const tree=harness()(),all=nodes(tree),i=cls=>all.findIndex(n=>n.props.className===cls);
 assert.ok(i("bh-demo-toolbar bh-demo-footer")<i("bh-demo-view-label"));
 assert.ok(i("bh-demo-view-label")<i("bh-demo-stage"));
 assert.ok(i("bh-demo-stage")<i("bh-demo-dashboard"));
 assert.ok(i("bh-demo-dashboard")<i("bh-photo-credit"));
 const photos=all.filter(n=>n.type==="img");
 assert.equal(photos[0].props.fetchPriority,"high");assert.equal(photos[0].props.loading,"eager");
 for(const p of photos.slice(1)){assert.equal(p.props.fetchPriority,"auto");assert.equal(p.props.loading,"lazy");}
});
test("premium layout keeps the desktop hero top-aligned, mobile choices compact and original contrast explicit",()=>{
 const css=readFileSync(new URL("../../src/site-studio/commercial/business-home.css",import.meta.url),"utf8");
 assert.match(css,/\.bh-hero\{[^}]*align-items:start/);
 assert.match(css,/\.bh \.bh-goals\{grid-template-columns:repeat\(2,minmax\(0,1fr\)\)/);
 assert.match(css,/\.bh \.bh-demo-banner h2\{color:white;-webkit-text-fill-color:white\}/);
 assert.match(css,/\.bh \.bh-signin\{[^}]*min-height:44px/);
 assert.match(css,/\.bh \.bh-free summary\{min-height:44px/);
});

test("approved conversion-first hierarchy has minimal nav, immediate CTA, four benefits, visual featured cards, connected demo and comparison",()=>{
 const rows=featuredModel.FEATURED_TEMPLATE_CATALOGUE.map(c=>({package_id:c.packageId,package_version:c.packageVersion,schema_version:c.schemaVersion,is_active:true}));
 const tree=harness(false,true,true,rows)(),all=nodes(tree),at=cls=>all.findIndex(n=>n.props.className===cls);
 const nav=all.find(n=>n.type==="nav");
 assert.deepEqual(nodes(nav).filter(n=>n.type==="a").map(n=>n.props.href),["/","/login"]);
 assert.ok(at("bh-hero")<at("bh-value")&&at("bh-value")<at("bh-featured")&&at("bh-featured")<at("bh-interactive")&&at("bh-interactive")<at("bh-difference"));
 assert.ok(at("bh-primary bh-main-cta")<at("bh-goals"));
 assert.equal(nodes(all[at("bh-value-panel")]).filter(n=>n.props.className?.startsWith("bh-value-item")).length,4);
 assert.equal(all.filter(n=>n.props.className==="bh-featured-cover").length,2);
 assert.equal(nodes(all[at("bh-demo-pair")]).filter(n=>["bh-public-preview","bh-demo-dashboard"].includes(n.props.className)).length,2);
 assert.match(words(all[at("bh-difference")]),/A basic static website/);
});

test("instant understanding copy has four concise benefits, short hero and explicit commercial disclosures",()=>{
 const tree=harness()(),all=nodes(tree);
 const lead=all.find(n=>n.props.className==="bh-lead");
 assert.equal(words(lead),"Go online. Connect with customers. Stay in control.");
 const benefits=nodes(all.find(n=>n.props.className==="bh-value-panel")).filter(n=>n.props.className?.startsWith("bh-value-item"));
 assert.equal(benefits.length,4);
 for(const item of benefits){
  assert.ok(words(nodes(item).find(n=>n.type==="h3")).split(/\s+/).length<=3);
  assert.ok(words(nodes(item).find(n=>n.type==="p")).split(/\s+/).length<=7);
 }
 const terms=all.find(n=>n.props.className==="bh-access-important");
 assert.equal(terms.type,"ul");assert.equal(nodes(terms).filter(n=>n.type==="li").length,3);
 assert.match(words(terms),/public website pauses unless you purchase publishing access/);
 assert.match(words(terms),/saved draft remains available/);
 assert.match(words(terms),/No automatic renewal/);
});

test("compact demo groups all existing controls and keeps all customer detail fields and disclosures",()=>{
 const render=harness();let tree=render(),all=nodes(tree);
 const controls=all.find(n=>n.props.className==="bh-demo-controls");
 assert.ok(controls);
 assert.equal(nodes(controls).filter(n=>n.type==="button").length,5);
 assert.equal(nodes(controls).filter(n=>n.props["aria-pressed"]===true).length,2);
 click(render,"I teach or coach");click(render,"Try a course enquiry");tree=click(render,"View customer details");
 const details=nodes(tree).find(n=>n.props.className==="bh-demo-detail-list");
 assert.deepEqual(nodes(details).filter(n=>n.type==="dt").map(words),["Name","Email","Interested in","Message"]);
 assert.match(words(details),/priya@example.com/);
 assert.equal(nodes(tree).filter(n=>n.type==="a"&&n.props.href.startsWith("/signup?")).length,4);
});

test("final sample contact precedes the catalogue and retains public demo state without external submission",()=>{
 const render=harness(),all=nodes(render());
 assert.ok(all.findIndex(n=>n.props.className==="bh-demo-action")<all.findIndex(n=>n.props.className==="bh-collection-head"));
 const footer=all.find(n=>n.type==="footer");
 assert.match(words(footer),/BringMyWeb\./);
 for(const label of ["Try a WhatsApp enquiry","Try a course enquiry"]){
  if(label.includes("course"))click(render,"I teach or coach");
  assert.match(words(status(click(render,label))),/Nothing was sent in this sample/);
 }
});
