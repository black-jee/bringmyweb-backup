import test from 'node:test';
import assert from 'node:assert/strict';
import {API,PREVIEW,permitRequest,TEMPLATE_IDS} from './preview-authenticated-policy.mjs';
test('exact four distinct launch IDs',()=>assert.equal(new Set(TEMPLATE_IDS).size,4));
test('allow only pinned Preview static loads and narrow Testing001 reads',()=>{
 for(const [m,u] of [['GET',PREVIEW+'/studio/templates'],['POST',API+'/auth/v1/token?grant_type=password'],['POST',API+'/auth/v1/token?grant_type=refresh_token'],['GET',API+'/auth/v1/user'],['GET',API+'/rest/v1/site_projects?select=id'],['POST',API+'/rest/v1/rpc/get_my_site_billing_statuses']])assert.equal(permitRequest(m,u),true);
});
test('all payment, publication, signup, upload and mutation requests blocked',()=>{
 for(const [m,u] of [['POST',API+'/auth/v1/signup'],['POST',API+'/rest/v1/rpc/create_site_draft'],['POST',API+'/rest/v1/rpc/save_site_draft'],['POST',API+'/rest/v1/rpc/start_site_free_trial'],['POST',API+'/rest/v1/rpc/publish_site_version'],['POST',API+'/functions/v1/create-site-live-publishing-order'],['PUT',API+'/storage/v1/object/test'],['GET',API+'/rest/v1/private_table'],['DELETE',API+'/rest/v1/site_projects'],['POST',PREVIEW+'/api/checkout']])assert.equal(permitRequest(m,u),false);
});
test('reject Production and foreign hosts, misleading suffixes and URLs',()=>{
 for(const u of ['https://bringmyweb-backup-e80w7e67n-black-jee.vercel.app','https://gttcbcmwibafbvkebhhh.supabase.co/rest/v1/site_projects','https://api.razorpay.com/v1/orders',PREVIEW+'.evil.invalid','https://example.invalid','https://vctyqqzedytovfsayqae.supabase.co.evil.invalid','not a URL'])assert.equal(permitRequest('GET',u),false);
});
