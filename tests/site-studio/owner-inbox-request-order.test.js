import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
function fixture(source) {
  const code = source.slice(source.indexOf("  const loadSupportTickets = async"), source.indexOf("  const updateSupportStatus"));
  const state={ticket:null,notes:[],draft:"old",detailBusy:false,listBusy:false,error:"",tickets:[]};
  const calls=[];
  const detail={current:0},list={current:0},session={current:0},mutation={current:false},access={current:"verified"};
  const api=new Function("supabase","CUSTOMER_SUPPORT_ENABLED","supportDetailRequest","supportListRequest","requestRef","supportMutationLock","supportAccessRef","setSupportDetailBusy","setSupportListBusy","setSupportError","setSupportTicket","setSupportNotes","setSupportNoteDraft","setSupportTickets","closeSupportTicket",code+"\nreturn {openSupportTicket,loadSupportTickets};")(
    {rpc:(name,args)=>new Promise(resolve=>calls.push({name,args,resolve}))},true,detail,list,session,mutation,access,
    v=>state.detailBusy=v,v=>state.listBusy=v,v=>state.error=v,v=>state.ticket=v,v=>state.notes=v,v=>state.draft=v,v=>state.tickets=v,()=>{detail.current++;state.ticket=null;state.notes=[];state.detailBusy=false;});
  function complete(id,returned=id) {
    for(const call of calls.filter(c=>c.args.p_ticket_id===id)) call.resolve({error:null,data:call.name.startsWith("get_")?[{ticket_id:returned}]:[{note_id:id}]});
  }
  return {api,state,calls,detail,session,mutation,access,complete};
}
async function scenarios(source,check){
  { const f=fixture(source);f.access.current="required";await f.api.loadSupportTickets("all");await f.api.openSupportTicket("A");check(f.calls.length===0,"unverified support cannot read private data"); }
  { const f=fixture(source),a=f.api.openSupportTicket("A"),b=f.api.openSupportTicket("B");f.complete("B");await b;f.complete("A");await a;check(f.state.ticket?.ticket_id==="B"&&f.state.notes[0]?.note_id==="B"&&!f.state.detailBusy,"latest detail wins"); }
  { const f=fixture(source),a=f.api.openSupportTicket("A");f.detail.current++;f.complete("A");await a;check(f.state.ticket===null,"closed selection cannot reopen"); }
  { const f=fixture(source),a=f.api.openSupportTicket("A");f.session.current++;f.complete("A");await a;check(f.state.ticket===null&&!f.state.detailBusy,"stale session response ignored"); }
  { const f=fixture(source),a=f.api.openSupportTicket("A");f.complete("A","B");await a;check(f.state.ticket===null&&!!f.state.error,"mismatched ticket rejected"); }
  { const f=fixture(source);f.mutation.current=true;await f.api.openSupportTicket("A");check(f.calls.length===0,"selection blocked during mutation"); }
  { const f=fixture(source),a=f.api.loadSupportTickets("new"),b=f.api.loadSupportTickets("all");f.calls[1].resolve({data:[{ticket_id:"B"}]});await b;f.calls[0].resolve({data:[{ticket_id:"A"}]});await a;check(f.state.tickets[0]?.ticket_id==="B"&&!f.state.listBusy,"latest list wins"); }
  { const f=fixture(source),a=f.api.openSupportTicket("A"),b=f.api.loadSupportTickets("all");f.calls.find(c=>c.name==="list_site_customer_support_tickets").resolve({data:[]});await b;check(f.state.detailBusy&&!f.state.listBusy,"list cannot unlock detail");f.complete("A");await a;check(!f.state.detailBusy&&f.state.ticket?.ticket_id==="A","detail completes independently"); }
}
test("owner inbox requests preserve selected ticket, session and loading state", async()=>{const source=readFileSync(new URL("../../src/site-studio/BhavishyaDashboardApp.jsx",import.meta.url),"utf8");await scenarios(source,(ok,name)=>assert.ok(ok,name));});
