import {createTestingR2Backend} from "./supabase-adapter.ts";
const owner="11111111-1111-4111-8111-111111111111",project="22222222-2222-4222-8222-222222222222",asset="ast_example123";
function eq(a:unknown,b:unknown){if(JSON.stringify(a)!==JSON.stringify(b))throw Error(JSON.stringify({actual:a,expected:b}));}
function fixture(value:unknown,status=200){
 const calls:{url:string;init:RequestInit}[]=[];
 const backend=createTestingR2Backend({publicKey:"public-fixture",serviceKey:"service-fixture",fetcher:async(input,init)=>{calls.push({url:String(input),init:init??{}});return new Response(JSON.stringify(value),{status});}});
 return {backend,calls};
}
Deno.test("authentication uses caller token and never the service key",async()=>{const {backend,calls}=fixture({id:owner});eq(await backend.verifiedOwner("aaa.bbb.ccc"),owner);eq(calls[0].url,"https://vctyqqzedytovfsayqae.supabase.co/auth/v1/user");eq(new Headers(calls[0].init.headers).get("authorization"),"Bearer aaa.bbb.ccc");eq(new Headers(calls[0].init.headers).get("apikey"),"public-fixture");eq(calls[0].init.redirect,"error");});
Deno.test("malformed credentials never trigger network request",async()=>{const {backend,calls}=fixture({id:owner});eq(await backend.verifiedOwner("invalid"),null);eq(calls.length,0);});
Deno.test("anonymous session is not eligible",async()=>{const {backend}=fixture({id:owner,is_anonymous:true});eq(await backend.verifiedOwner("aaa.bbb.ccc"),null);});
Deno.test("quota reservation uses isolated service RPC and exact parameters",async()=>{const {backend,calls}=fixture(true);eq(await backend.reserve({ownerId:owner,projectId:project,assetId:asset,bytes:100}),true);eq(calls[0].url,"https://vctyqqzedytovfsayqae.supabase.co/rest/v1/rpc/reserve_site_r2_upload");eq(new Headers(calls[0].init.headers).get("authorization"),"Bearer service-fixture");eq(JSON.parse(String(calls[0].init.body)),{p_owner_user_id:owner,p_project_id:project,p_asset_id:asset,p_bytes:100});});
Deno.test("ambiguous RPC response never permits upload",async()=>{const {backend}=fixture("true");eq(await backend.reserve({ownerId:owner,projectId:project,assetId:asset,bytes:100}),false);});
Deno.test("metadata rejects incorrect state, size and duplicate rows",async()=>{for(const rows of [[{state:"reserved",bytes:100}],[{state:"stored",bytes:3145729}],[{state:"stored",bytes:0}],[{state:"stored",bytes:100},{state:"stored",bytes:100}]]){eq(await fixture(rows).backend.lookup(project,asset),null);}eq(await fixture([{state:"stored",bytes:100}]).backend.lookup(project,asset),{state:"stored",bytes:100});});
Deno.test("backend error propagates without a retry",async()=>{const {backend,calls}=fixture({},503);let failed=false;try{await backend.reserveRead();}catch{failed=true;}eq(failed,true);eq(calls.length,1);});
Deno.test("cleanup finalization binds exact claim token",async()=>{const {backend,calls}=fixture(true);eq(await backend.finalize(project,asset,owner),true);eq(JSON.parse(String(calls[0].init.body)),{p_project_id:project,p_asset_id:asset,p_claim:owner});});
