import React from "react";
import {createRoot} from "react-dom/client";
import FinancePublish from "../../src/site-studio/finance-v2/FinancePublish.jsx";
import CustomerIdentityPanel from "../../src/site-studio/finance-v2/CustomerIdentityPanel.jsx";
import "../../src/site-studio/finance-v2/finance-v2-publish.css";
const params=new URLSearchParams(location.search);
const mode=params.get("mode")??"checkout",required=params.get("required")!=="0",existing=params.get("existing")==="1",saved=params.get("saved")==="1";
const id=n=>"00000000-0000-4000-8000-"+String(n).padStart(12,"0"),project=id(1),draft=id(2),plan=id(3),orderId=id(4),pkg="tpl_biostudio_v1";
let identity={display_name:"Sample Account",verified_email:"customer@example.invalid",billing:saved?{billing_name:"Saved Billing",country_code:"IN",state_code:"23",revision:1}:null};
const term={plan_id:plan,revision:1,days:30,amount_minor:24900,regular_minor:24900,currency:"INR",label:"Monthly",price_reason:"regular",project_id:project,draft_id:draft,package_id:pkg,draft_revision:1};
let order=existing?{...term,id:orderId,status:"reserved",payment_mode:"test",can_cancel:true,provider_status:null}:null;
const stats=window.identityFixture={calls:[],reservations:[],provider:[],saves:0,unexpected:0,consents:0};
const result=data=>{const promise=Promise.resolve({data,error:null});promise.abortSignal=()=>promise;return promise;};
const client={rpc(name,args){
 stats.calls.push(name);
 if(name==="get_my_customer_identity")return result(identity);
 if(name==="update_my_customer_display_name"){identity={...identity,display_name:args.p_name};return result({display_name:args.p_name});}
 if(name==="save_my_customer_billing_profile"){stats.saves++;identity={...identity,billing:{billing_name:args.p_name,country_code:args.p_country,state_code:args.p_state,revision:args.p_expected_revision+1}};return result(identity.billing);}
 if(name==="finance_v2_billing_checkout_capability")return result({mode:"test",required});
 if(name==="finance_v2_publish_state")return result({project_id:project,draft_id:draft,package_id:pkg,currency:"INR",draft_revision:1,payment_enabled:true,block:null,plans:order?[]:[term],order});
 if(name==="finance_v2_refund_checkout_policy")return result({target:"Testing001",required:true,version:"refund-v2-72h-owner-exception"});
 if(name==="finance_v2_reserve_order_with_billing_identity"||name==="finance_v2_reserve_order_with_refund_policy"){stats.reservations.push({name,args});order={...term,id:orderId,status:"reserved",payment_mode:"test",can_cancel:false,provider_status:"captured"};return result(order);}
 stats.unexpected++;throw Error("Unexpected RPC");
 },functions:{invoke(name,{body}){if(name!=="finance-v2-provider"){stats.unexpected++;throw Error("Unexpected provider");}stats.provider.push(body);return result({orderRecordId:orderId,status:"captured_publication_pending",evidenceRecorded:true});}}};
const renewal=mode==="renewal",extension=mode==="extension";
const app=mode==="account"||mode==="billing"?<CustomerIdentityPanel client={client} mode={mode}/>:<FinancePublish client={client} projectId={project} draftId={draft} packageId={pkg} templateName="BioStudio" activeAccess={extension} entitlementStatus={renewal?"expired":extension?"active":undefined} entitlementType={renewal||extension?"paid":undefined} accessExpiresAt={renewal?"2026-12-01T00:00:00Z":extension?"2027-01-01T00:00:00Z":undefined} reviewPolicies={async()=>true} confirmPayment={async()=>{stats.consents++;return true;}} loadCheckout={async()=>{stats.unexpected++;throw Error("Real checkout forbidden");}}/>;
createRoot(document.getElementById("root")).render(<main style={{maxWidth:780,margin:"auto",padding:12}}>{app}</main>);
