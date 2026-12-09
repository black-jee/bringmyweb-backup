// An explicit opt-in for an exact server-approved policy text and saved draft.
export async function loadLegalAcceptance(client,draftId,revision){
 if(typeof draftId!=="string"||!draftId||!Number.isSafeInteger(revision)||revision<1)throw new Error("Save your website before reviewing the policy.");
 const {data,error}=await client.rpc("get_my_site_legal_acceptance",{p_draft_id:draftId,p_revision:revision});
 if(error)throw error;
 if(data?.enabled===false)return {enabled:false};
 if(data?.enabled!==true||typeof data.version!=="string"||!data.version||!/^[a-f0-9]{64}$/.test(data.sha256)||typeof data.policy_text!=="string"||!data.policy_text||typeof data.accepted!=="boolean")throw new Error("Approved policies are unavailable.");
 const digest=await crypto.subtle.digest("SHA-256",new TextEncoder().encode(data.policy_text));
 const hash=Array.from(new Uint8Array(digest),b=>b.toString(16).padStart(2,"0")).join("");
 if(hash!==data.sha256)throw new Error("Policy text could not be verified.");
 return {enabled:true,version:data.version,sha256:hash,policyText:data.policy_text,accepted:data.accepted,draftId,revision};
}
export async function recordLegalAcceptance(client,state,confirmed){
 if(state?.enabled!==true||confirmed!==true)throw new Error("Explicit acceptance is required.");
 const {data,error}=await client.rpc("record_my_site_legal_acceptance",{p_draft_id:state.draftId,p_revision:state.revision,p_version:state.version,p_sha256:state.sha256,p_accepted:true});
 if(error)throw error;
 if(typeof data!=="string"||!Number.isFinite(Date.parse(data)))throw new Error("Acceptance was not confirmed. Retry safely.");
 return data;
}
