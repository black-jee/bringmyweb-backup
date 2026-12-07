// Allow only the pinned Preview and Testing001. No customer mutation.
export const PREVIEW='https://bringmyweb-backup-e80w7e67n-black-jee.vercel.app';
export const API='https://vctyqqzedytovfsayqae.supabase.co';
export const TEMPLATE_IDS=['tpl_biostudio_v1','tpl_dimw_universal_business_v1','tpl_leadflow_digital_agency_v1','tpl_skillbridge_education_v1'];
const READ_RPC=new Set(['get_my_site_entitlement_notifications','get_my_site_billing_statuses','get_my_site_publishing_payment_history','get_my_test_refund_reviews','get_my_site_test_payment_transactions','list_my_support_tickets','load_site_draft','get_my_site_publishing_entitlement']);
const READ_TABLE=new Set(['profiles','site_projects','site_drafts','site_versions','site_publications','site_package_releases','site_billing_accounts','site_enquiries','site_form_submissions']);
export function permitRequest(method,raw){
 let url;
 try{url=new URL(raw);}catch{return false;}
 if(url.username||url.password)return false;
 if(url.origin===PREVIEW)return ['GET','HEAD','OPTIONS'].includes(method);
 if(url.origin!==API)return false;
 if(method==='OPTIONS')return true;
 if(['GET','HEAD'].includes(method)){
  if(url.pathname==='/auth/v1/user')return true;
  return READ_TABLE.has(url.pathname.replace(/^\/rest\/v1\//,''));
 }
 if(method!=='POST')return false;
 if(url.pathname==='/auth/v1/token')return ['password','refresh_token'].includes(url.searchParams.get('grant_type'));
 if(!url.pathname.startsWith('/rest/v1/rpc/'))return false;
 return READ_RPC.has(url.pathname.slice('/rest/v1/rpc/'.length));
}
