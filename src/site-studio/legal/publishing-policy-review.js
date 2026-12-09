import {loadLegalAcceptance} from "./policy-acceptance-client.js";
export function legalDraftScope(owner,draft){
 if(typeof owner!=="string"||!owner||typeof draft?.projectId!=="string"||!draft.projectId||typeof draft?.draftId!=="string"||!draft.draftId||!Number.isSafeInteger(draft.revision)||draft.revision<1)return null;
 return JSON.stringify([owner,draft.projectId,draft.draftId,draft.revision]);
}
export async function ensureLegalAcceptance({client,draft,isCurrent,requestReview}){
 if(!isCurrent())return false;
 const state=await loadLegalAcceptance(client,draft.draftId,draft.revision);
 if(!isCurrent())return false;
 if(!state.enabled||state.accepted)return true;
 const accepted=await requestReview(state);
 return accepted===true&&isCurrent();
}
