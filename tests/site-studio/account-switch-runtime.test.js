// Exercise the actual central auth orchestration with controlled SDK and profile promises.
// No real Google sign-ins, browser or customer data are used in this test.
import {test} from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
const source=readFileSync(new URL("../../src/site-studio/SiteStudioApp.jsx",import.meta.url),"utf8");
const deferred=()=>{let resolve,reject;const promise=new Promise((a,b)=>{resolve=a;reject=b});return {promise,resolve,reject};};
const flush=async()=>{for(let i=0;i<20;i++)await Promise.resolve();};
function extract(start,end){
 const a=source.indexOf(start),b=source.indexOf(end,a);
 assert.ok(a>=0&&b>a,"Auth orchestration boundary missing");
 return source.slice(a,b);
}
function authHarness(recovery=false, callbackNotice="", recoveryBinding={current:{accessToken:"",userId:null}}){
 const initial=deferred(),timeout=deferred(),queries=[],timers=[],state={status:"checking",user:null,message:"",subscription:0};
 let listener;
 const refs={authResolutionRef:{current:0},verifiedAccount:{current:null},signOutInFlight:{current:false}};
 const supabase={auth:{getSession:()=>initial.promise,onAuthStateChange:fn=>{state.subscription++;listener=fn;return {data:{subscription:{unsubscribe(){}}}};}},from:()=>{let id;return {select(){return this;},eq(k,v){id=v;return this;},maybeSingle(){return this;},abortSignal(){const d=deferred();queries.push({id,...d});return d.promise;}};}};
 const window={setTimeout:(fn,ms)=>{if(ms===0)timers.push(fn);return 1;},clearTimeout(){},sessionStorage:{removeItem(){}}};
 const restoreAuthSession=fn=>Promise.race([Promise.resolve().then(fn),timeout.promise]);
 class FakeAbort {signal={};abort(){}}
 const effect=extract("    let active = true;\n    let recoveryDetected","\n    return () => {");
 const run=new Function("supabase","window","restoreAuthSession","authResolutionRef","verifiedAccount","signOutInFlight","passwordRecovery","callbackNotice","recoveryBinding","deploymentEnvironment","setUser","setOwnerMfaUser","setAccessMessage","setAuthStatus","setPasswordRecovery","canPlatformOwnerEnterSiteStudio","AUTH_RETURN_TO_KEY","AbortController",effect);
 run(supabase,window,restoreAuthSession,refs.authResolutionRef,refs.verifiedAccount,refs.signOutInFlight,recovery,callbackNotice,recoveryBinding,"preview",u=>state.user=u,()=>{},m=>state.message=m,m=>state.status=m,()=>{},(u,p)=>p?.platform_role==="member","return",FakeAbort);
 return {initial,timeout,queries,timers,state,recoveryBinding,event:(name,user)=>listener(name,user?{user}:null)};
}
test("pending session timeout never installs an early listener; late session can recover safely",async()=>{
 const h=authHarness();await flush();
 assert.equal(h.state.subscription,0);
 const error=Error("timeout");error.name="AuthSessionTimeoutError";h.timeout.reject(error);await flush();
 assert.equal(h.state.status,"restore-timeout");assert.equal(h.state.subscription,0);
 h.initial.resolve({data:{session:{user:{id:"A"}}},error:null});await flush();
 assert.equal(h.state.subscription,1);assert.equal(h.queries[0].id,"A");
 h.event("SIGNED_OUT");assert.equal(h.state.user,null);assert.equal(h.state.status,"signed-out");
 h.event("SIGNED_IN",{id:"B"});h.timers.shift()();await flush();
 assert.equal(h.queries[1].id,"B");assert.equal(h.state.status,"checking");
 h.queries[1].resolve({data:{platform_role:"member"},error:null});await flush();
 assert.equal(h.state.user.id,"B");assert.equal(h.state.status,"allowed");
 h.queries[0].resolve({data:{platform_role:"member"},error:null});await flush();
 assert.equal(h.state.user.id,"B");assert.equal(h.state.status,"allowed");
 h.event("SIGNED_IN",{id:"B"});assert.equal(h.timers.length,0);assert.equal(h.state.user.id,"B");
 h.event("SIGNED_IN",{id:"A"});h.event("SIGNED_OUT");h.timers.shift()();await flush();
 assert.equal(h.queries.length,2);assert.equal(h.state.status,"signed-out");assert.equal(h.state.user,null);
});
function logoutHarness(){
 const state={user:{id:"A"},status:"allowed",redirect:null,cleared:false,count:0};
 const refs={authResolutionRef:{current:0},verifiedAccount:{current:"A"},signOutInFlight:{current:false}};
 const d=deferred();
 const logout=extract("  const signOut = async () => {","\n  useEffect")+"\nreturn signOut;";
 const signOut=new Function("supabase","window","restoreAuthSession","authResolutionRef","verifiedAccount","signOutInFlight","setUser","setOwnerMfaUser","setAuthStatus","setAccessMessage","AUTH_RETURN_TO_KEY",logout)({auth:{signOut:opts=>{state.count++;state.scope=opts.scope;return d.promise;}}},{sessionStorage:{removeItem(){state.cleared=true;}},location:{replace(v){state.redirect=v;}}},fn=>fn(),refs.authResolutionRef,refs.verifiedAccount,refs.signOutInFlight,u=>state.user=u,()=>{},x=>state.status=x,x=>state.message=x,"return");
 return {state,refs,signOut,settle:d.resolve};
}
test("local logout fences the previous workspace, deduplicates calls and redirects only on confirmation",async()=>{
 const h=logoutHarness(),work=h.signOut();
 assert.equal(h.state.user,null);assert.equal(h.refs.verifiedAccount.current,null);assert.equal(h.refs.authResolutionRef.current,1);
 await h.signOut();assert.equal(h.state.count,1);assert.equal(h.state.scope,"local");assert.equal(h.state.cleared,true);assert.equal(h.state.redirect,null);
 h.settle({error:null});await work;assert.equal(h.state.redirect,"/login");
});
test("an unconfirmed logout keeps access blocked rather than opening a new account",async()=>{
 const h=logoutHarness(),work=h.signOut();h.settle({error:Error("network")});await work;
 assert.equal(h.state.status,"blocked");assert.equal(h.state.redirect,null);assert.equal(h.state.user,null);
});


