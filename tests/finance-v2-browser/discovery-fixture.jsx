import React from "react";
import {createRoot} from "react-dom/client";
import {CustomerDiscovery,OwnerDiscoverySummary} from "../../src/site-studio/finance-v2/CustomerDiscovery.jsx";
const q=new URLSearchParams(location.search),owner=q.get("owner")==="1";
let current={eligible:q.get("eligible")!=="0",answer:null};
const stats=window.discoveryFixture={saves:[],unexpected:0};
const response=data=>{const p=Promise.resolve({data});p.abortSignal=()=>p;return p;};
const client={rpc(name,args){
 if(name==="get_my_customer_discovery_feedback")return response(current);
 if(name==="save_my_customer_discovery_feedback"){stats.saves.push(args.p_source);current={eligible:false,answer:args.p_source};return response(current);}
 if(name==="owner_customer_discovery_summary")return response({version:1,mode:"test",basis:"self_reported_respondents",rows:[{source:"instagram",respondents:3,captured_accounts:2,gross_minor:24900}],skipped:1});
 stats.unexpected++;throw Error("Unexpected RPC");
}};
createRoot(document.getElementById("root")).render(<main style={{maxWidth:780,margin:"auto",padding:12}}>{owner?<OwnerDiscoverySummary client={client}/>:<CustomerDiscovery client={client}/>}</main>);
