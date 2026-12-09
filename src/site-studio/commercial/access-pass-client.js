// Server-authorized complimentary pass presentation only.
export function validateAccessPass(v,scope){
 const id=x=>typeof x==="string"&&/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(x);
 const date=x=>typeof x==="string"&&Number.isFinite(Date.parse(x));
 if(!v||typeof v.enabled!=="boolean"||v.project_id!==scope.projectId||v.draft_id!==scope.draftId||!["none","invited","claimed","active"].includes(v.status))throw Error("Access pass status could not be confirmed.");
 if(v.status==="none")return {status:"none",enabled:v.enabled};
 if(!id(v.pass_id)||!Number.isInteger(v.duration_hours)||v.duration_hours<1||v.duration_hours>8760)throw Error("Invalid access pass details.");
 if(v.status==="invited"&&(!v.enabled||(v.claim_by!=null&&!date(v.claim_by))))throw Error("Invitation status changed.");
 if(v.status==="active"&&(!date(v.starts_at)||!date(v.expires_at)||Date.parse(v.starts_at)>=Date.parse(v.expires_at)))throw Error("Invalid access period.");
 if(v.status!=="active"&&(v.starts_at!=null||v.expires_at!=null))throw Error("Unexpected access period.");
 return {enabled:v.enabled,status:v.status,id:v.pass_id,hours:v.duration_hours,claimBy:v.claim_by??null,startsAt:v.starts_at??null,expiresAt:v.expires_at??null};
}
