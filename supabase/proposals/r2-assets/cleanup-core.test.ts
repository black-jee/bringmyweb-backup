import {cleanupSiteImage,type CleanupDependencies} from "./cleanup-core.ts";
const project="22222222-2222-4222-8222-222222222222",asset="ast_example123",key=project+"/"+asset;
function eq(a:unknown,b:unknown){if(JSON.stringify(a)!==JSON.stringify(b))throw Error(JSON.stringify({actual:a,expected:b}));}
function fixture(overrides:Partial<CleanupDependencies>={}){
 const calls:string[]=[];
 const deps:CleanupDependencies={enabled:true,async claim(p,a){eq([p,a],[project,asset]);calls.push("claim");return "claim-1";},async deleteOnce(k){eq(k,key);calls.push("delete");},async reserveRead(){calls.push("reserve");return true;},async headOnce(k){eq(k,key);calls.push("head");return null;},async finalize(p,a,c){eq([p,a,c],[project,asset,"claim-1"]);calls.push("finalize");return true;},...overrides};
 return {deps,calls};
}
Deno.test("disabled cleanup does nothing",async()=>{const {deps,calls}=fixture({enabled:false});eq((await cleanupSiteImage(project,asset,deps)).status,503);eq(calls,[]);});
Deno.test("invalid key rejected before claim",async()=>{const {deps,calls}=fixture();eq((await cleanupSiteImage(project,"../secret",deps)).status,400);eq(calls,[]);});
Deno.test("missing claim never deletes",async()=>{const {deps,calls}=fixture({claim:async()=>null});eq((await cleanupSiteImage(project,asset,deps)).status,409);eq(calls,[]);});
Deno.test("success requires absence and exact claim finalization",async()=>{const {deps,calls}=fixture();eq((await cleanupSiteImage(project,asset,deps)).status,200);eq(calls,["claim","delete","reserve","head","finalize"]);});
Deno.test("verification budget exhaustion retains reservation",async()=>{const {deps,calls}=fixture({reserveRead:async()=>false});eq((await cleanupSiteImage(project,asset,deps)).status,429);eq(calls,["claim","delete"]);});
Deno.test("present object cannot release quota",async()=>{const {deps,calls}=fixture({headOnce:async()=>({size:4})});eq((await cleanupSiteImage(project,asset,deps)).status,503);eq(calls,["claim","delete","reserve"]);});
Deno.test("ambiguous delete never retries or finalizes",async()=>{let attempts=0;const {deps,calls}=fixture({deleteOnce:async()=>{attempts++;throw Error("timeout");}});eq((await cleanupSiteImage(project,asset,deps)).status,503);eq(attempts,1);eq(calls,["claim"]);});
Deno.test("failed claim finalization cannot report success",async()=>{const {deps,calls}=fixture({finalize:async()=>false});eq((await cleanupSiteImage(project,asset,deps)).status,503);eq(calls,["claim","delete","reserve","head"]);});
