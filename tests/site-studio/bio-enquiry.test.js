import test from "node:test";
import assert from "node:assert/strict";
import {buildBioEnquiry} from "../../src/site-studio/packages/bio-studio/enquiry.js";
test("BioStudio enquiry payload uses only the established contact and message fields",()=>{assert.deepEqual(buildBioEnquiry({name:" A ",phone:"9876543210",message:"Product enquiry",project_id:"forged",owner_user_id:"forged"}),{sender_name:"A",sender_email:"",sender_phone:"9876543210",message:"Product enquiry"});});
test("BioStudio rejects missing or invalid contact and oversized content",()=>{for(const values of [{name:"A",message:"Hi"},{name:"A",email:"wrong",message:"Hi"},{name:"A",phone:"123",message:"Hi"},{name:"A",phone:"9876543210",message:"x".repeat(4001)}])assert.throws(()=>buildBioEnquiry(values));});

import {readFile} from "node:fs/promises";
test("BioStudio public form cannot render in preview or with closed enquiry gate",async()=>{
 const template=await readFile(new URL("../../src/site-studio/packages/bio-studio/Template.jsx",import.meta.url),"utf8");
 assert.ok(template.includes('!preview&&import.meta.env.VITE_SITE_PUBLIC_ENQUIRIES_ENABLED==="true"&&typeof onSubmitEnquiry==="function"'));
 const app=await readFile(new URL("../../src/site-studio/SiteStudioPublicApp.jsx",import.meta.url),"utf8");
 assert.ok(app.includes('onSubmitEnquiry={PUBLIC_ENQUIRIES_ENABLED ? submitEnquiry : undefined}'));
});
