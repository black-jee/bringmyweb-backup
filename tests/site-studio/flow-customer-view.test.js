import test from "node:test";
import assert from "node:assert/strict";
import {inspectCustomerDestination,checkCustomerLinks,checkBioCustomerContact,resolveCustomerPreviewDevice} from "../../src/site-studio/editor/flow-customer-view.js";
test("internal links resolve only within rendered IDs",()=>{assert.equal(inspectCustomerDestination("#sec_hero",["sec_hero"]).ok,true);assert.equal(inspectCustomerDestination("#sec_hidden",["sec_hero"]).ok,false);assert.equal(inspectCustomerDestination("#",[]).ok,false);});
test("HTTPS format only; unsafe or malformed values rejected",()=>{assert.equal(inspectCustomerDestination("https://example.com",[]).kind,"external");for(const x of ["javascript:alert(1)","http://example.com","https://user:pass@example.com","//example.com","",null,"https://example.com:99999","https://example.com\\evil"])assert.equal(inspectCustomerDestination(x,[]).ok,false);});
test("WhatsApp checks exact hostname and number format",()=>{assert.equal(inspectCustomerDestination("https://wa.me/919876543210?text=hello",[]).kind,"whatsapp");assert.equal(inspectCustomerDestination("https://wa.me/123",[]).ok,false);assert.equal(inspectCustomerDestination("https://wa.me.example.com/919876543210",[]).kind,"external");});
test("phone and email format checks",()=>{assert.equal(inspectCustomerDestination("tel:+919876543210",[]).ok,true);assert.equal(inspectCustomerDestination("tel:123",[]).ok,false);assert.equal(inspectCustomerDestination("mailto:a@example.com",[]).ok,true);assert.equal(inspectCustomerDestination("mailto:bad",[]).ok,false);});
test("reports preserve original data",()=>{const entries=[{labelText:"Explore",href:"#sec_products"},{labelText:"Contact",href:"#sec_hidden"}];const snapshot=JSON.stringify(entries);assert.equal(checkCustomerLinks(entries,["sec_products"]).filter(r=>r.ok).length,1);assert.equal(JSON.stringify(entries),snapshot);});
test("BioStudio uses existing WhatsApp normalizer and excludes hidden contacts",()=>{const contact={type:"contact_info",props:{whatsapp:"9876543210"}};assert.equal(checkBioCustomerContact({sections:[contact]}).destination,"919876543210");assert.equal(checkBioCustomerContact({sections:[{...contact,enabled:false}]}).ok,false);});

test("automatic Customer View follows the viewport and explicit device overrides it",()=>{
 assert.equal(resolveCustomerPreviewDevice("auto",true),"mobile");
 assert.equal(resolveCustomerPreviewDevice("auto",false),"desktop");
 assert.equal(resolveCustomerPreviewDevice("desktop",true),"desktop");
 assert.equal(resolveCustomerPreviewDevice("mobile",false),"mobile");
 assert.equal(resolveCustomerPreviewDevice(undefined,true),"desktop");
});
