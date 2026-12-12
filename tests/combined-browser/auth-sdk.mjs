// Actual application entry and real locked Supabase SDK. Synthetic HTTP only.
import assert from "node:assert/strict";
import {mkdir} from "node:fs/promises";
import {chromium} from "playwright";
const origin="http://127.0.0.1:4178",host="vctyqqzedytovfsayqae.supabase.co";
const actor="10000000-0000-4000-8000-000000000001";
const user={id:actor,aud:"authenticated",role:"authenticated",email:"fixture@example.test",email_confirmed_at:"2026-01-01T00:00:00Z",created_at:"2026-01-01T00:00:00Z",app_metadata:{provider:"email",providers:["email"]},user_metadata:{display_name:"Fixture customer"},identities:[]};
const exp=Math.floor(Date.now()/1000)+3600;
const jwt=(id)=>[Buffer.from(JSON.stringify({alg:"HS256",typ:"JWT"})).toString("base64url"),Buffer.from(JSON.stringify({sub:id,aud:"authenticated",role:"authenticated",aal:"aal1",exp})).toString("base64url"),"synthetic-not-signed"].join(".");
const otherActor="10000000-0000-4000-8000-000000000002",otherUser={...user,id:otherActor,email:"other-fixture@example.test"};
const token=jwt(actor),other=jwt(otherActor);
const session={access_token:token,refresh_token:"fixture-refresh",token_type:"bearer",expires_in:3600,expires_at:exp,user};
const recovery="#"+new URLSearchParams({access_token:token,refresh_token:session.refresh_token,expires_in:"3600",expires_at:String(exp),token_type:"bearer",type:"recovery"});
const storageKey="sb-vctyqqzedytovfsayqae-auth-token";
const browser=await chromium.launch({headless:true});
await mkdir("artifacts/combined-auth",{recursive:true});
const viewports=[[320,700],[360,800],[390,844],[412,915],[768,1024],[1024,600],[1280,800],[1440,900],[1920,1080],[844,390]];
const cases=[];
try{
for(const [width,height] of viewports){
 const label=width+"x"+height;
 async function run(name,body,{seed=null,delayUser=false,rejectCallback=false,allowPasswordUpdate=false}={}){
  const ctx=await browser.newContext({viewport:{width,height},serviceWorkers:"block",reducedMotion:"reduce"});
  const requests=[],unexpected=[],errors=[];let userPending=false,release;
  const hold=new Promise(resolve=>{release=resolve;});
  try{
   if(seed)await ctx.addInitScript(({key,value})=>{if(!localStorage.getItem(key))localStorage.setItem(key,JSON.stringify(value));},{key:storageKey,value:seed});
   await ctx.route("**/*",async route=>{
    const q=route.request(),u=new URL(q.url()),method=q.method();
    if(u.origin===origin&&["GET","HEAD"].includes(method))return route.continue();
    if(u.hostname!==host){if(["image","font","stylesheet"].includes(q.resourceType()))return route.abort();unexpected.push(method+" "+u.origin+u.pathname);return route.abort();}
    const headers={"access-control-allow-origin":"*","access-control-allow-methods":"GET,POST,PUT,DELETE,OPTIONS","access-control-allow-headers":q.headers()["access-control-request-headers"]||"authorization,apikey,x-client-info,content-type","content-type":"application/json"};
    if(method==="OPTIONS")return route.fulfill({status:204,headers});
    const path=u.pathname;
    const bearer=q.headers().authorization,identity=bearer==="Bearer "+token?"callback":bearer==="Bearer "+other?"foreign":null;
    requests.push({method,path,query:u.search,identity});
    const reply=(status,data)=>route.fulfill({status,headers,body:JSON.stringify(data)});
    if(path==="/auth/v1/user"&&method==="GET"){
     if(identity==="foreign")return reply(200,otherUser);
     if(identity!=="callback"){unexpected.push("unexpected synthetic user identity");return reply(401,{code:"bad_jwt",message:"Synthetic invalid user token"});}
     if(delayUser){userPending=true;await hold;}
     if(rejectCallback)return reply(401,{code:"bad_jwt",message:"Synthetic invalid recovery token"});
     return reply(200,user);
    }
    if(path==="/auth/v1/user"&&method==="PUT"){
     if(!allowPasswordUpdate||identity!=="callback"){unexpected.push("unexpected synthetic password update");return reply(403,{code:"42501",message:"Synthetic forbidden password update"});}
     assert.deepEqual(q.postDataJSON(),{password:"FixtureNewPassword123!"});
     return reply(200,user);
    }
    if(path==="/auth/v1/recover"&&method==="POST")return reply(200,{});
    if(path==="/auth/v1/signup"&&method==="POST")return reply(200,user);
    if(path==="/auth/v1/token"&&method==="POST")return reply(400,{code:"invalid_credentials",message:"Synthetic invalid credentials",error_description:"Synthetic invalid credentials"});
    if(path==="/auth/v1/logout"&&method==="POST")return reply(200,{});
    if(path==="/auth/v1/authorize"&&method==="GET")return route.fulfill({status:200,contentType:"text/html",body:"<h1>Intercepted OAuth initiation</h1>"});
    unexpected.push(method+" "+path);return route.abort();
   });
   const page=await ctx.newPage();page.on("pageerror",e=>errors.push(e.message));
   const check=async suffix=>{
    assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+2),"horizontal overflow "+name+" "+label);
    assert.equal(await page.locator(".public-entry-error").count(),0);
    await page.screenshot({path:"artifacts/combined-auth/"+name+"-"+label+(suffix||"")+".png",fullPage:true,animations:"disabled"});
   };
   await body({page,requests,check,release,waiting:()=>userPending});
   assert.deepEqual(errors,[]);assert.deepEqual(unexpected,[]);
   cases.push(name+" "+label);console.log("PASS actual SDK",name,label);
  }finally{release();await ctx.close();}
 }
 await run("signin-rejection",async({page,requests,check})=>{
  await page.goto(origin+"/login?next="+encodeURIComponent("/studio/billing"));
  await page.getByRole("heading",{name:"Welcome back."}).waitFor();
  assert.equal(new URL(await page.getByRole("link",{name:"Create account",exact:true}).getAttribute("href"),origin).searchParams.get("next"),"/studio/billing");
  await page.locator("#email").fill(user.email);await page.locator("#password").fill("FixturePassword123!");
  await page.getByRole("button",{name:"Sign in",exact:true}).click();
  await page.getByRole("alert").filter({hasText:"Synthetic invalid credentials"}).waitFor();
  assert.equal(requests.filter(x=>x.path==="/auth/v1/token").length,1);
  await check();
 });
 await run("signup-confirmation",async({page,requests,check})=>{
  await page.goto(origin+"/signup");await page.getByRole("heading",{name:"Create your workspace."}).waitFor();
  await page.locator("#display-name").fill("Fixture customer");await page.locator("#email").fill(user.email);
  await page.locator("#password").fill("FixturePassword123!");await page.locator("#confirm-password").fill("DifferentPassword123!");
  await page.getByRole("button",{name:"Create account",exact:true}).click();
  await page.getByRole("alert").filter({hasText:"Your password and confirmation do not match."}).waitFor();
  assert.equal(requests.filter(x=>x.path==="/auth/v1/signup").length,0);
  await page.locator("#confirm-password").fill("FixturePassword123!");
  await page.getByRole("button",{name:"Create account",exact:true}).click();
  await page.getByRole("status").filter({hasText:"Check your email for a confirmation link"}).waitFor();
  assert.equal(requests.filter(x=>x.path==="/auth/v1/signup").length,1);
  assert.equal(new URLSearchParams(requests.find(x=>x.path==="/auth/v1/signup").query).get("redirect_to"),origin+"/studio");await check();
 });
 await run("forgot-neutral",async({page,requests,check})=>{
  await page.goto(origin+"/forgot-password");await page.locator("#email").fill(user.email);
  await page.getByRole("button",{name:"Send reset link",exact:true}).click();
  await page.getByRole("status").filter({hasText:"If an account exists for this email"}).waitFor();
  assert.equal(requests.filter(x=>x.path==="/auth/v1/recover").length,1);
  assert.equal(new URLSearchParams(requests.find(x=>x.path==="/auth/v1/recover").query).get("redirect_to"),origin+"/studio");await check();
 });
 await run("marker-only",async({page,requests,check})=>{
  await page.goto(origin+"/reset-password?type=recovery");
  await page.getByText("This password reset link is invalid or has expired.",{exact:false}).waitFor();
  assert.equal(await page.getByRole("button",{name:"Update password",exact:true}).count(),0);
  assert.equal(requests.filter(x=>x.method==="PUT").length,0);await check();
 },{seed:{...session,access_token:other,user:otherUser}});
 await run("failed-callback-with-foreign-cache",async({page,requests,check})=>{
  await page.goto(origin+"/studio"+recovery);
  await page.getByText("This password reset link is invalid or has expired.",{exact:false}).waitFor();
  assert.equal(await page.getByRole("button",{name:"Update password",exact:true}).count(),0);
  assert.ok(requests.some(x=>x.path==="/auth/v1/user"&&x.method==="GET"&&x.identity==="callback"));
  assert.equal(requests.filter(x=>x.method==="PUT").length,0);
  await check();
 },{seed:{...session,access_token:other,user:otherUser},rejectCallback:true});
 await run("expired-callback",async({page,requests,check})=>{
  await page.goto(origin+"/reset-password?type=recovery&error=access_denied&error_code=otp_expired&error_description=Fixture%20expired");
  await page.getByText("This password reset link is invalid or has expired.",{exact:false}).waitFor();
  assert.equal(await page.getByRole("button",{name:"Update password",exact:true}).count(),0);
  await page.waitForFunction(()=>!location.search.includes("error_code"));
  assert.equal(requests.filter(x=>x.method==="PUT").length,0);await check();
 });
 await run("delayed-recovery",async({page,requests,check,release,waiting})=>{
  await page.goto(origin+"/studio"+recovery,{waitUntil:"domcontentloaded"});
  for(let i=0;i<100&&!waiting();i++)await new Promise(resolve=>setTimeout(resolve,50));
  assert.ok(waiting(),"real SDK never requested callback user");
  assert.equal(await page.getByRole("button",{name:"Update password",exact:true}).count(),0);
  release();
  await page.getByRole("button",{name:"Update password",exact:true}).waitFor();
  await page.locator("#password").fill("FixtureNewPassword123!");
  await page.locator("#confirm-password").fill("FixtureNewPassword123!");
  await page.getByRole("button",{name:"Update password",exact:true}).click();
  await page.getByRole("status").filter({hasText:"Your password has been updated."}).waitFor();
  assert.equal(requests.filter(x=>x.path==="/auth/v1/user"&&x.method==="PUT"&&x.identity==="callback").length,1);
  assert.ok(!page.url().includes("access_token="),"callback credential remains in URL");
  // The mounted auth form persists the sanitized return path, not callback credentials.
  assert.equal(await page.evaluate(()=>sessionStorage.getItem("company001:site-studio-auth-return-to")),"/studio");
  await check();
 },{delayUser:true,allowPasswordUpdate:true});
 await run("google-initiation",async({page,requests})=>{
  await page.goto(origin+"/login?next="+encodeURIComponent("/studio?page=templates"));
  await page.getByRole("heading",{name:"Welcome back."}).waitFor();
  assert.equal(await page.evaluate(()=>sessionStorage.getItem("company001:site-studio-auth-return-to")),"/studio?page=templates");
  await page.getByRole("button",{name:"Continue with Google",exact:true}).click();
  await page.getByRole("heading",{name:"Intercepted OAuth initiation"}).waitFor();
  const matches=requests.filter(x=>x.path==="/auth/v1/authorize");
  assert.equal(matches.length,1);const query=new URLSearchParams(matches[0].query);
  assert.equal(query.get("provider"),"google");assert.equal(query.get("redirect_to"),origin+"/studio");assert.equal(query.get("prompt"),"select_account");
 });
}
console.log("AUTH-SDK scoped cases completed:",cases.length);
}finally{await browser.close();}
