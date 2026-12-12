import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
const source=readFileSync(new URL("../../src/site-studio/auth/SiteStudioAuthExperience.jsx",import.meta.url),"utf8");
const start=source.indexOf("  const signInWithGoogle = async () => {");
const end=source.indexOf("  const heading = ",start);
assert.ok(start>=0&&end>start,"auth handler boundaries missing");
const code=source.slice(start,end)+"\nreturn {signInWithGoogle,submit};";
function harness({mode="signin",session=null,providerError=null,recoverySession=false,password="fixture-password",confirmPassword=password,captchaEnabled=false}={}){
 const calls=[],state={busy:false,error:"",success:"",redirect:null,stored:null,resets:0};
 const emailSubmitLock={current:false},googleSubmitLock={current:false};
 const returnTo="/studio?page=templates",origin="https://preview.example.test";
 const supabase={auth:{
  signInWithOAuth:async x=>{calls.push(["google",x]);return {error:providerError};},
  signUp:async x=>{calls.push(["signup",x]);return {data:{session},error:providerError};},
  signInWithPassword:async x=>{calls.push(["signin",x]);return {error:providerError};},
  resetPasswordForEmail:async (...x)=>{calls.push(["forgot",...x]);return {error:providerError};},
  updateUser:async x=>{calls.push(["update",x]);return {error:providerError};}
 }};
 const window={location:{origin,assign:v=>state.redirect=v},sessionStorage:{setItem:(k,v)=>state.stored=v}};
 const captcha={enabled:captchaEnabled,consume:()=>captchaEnabled?{captchaToken:"fixture-token"}:{},reset:()=>state.resets++};
 const run=new Function("supabase","window","AUTH_RETURN_TO_KEY","returnTo","busy","googleSubmitLock","emailSubmitLock","setBusy","setError","setSuccess","email","displayName","password","confirmPassword","isSignup","isForgot","isReset","recoverySession","captcha","setPassword","setConfirmPassword",code);
 const handlers=run(supabase,window,"return",returnTo,false,googleSubmitLock,emailSubmitLock,v=>state.busy=v,v=>state.error=v,v=>state.success=v," customer@example.test "," Test customer ",password,confirmPassword,mode==="signup",mode==="forgot",mode==="reset",recoverySession,captcha,()=>{},()=>{});
 return {calls,state,returnTo,origin,googleSubmitLock,emailSubmitLock,google:handlers.signInWithGoogle,submit:()=>handlers.submit({preventDefault(){}})};
}
test("Google selects an account, requests same-origin callback and deduplicates pending starts",async()=>{
 const h=harness();await Promise.all([h.google(),h.google()]);
 assert.equal(h.calls.length,1);assert.equal(h.calls[0][0],"google");
 assert.equal(h.calls[0][1].provider,"google");assert.equal(h.calls[0][1].options.redirectTo,h.origin+"/studio");assert.equal(h.calls[0][1].options.queryParams.prompt,"select_account");
 assert.equal(h.state.stored,h.returnTo);assert.equal(h.googleSubmitLock.current,true);
});
test("Google initiation error releases the lock and permits retry",async()=>{
 const h=harness({providerError:Error("fixture provider error")});await h.google();assert.equal(h.state.busy,false);assert.equal(h.googleSubmitLock.current,false);assert.equal(h.state.error,"fixture provider error");await h.google();assert.equal(h.calls.length,2);
});
test("unconfirmed signup requests same-origin confirmation, preserves CAPTCHA and does not navigate",async()=>{
 const h=harness({mode:"signup",captchaEnabled:true});await h.submit();assert.equal(h.calls.length,1);
 const x=h.calls[0][1];assert.equal(x.email,"customer@example.test");assert.equal(x.options.emailRedirectTo,h.origin+"/studio");assert.equal(x.options.data.display_name,"Test customer");assert.equal(x.options.captchaToken,"fixture-token");assert.equal(h.state.redirect,null);assert.ok(h.state.success.includes("confirmation link"));assert.equal(h.state.resets,1);assert.equal(h.emailSubmitLock.current,false);
});
test("confirmed signup and email login retain the intended route",async()=>{
 const h=harness({mode:"signup",session:{user:{id:"A"}}});await h.submit();assert.equal(h.state.redirect,h.returnTo);
 const l=harness();await l.submit();assert.equal(l.calls[0][0],"signin");assert.equal(l.state.redirect,l.returnTo);
});
test("password reset request uses the same origin and neutral response",async()=>{
 const h=harness({mode:"forgot",captchaEnabled:true});await h.submit();assert.equal(h.calls[0][0],"forgot");assert.equal(h.calls[0][2].redirectTo,h.origin+"/studio");assert.equal(h.calls[0][2].captchaToken,"fixture-token");assert.ok(h.state.success.includes("If an account exists"));assert.equal(h.state.redirect,null);
});
test("password update requires recovery session and matching passwords",async()=>{
 for(const options of [{mode:"reset"},{mode:"reset",recoverySession:true,confirmPassword:"different"}]){
  const h=harness(options);await h.submit();assert.equal(h.calls.length,0);assert.ok(h.state.error);
 }
 const h=harness({mode:"reset",recoverySession:true});await h.submit();assert.equal(h.calls.length,1);assert.equal(h.calls[0][0],"update");assert.ok(h.state.success.includes("password has been updated"));assert.equal(h.state.redirect,null);
});
test("email failure cannot navigate or leave submit locked",async()=>{
 const h=harness({mode:"signup",providerError:Error("fixture signup failure")});await h.submit();assert.equal(h.state.redirect,null);assert.equal(h.state.error,"fixture signup failure");assert.equal(h.emailSubmitLock.current,false);assert.equal(h.state.busy,false);
});
test("auth navigation exposes normal links and loading indicators belong to their own action",()=>{
 assert.ok(source.includes('<nav className="studio-auth-mode-tabs" aria-label="Account access">'));
 assert.ok(source.includes('aria-current={!isSignup ? "page" : undefined}'));
 assert.ok(source.includes('aria-busy={busy && googleSubmitLock.current}'));
 assert.ok(source.includes('aria-busy={busy && emailSubmitLock.current}'));
});