test("successful password recovery retains its account and screen after SDK user update or same-account sign-in",async()=>{
 const h=authHarness(true,"",{current:{accessToken:"callback-A",userId:null}});
 h.initial.resolve({data:{session:{user:{id:"A"},access_token:"callback-A"}},error:null});await flush();
 assert.equal(h.state.status,"recovery");assert.equal(h.state.user.id,"A");
 h.event("USER_UPDATED",{id:"A"});await flush();
 assert.equal(h.state.status,"recovery");assert.equal(h.state.user.id,"A");
 h.event("SIGNED_IN",{id:"A"});await flush();
 assert.equal(h.state.status,"recovery");assert.equal(h.queries.length,0);assert.equal(h.timers.length,0);
});
test("recovery cannot rebind to another account through an ordinary SDK event",async()=>{
 const h=authHarness(true,"",{current:{accessToken:"callback-A",userId:null}});
 h.initial.resolve({data:{session:{user:{id:"A"},access_token:"callback-A"}},error:null});await flush();
 h.event("SIGNED_IN",{id:"B"});await flush();
 assert.equal(h.state.status,"recovery");assert.equal(h.state.user,null);
 h.event("USER_UPDATED",{id:"B"});await flush();
 assert.equal(h.state.user,null);assert.equal(h.queries.length,0);
 h.event("SIGNED_OUT");assert.equal(h.state.status,"signed-out");
});
test("expired or failed recovery keeps the password form unavailable",async()=>{
 for(const [notice,error,user] of [["",null,null],["Expired link",null,{id:"stale"}],["",Error("callback failed"),{id:"stale"}]]){
  const h=authHarness(true,notice);
  h.initial.resolve({data:{session:user?{user}:null},error});await flush();
  assert.equal(h.state.status,"recovery");assert.equal(h.state.user,null);assert.equal(h.queries.length,0);
 }
});
test("a real recovery event fences a pending access lookup",async()=>{
 const h=authHarness();h.initial.resolve({data:{session:{user:{id:"A"}}},error:null});await flush();
 assert.equal(h.queries.length,1);
 h.event("PASSWORD_RECOVERY",{id:"B"});
 h.queries[0].resolve({data:{platform_role:"member"},error:null});await flush();
 assert.equal(h.state.status,"recovery");assert.equal(h.state.user.id,"B");
 h.event("USER_UPDATED",{id:"B"});await flush();assert.equal(h.state.status,"recovery");assert.equal(h.state.user.id,"B");
});


test("a bare recovery marker or mismatched callback cannot authorize a restored password form",async()=>{
 for(const token of ["","different-callback"]){
  const h=authHarness(true,"",{current:{accessToken:token,userId:null}});
  h.initial.resolve({data:{session:{user:{id:"existing"},access_token:"stored-session"}},error:null});await flush();
  assert.equal(h.state.status,"recovery");assert.equal(h.state.user,null);
  assert.equal(h.recoveryBinding.current.accessToken,"");
  h.event("SIGNED_IN",{id:"existing"});await flush();assert.equal(h.state.user,null);
 }
});
test("verified recovery event survives effect restart only for its original account",async()=>{
 const first=authHarness();first.initial.resolve({data:{session:null},error:null});await flush();
 first.event("PASSWORD_RECOVERY",{id:"A"});assert.equal(first.recoveryBinding.current.userId,"A");
 const same=authHarness(true,"",first.recoveryBinding);
 same.initial.resolve({data:{session:{user:{id:"A"},access_token:"refreshed-token"}},error:null});await flush();
 assert.equal(same.state.user.id,"A");assert.equal(same.state.status,"recovery");
 const different=authHarness(true,"",first.recoveryBinding);
 different.initial.resolve({data:{session:{user:{id:"B"},access_token:"another-token"}},error:null});await flush();
 assert.equal(different.state.user,null);assert.equal(different.recoveryBinding.current.userId,null);
});
