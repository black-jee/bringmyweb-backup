import test from "node:test";
import assert from "node:assert/strict";
import {skillFormPayload} from "../../src/site-studio/packages/skillbridge-education/flow-form.js";
const base={name:"Sample visitor",message:"Course details please"};
const emailOnly={showEmail:true,showPhone:false};
const both={showEmail:true,showPhone:true};
test("rejects a dotless email before the enquiry RPC or local preview reports success",()=>{
 assert.throws(()=>skillFormPayload({...base,email:"visitor@example"},emailOnly),/valid email address/);
});
test("rejects malformed supplied email even with a valid phone",()=>{
 for(const email of ["visitor@@example.com","visitor @example.com","visitor@example.","@example.com"]){
  assert.throws(()=>skillFormPayload({...base,email,phone:"9876543210"},both),/valid email address/);
 }
});
test("preserves valid trimmed email and plus addressing",()=>{
 assert.equal(skillFormPayload({...base,email:" visitor+course@example.co.in "},emailOnly).sender_email,"visitor+course@example.co.in");
});
test("allows a phone-only response with both fields visible",()=>{
 assert.equal(skillFormPayload({...base,phone:"9876543210"},both).sender_email,"");
});
test("ignores hidden email and keeps required contact validation",()=>{
 assert.equal(skillFormPayload({...base,email:"bad",phone:"9876543210"},{showEmail:false,showPhone:true}).sender_email,"");
 assert.throws(()=>skillFormPayload(base,both),/email address or phone number/);
});
test("rejects email exceeding the backend length limit",()=>{
 assert.throws(()=>skillFormPayload({...base,email:"x".repeat(250)+"@example.com"},emailOnly),/valid email address/);
});
