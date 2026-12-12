import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
function fixture(source, rpc) {
 const load=source.slice(source.indexOf("  const load = useCallback"),source.indexOf("  useEffect(() => { void load();"));
 const send=source.slice(source.indexOf("  const sendManualReminder = async"),source.indexOf("  const counts ="));
 const state={loading:false,busy:null,error:"",notice:"",rows:[],loaded:false,now:null};
 const lock={current:false},request={current:0};
 const setter=key=>v=>{state[key]=v;};
 const api=new Function("useCallback","supabase","loadRequest","reminderLock","setLoading","setError","setRows","setLoaded","setServerNow","setBusyProject","setNotice",load+send+"\nreturn {load,sendManualReminder};")(fn=>fn,{rpc},request,lock,setter("loading"),setter("error"),setter("rows"),setter("loaded"),setter("now"),setter("busy"),setter("notice"));
 return {api,state,lock};
}
async function scenarios(source,check) {
 const row={project_id:"synthetic",owner_user_id:"fixture"};
 {const f=fixture(source,async()=>{throw Error("offline")});await f.api.load();check(!f.state.loading&&!f.state.loaded&&!!f.state.error,"load rejection recovers");await f.api.sendManualReminder(row);check(f.state.busy===null&&!f.lock.current&&!!f.state.error,"reminder rejection recovers");}
 {const f=fixture(source,async()=>({data:{invalid:true}}));await f.api.load();check(!f.state.loading&&!f.state.loaded&&!!f.state.error,"malformed inventory rejected");}
 {const pending=[];const f=fixture(source,()=>new Promise(resolve=>pending.push(resolve)));const a=f.api.load(),b=f.api.load();pending[1]({data:[{project_id:"B",server_now:"2026-12-12T00:00:00Z"}]});await b;pending[0]({data:[{project_id:"A"}]});await a;check(f.state.rows[0]?.project_id==="B"&&!f.state.loading,"latest refresh wins");}
 {let sends=0,resolveSend;const f=fixture(source,(name)=>name==="admin_send_site_expiry_reminder"?(sends++,new Promise(resolve=>resolveSend=resolve)):Promise.resolve({data:[]}));const a=f.api.sendManualReminder(row);await f.api.sendManualReminder({...row,project_id:"second"});check(sends===1,"duplicate reminder blocked");resolveSend({data:true});await a;check(f.state.busy===null&&!!f.state.notice&&!f.lock.current,"confirmed reminder unlocks");}
 {let sends=0;const f=fixture(source,async()=>{sends++;return {data:true}});await f.api.sendManualReminder({project_id:"missing-owner"});check(sends===0,"missing owner blocked");}
 {const f=fixture(source,async()=>({data:false}));await f.api.sendManualReminder(row);check(!f.state.notice&&!!f.state.error&&!f.lock.current,"unconfirmed reminder not reported sent");}
}
test("owner subscription requests recover from rejection and prevent duplicate reminders",async()=>{const source=readFileSync(new URL("../../src/site-studio/WebsiteSubscriptionsPanel.jsx",import.meta.url),"utf8");await scenarios(source,(ok,name)=>assert.ok(ok,name));});
