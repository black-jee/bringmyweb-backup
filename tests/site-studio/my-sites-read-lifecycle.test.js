import test from "node:test";
import assert from "node:assert/strict";
import {createLatestSiteRead,mapSiteReads,withSitePreviewDeadline,workspaceHistoryProject,siteListSummary} from "../../src/site-studio/refresh/my-sites-read-lifecycle.js";
test("superseded website list reads cannot commit or clear newer loading state",()=>{
 const scope=createLatestSiteRead(),a=scope.begin(),b=scope.begin();
 assert.equal(a.controller.signal.aborted,true);assert.equal(a.isCurrent(),false);assert.equal(a.finish(),false);
 assert.equal(b.isCurrent(),true);assert.equal(b.finish(),true);
 const c=scope.begin();scope.close();assert.equal(c.controller.signal.aborted,true);assert.equal(c.finish(),false);
});
test("website enquiry reads are bounded, ordered and stop on cancellation",async()=>{
 const controller=new AbortController();let active=0,max=0;
 const values=await mapSiteReads(Array.from({length:17},(_,i)=>i),4,controller.signal,async n=>{active++;max=Math.max(max,active);await new Promise(r=>setTimeout(r,2));active--;return n*2;});
 assert.equal(max,4);assert.deepEqual(values,Array.from({length:17},(_,i)=>i*2));
 let calls=0;await assert.rejects(mapSiteReads([1,2,3,4,5],2,controller.signal,async n=>{calls++;controller.abort();return n;}),/expired/);assert.equal(calls,1);
});
test("preview deadline rejects stalled requests without converting them into success",async()=>{
 assert.equal(await withSitePreviewDeadline(()=>Promise.resolve("saved"),50),"saved");
 await assert.rejects(withSitePreviewDeadline(()=>new Promise(()=>{}),5),/too long/);
 await assert.rejects(withSitePreviewDeadline(()=>Promise.reject(new Error("denied")),50),/denied/);
});

test("workspace history binds the inbox to its selected website rather than a previously edited draft",()=>{
 assert.equal(workspaceHistoryProject("inbox","draft-A","inbox-B"),"inbox-B");
 assert.equal(workspaceHistoryProject("inbox","draft-A",null),null);
 assert.equal(workspaceHistoryProject("editor-mode","draft-A","inbox-B"),"draft-A");
 assert.equal(workspaceHistoryProject("publish-plans",null,"inbox-B"),null);
});

test("a failed website list is not presented as a new customer empty state",()=>{
 assert.equal(siteListSummary(0,true),"Your website list could not be loaded.");
 assert.equal(siteListSummary(0,false),"Your online presence starts here.");
 assert.equal(siteListSummary(1,false),"1 website");
 assert.equal(siteListSummary(3,false),"3 websites");
});
