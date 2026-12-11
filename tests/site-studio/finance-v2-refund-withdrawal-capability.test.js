import test from "node:test";
import assert from "node:assert/strict";
import {withdrawalPresentation as mode} from "../../src/site-studio/finance-v2/withdrawal-capability-model.js";
const settings={deployment:"preview",url:"https://vctyqqzedytovfsayqae.supabase.co",flag:"true"};
const cap=withdrawal_mode=>({target:"Testing001",mode:"test",payable:false,withdrawal_mode});
test("only verified database modes enable withdrawals",()=>{
 assert.equal(mode({...settings,capability:cap("legacy")}),"legacy");
 assert.equal(mode({...settings,capability:cap("net")}),"net");
 assert.equal(mode({...settings,capability:cap("paused")}),"paused");
 assert.equal(mode({...settings,capability:null}),"paused");
 assert.equal(mode({...settings,flag:"false",capability:cap("net")}),"paused");
 assert.equal(mode({...settings,capability:{...cap("legacy"),payable:true}}),"paused");
 assert.equal(mode({...settings,capability:{...cap("net"),target:"Production"}}),"paused");
 assert.equal(mode({...settings,deployment:"production",capability:cap("net")}),"legacy");
});
