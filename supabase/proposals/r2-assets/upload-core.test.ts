import { storeSiteImage, type UploadDependencies } from "./upload-core.ts";
const owner = "11111111-1111-4111-8111-111111111111";
const project = "22222222-2222-4222-8222-222222222222";
const input = {projectId:project,assetId:"ast_example123",mime:"image/jpeg",bytes:new Uint8Array([255,216,255,0])};
function fixture(overrides:Partial<UploadDependencies>={}) {
  const calls:string[]=[];
  const deps:UploadDependencies={
    enabled:true,
    async verifiedOwner(){calls.push("auth");return owner;},
    async reserve(args){calls.push("reserve");if(args.ownerId!==owner||args.bytes!==4)throw Error("incorrect reservation");return true;},
    async putOnce(key){calls.push("put");if(key!==project+"/ast_example123")throw Error("incorrect key");return true;},
    async recordReceipt(){calls.push("mark");return "stored";},
    ...overrides
  };
  return {deps,calls};
}
function equal(actual:unknown,expected:unknown){if(JSON.stringify(actual)!==JSON.stringify(expected))throw Error(JSON.stringify({actual,expected}));}
Deno.test("disabled release never authenticates or writes",async()=>{const {deps,calls}=fixture({enabled:false});equal((await storeSiteImage(input,deps)).status,503);equal(calls,[]);});
Deno.test("missing session never reaches quota or storage",async()=>{const {deps,calls}=fixture({verifiedOwner:async()=>null});equal((await storeSiteImage(input,deps)).status,401);equal(calls,[]);});
Deno.test("forged image rejected before reservation",async()=>{const {deps,calls}=fixture();equal((await storeSiteImage({...input,bytes:new Uint8Array([1,2,3])},deps)).status,415);equal(calls,["auth"]);});
Deno.test("denied quota never writes",async()=>{const {deps,calls}=fixture({reserve:async()=>false});equal((await storeSiteImage(input,deps)).status,409);equal(calls,["auth"]);});
Deno.test("success reserves first and confirms storage last",async()=>{const {deps,calls}=fixture();equal((await storeSiteImage(input,deps)).status,201);equal(calls,["auth","reserve","put","mark"]);});
Deno.test("ambiguous PUT never retries or confirms",async()=>{let attempts=0;const {deps,calls}=fixture({putOnce:async()=>{attempts++;throw Error("timeout");}});equal((await storeSiteImage(input,deps)).code,"upload_reconciliation_required");equal(attempts,1);equal(calls,["auth","reserve"]);});
Deno.test("failed finalization requires reconciliation",async()=>{const {deps,calls}=fixture({recordReceipt:async()=>null});equal((await storeSiteImage(input,deps)).code,"upload_reconciliation_required");equal(calls,["auth","reserve","put"]);});

Deno.test("confirmed PUT during deletion never reports success",async()=>{const {deps,calls}=fixture({recordReceipt:async()=> "cleanup_pending"});equal((await storeSiteImage(input,deps)).code,"upload_cleanup_pending");equal(calls,["auth","reserve","put"]);});
