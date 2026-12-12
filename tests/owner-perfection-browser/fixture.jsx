import React from "react";
import {createRoot} from "react-dom/client";
import {supabase} from "../../src/services/supabase/client.js";
import WebsiteSubscriptionsPanel from "../../src/site-studio/WebsiteSubscriptionsPanel.jsx";
import OwnerFinanceAccess from "../../src/site-studio/commercial/OwnerFinanceAccess.jsx";
import "../../src/site-studio/bhavishya-dashboard.css";
const stats=window.ownerFixture={calls:[],failLoad:false,failReminder:false,unexpected:0};
const row={project_id:"00000000-0000-4000-8000-000000000001",owner_user_id:"00000000-0000-4000-8000-000000000002",owner_email:"fixture@example.invalid",site_name:"Synthetic site",site_slug:"synthetic-site",billing_status:"active",billing_plan_id:"fixture-plan",server_now:"2026-12-12T00:00:00Z",expires_at:"2026-12-13T00:00:00Z",public_status:"published"};
supabase.rpc=async(name,args)=>{
 stats.calls.push(name);
 if(name==="admin_list_site_entitlement_monitor"){if(stats.failLoad)throw Error("synthetic offline");return {data:[row],error:null};}
 if(name==="admin_send_site_expiry_reminder"&&args.p_project_id===row.project_id){if(stats.failReminder)throw Error("synthetic offline");return {data:true,error:null};}
 stats.unexpected++;throw Error("Unexpected synthetic RPC");
};
const view=new URLSearchParams(location.search).get("view");
const client={auth:{mfa:{getAuthenticatorAssuranceLevel:async()=>({data:{currentLevel:view==="aal2"?"aal2":"aal1"}}),listFactors:async()=>({data:{totp:[]}})}}};
createRoot(document.getElementById("root")).render(<main className="bhavishya-dashboard">{view==="aal1"||view==="aal2"?<OwnerFinanceAccess client={client}><h1>Protected fixture content</h1></OwnerFinanceAccess>:<WebsiteSubscriptionsPanel viewMode={view||"subscriptions"}/>}</main>);
