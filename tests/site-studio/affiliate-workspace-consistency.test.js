import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
const read=p=>readFileSync(new URL("../../"+p,import.meta.url),"utf8");
test("affiliate uses authenticated shared workspace shell and history rather than a standalone page",()=>{
 const app=read("src/site-studio/SiteStudioApp.jsx"),workspace=read("src/site-studio/SiteStudioWorkspace.jsx");
 assert.doesNotMatch(app,/<main><a href="\/studio">Back to workspace/);
 assert.match(workspace,/screen === "affiliate" && AFFILIATE_ENABLED\) return <StudioRefreshShell[^>]*activeScreen="affiliate"/);
 assert.match(workspace,/requested === "affiliate" \? \(AFFILIATE_ENABLED \? "affiliate" : "sites"\)/);
 assert.match(workspace,/next === "affiliate" && !AFFILIATE_ENABLED/);
 assert.doesNotMatch(workspace,/window\.location\.assign\("\/studio\?page=affiliate"\)/);
 assert.match(workspace,/\.\.\.\(AFFILIATE_ENABLED \? \["affiliate"\] : \[\]\)/);
});
test("affiliate appearance consumes canonical tokens instead of a parallel palette",()=>{
 const css=read("src/site-studio/affiliate/affiliate-dashboard.css");
 assert.match(css,/@import "\.\.\/reconstruction\/design-tokens\.css"/);
 for(const token of ["--bmw-text","--bmw-primary-hover","--bmw-radius-card","--bmw-radius-control","--bmw-heading","--bmw-body","--bmw-shadow","--bmw-mesh"])assert.ok(css.includes("var("+token+")"),token);
 assert.doesNotMatch(css,/#(?:[a-f\d]{3}|[a-f\d]{6})\b/i);
 assert.match(css,/min-height:44px/);
});
