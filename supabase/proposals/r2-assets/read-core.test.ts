import { readSiteImage, type ReadDependencies } from "./read-core.ts";
const project="22222222-2222-4222-8222-222222222222", asset="ast_example123";
const bytes=new Uint8Array([255,216,255,0]);
function eq(a:unknown,b:unknown){if(JSON.stringify(a)!==JSON.stringify(b))throw Error(JSON.stringify({actual:a,expected:b}));}
function fixture(overrides:Partial<ReadDependencies>={}){
 const calls:string[]=[];
 const deps:ReadDependencies={
  enabled:true,
  async authorize(){calls.push("auth");return true;},
  async lookup(){calls.push("lookup");return {state:"stored",bytes:4};},
  async reserveRead(){calls.push("reserve");return true;},
  async getOnce(key,maxBytes){calls.push("get");eq(key,project+"/"+asset);eq(maxBytes,4);return {bytes,mime:"image/jpeg"};},
  ...overrides
 };
 return {deps,calls};
}
Deno.test("disabled delivery performs no reads",async()=>{const {deps,calls}=fixture({enabled:false});eq((await readSiteImage(project,asset,deps)).status,503);eq(calls,[]);});
Deno.test("malformed reference rejected before authentication",async()=>{const {deps,calls}=fixture();eq((await readSiteImage(project,"../secret",deps)).status,400);eq(calls,[]);});
Deno.test("unauthorized visitor cannot inspect metadata",async()=>{const {deps,calls}=fixture({authorize:async()=>false});eq((await readSiteImage(project,asset,deps)).status,404);eq(calls,[]);});
Deno.test("reserved and quarantined objects never reach storage",async()=>{for(const state of ["reserved","quarantined"] as const){const {deps,calls}=fixture({lookup:async()=>({state,bytes:4})});eq((await readSiteImage(project,asset,deps)).status,404);eq(calls,["auth"]);}});
Deno.test("exhausted budget never issues GET",async()=>{const {deps,calls}=fixture({reserveRead:async()=>false});eq((await readSiteImage(project,asset,deps)).status,429);eq(calls,["auth","lookup"]);});
Deno.test("size mismatch cannot leak object",async()=>{const {deps}=fixture({getOnce:async()=>({bytes:new Uint8Array([255,216,255]),mime:"image/jpeg"})});eq((await readSiteImage(project,asset,deps)).status,404);});
Deno.test("forged MIME rejected",async()=>{const {deps}=fixture({getOnce:async()=>({bytes,mime:"image/png"})});eq((await readSiteImage(project,asset,deps)).status,415);});
Deno.test("revocation during retrieval blocks response",async()=>{let auth=0;const {deps}=fixture({authorize:async()=>++auth===1});eq((await readSiteImage(project,asset,deps)).status,404);eq(auth,2);});
Deno.test("valid image delivered with no-store and nosniff",async()=>{const {deps,calls}=fixture();const response=await readSiteImage(project,asset,deps);eq(response.status,200);eq(response.headers.get("content-type"),"image/jpeg");eq(response.headers.get("cache-control"),"private, no-store, max-age=0");eq(response.headers.get("x-content-type-options"),"nosniff");eq(Array.from(new Uint8Array(await response.arrayBuffer())),Array.from(bytes));eq(calls,["auth","lookup","reserve","get","auth"]);});
Deno.test("ambiguous GET never retries",async()=>{let attempts=0;const {deps}=fixture({getOnce:async()=>{attempts++;throw Error("timeout");}});eq((await readSiteImage(project,asset,deps)).status,503);eq(attempts,1);});
