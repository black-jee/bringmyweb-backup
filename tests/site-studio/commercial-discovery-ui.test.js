import test from "node:test";
import assert from "node:assert/strict";
import {readFile} from "node:fs/promises";
const source=path=>readFile(new URL("../../src/site-studio/"+path,import.meta.url),"utf8");
test("Public route uses interactive business homepage",async()=>{
 const app=await source("SiteStudioApp.jsx");
 assert.ok(app.includes('import("./commercial/BusinessHome.jsx")'));
 assert.ok(app.includes("<BusinessHome "));
});
test("Business discovery selects either launch template and resets simulated feedback",async()=>{
 const home=await source("commercial/BusinessHome.jsx");
 for(const token of ['chooseGoal(key)','Object.entries(businesses)','setEnquiry(false)','tpl_biostudio_v1','tpl_skillbridge_education_v1','BioStudio','My SkillBridge']) assert.ok(home.includes(token),token);
});
test("Device and palette demonstrations expose accessible state",async()=>{
 const home=await source("commercial/BusinessHome.jsx");
 for(const token of ["setMobile(true)","setMobile(false)","setTheme(i)","aria-pressed","--demo-accent"]) assert.ok(home.includes(token),token);
});
test("Homepage demo does not send real enquiries or request account data",async()=>{
 const home=await source("commercial/BusinessHome.jsx");
 assert.ok(home.includes("Nothing was sent in this sample."));
 assert.ok(home.includes("setEnquiry(true)"));
 assert.doesNotMatch(home,/fetch\s*\(|supabase\.|wa\.me/);
 assert.ok(home.includes('"/signup?next="+encodeURIComponent('));
 assert.ok(home.includes('href={startHref(goal)}'));
 assert.doesNotMatch(home,/<form\b|\.rpc\(|\.functions\.invoke\(/);
});
test("Homepage demo styles support mobile and reduced motion",async()=>{
 const css=await source("commercial/business-home.css");
 for(const token of [".bh-demo-site.is-mobile","prefers-reduced-motion:reduce",".bh-demo-stage","focus-visible"]) assert.ok(css.includes(token),token);
});
test("Both customer collections import shared design without removing website actions",async()=>{
 const [site,template,css]=await Promise.all([source("refresh/StudioSiteCard.jsx"),source("refresh/StudioTemplateCard.jsx"),source("reconstruction/collection-cards.css")]);
 for(const card of [site,template]) assert.ok(card.includes('import "../reconstruction/collection-cards.css";'));
 for(const action of ["onEdit(site)","onPreview(site)","onRename(site)","onOpenEnquiries(site)","onUnpublish(site)","onCopyLink(site.slug)"]) assert.ok(site.includes(action),action);
 for(const token of [".bmw-library-edit",".bmw-template-use","focus-visible","min-height:44px"]) assert.ok(css.includes(token),token);
});
