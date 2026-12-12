import test from "node:test";
import assert from "node:assert/strict";
import {getSafeSiteStudioReturnTo,getSiteStudioAuthReturnTo,getSiteStudioReturnToFromSearch} from "../../src/site-studio/auth/auth-routing.js";
const origin="https://example.test";
const invalid=["/studio?code=fixture","/studio#access_token=fixture&refresh_token=fixture","/studio?token_hash=fixture&type=recovery","/studio?type=recovery","/studio?error=access_denied","/studio?%61ccess_token=fixture"];
test("stored return destinations reject authentication callback parameters",()=>{
 for(const path of invalid) assert.equal(getSafeSiteStudioReturnTo(path,origin),"/studio",path);
});
test("explicit next destinations reject the same callback parameters",()=>{
 for(const path of invalid){
  const search="?next="+encodeURIComponent(path);
  assert.equal(getSiteStudioAuthReturnTo({pathname:"/login",search,origin}),"/studio",path);
  assert.equal(getSiteStudioReturnToFromSearch(search,origin),"/studio",path);
 }
});
test("ordinary workspace navigation retains path, query and anchor",()=>{
 const path="/studio?page=template-preview&template=tpl_skillbridge_education_v1#content";
 assert.equal(getSafeSiteStudioReturnTo(path,origin),path);
 assert.equal(getSiteStudioAuthReturnTo({pathname:"/login",search:"?next="+encodeURIComponent(path),origin}),path);
 assert.equal(getSiteStudioAuthReturnTo({pathname:"/studio",search:"?page=billing",origin}),"/studio?page=billing");
});
test("external, non-workspace and traversal destinations remain rejected",()=>{
 for(const path of ["//evil.test/","https://evil.test/","/account","/studio/../account","/studio-evil","/\\evil.test/"]) assert.equal(getSafeSiteStudioReturnTo(path,origin),"/studio");
});
