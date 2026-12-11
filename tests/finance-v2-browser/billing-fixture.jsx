import React from "react";
import {createRoot} from "react-dom/client";
import FinanceHistory from "../../src/site-studio/finance-v2/FinanceHistory.jsx";
import "../../src/site-studio/finance-v2/finance-v2-publish.css";
const id=n=>"00000000-0000-4000-8000-"+String(n).padStart(12,"0"),a=id(101),b=id(102);
const start="2026-11-01T00:00:00Z",end="2026-12-01T00:00:00Z";
function record(n,project,label,status,day,refund=false){
 const settled=status==="fulfilled",captured=settled||status==="captured_pending",amount=24900;
 return {id:id(n),project_id:project,label,status,days:30,amount_minor:amount,currency:"INR",payment_mode:"test",created_at:"2026-12-"+day+"T00:00:00Z",starts_at:settled?start:null,expires_at:settled?end:null,capture_recorded_at:captured?"2026-12-"+day+"T00:01:00Z":null,captured_minor:captured?amount:null,refunded_minor:refund?amount:0,net_paid_minor:captured?(refund?0:amount):null,refund_state:refund?"full":"none",retained_end:settled?(refund?start:end):null,validity_review_required:false};
}
const rows=[record(1,a,"Older verified plan","fulfilled","01"),record(2,a,"Newer verified plan","fulfilled","11"),record(3,b,"Abandoned checkout","abandoned","12"),record(4,a,"Pending publishing","captured_pending","02"),record(5,b,"Refunded plan","fulfilled","03",true),record(6,b,"Cancelled checkout","cancelled","08")];
const stats=window.billingFixture={history:0,manage:0,unexpected:0};
const client={rpc(name){if(name==="finance_v2_my_refund_payment_history"||name==="finance_v2_my_history"){stats.history++;return {abortSignal:async()=>({data:{mode:"test",currency:"INR",has_more:false,refund_history_version:1,rows}})};}if(name==="finance_v2_refund_capability")return Promise.resolve({data:{target:"Testing001",mode:"test",released:false,intake_ready:true}});stats.unexpected++;throw Error("Unexpected RPC");}};
const refundApi={released:true,executionReady:false,list:async()=>[],request:async()=>{stats.unexpected++;throw Error("Unexpected mutation");}};
createRoot(document.getElementById("root")).render(<main style={{maxWidth:780,margin:"auto",padding:12}}><FinanceHistory client={client} sites={[{id:a,name:"BioStudio demo"},{id:b,name:"SkillBridge demo"}]} refundApi={refundApi} onManage={()=>stats.manage++}/></main>);
