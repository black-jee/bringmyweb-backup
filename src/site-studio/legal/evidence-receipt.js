// The receipt comes from the local comparison helper. It is an operator attestation,
// not cryptographic proof of origin or authorization to remove any source.
export function evidenceArgs(text,caseId,confirmed,now=Date.now()){
 let r;try{r=JSON.parse(text);}catch{throw Error("Invalid comparison receipt.");}
 if(!r||typeof r!=="object"||Array.isArray(r)||Object.keys(r).some(k=>!["case_id","archive_reference","sha256","bytes","verified_at","retain_until","verification","deletion_authorized"].includes(k))||r.case_id!==caseId||!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(caseId)||!/^[A-Za-z0-9_-]{8,120}$/.test(r.archive_reference||"")||!/^[a-f0-9]{64}$/.test(r.sha256||"")||!Number.isSafeInteger(r.bytes)||r.bytes<1||r.bytes>64*1024*1024||r.verification!=="local_original_download_match"||r.deletion_authorized!==false||confirmed!==true)throw Error("Confirm the exact case and independently checked archive receipt.");
 const verified=Date.parse(r.verified_at),until=Date.parse(r.retain_until);
 if(!Number.isFinite(verified)||verified>now||!Number.isFinite(until)||until<=now||!/(?:Z|[+-]\d{2}:\d{2})$/.test(r.retain_until)||!/(?:Z|[+-]\d{2}:\d{2})$/.test(r.verified_at))throw Error("Invalid receipt or approved retention date.");
 return {p_case_id:caseId,p_archive_reference:r.archive_reference,p_sha256:r.sha256,p_retain_until:new Date(until).toISOString(),p_confirmed:true};
}
