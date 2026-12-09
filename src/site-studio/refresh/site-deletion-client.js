const STATES=new Set(["eligible","financial_history","publication_history","dependent_history","asset_cleanup_required"]);
export function normalizeSiteDeletionStatus(data){
 if(!data||typeof data!=="object"||!STATES.has(data.classification)||typeof data.name!=="string"||!data.name.trim()||data.name.length>80||typeof data.is_published!=="boolean")throw new Error("Could not verify website deletion eligibility.");
 if(data.classification==="eligible"&&(!Number.isSafeInteger(data.revision)||data.revision<1||data.is_published))throw new Error("Could not verify this draft.");
 return {classification:data.classification,name:data.name,revision:Number.isSafeInteger(data.revision)?data.revision:null,isPublished:data.is_published,entitlementStatus:data.entitlement_status,entitlementType:data.entitlement_type,expiresAt:typeof data.expires_at==="string"&&Number.isFinite(Date.parse(data.expires_at))?data.expires_at:null};
}
export async function readSiteDeletionStatus(client,projectId,signal){
 let request=client.rpc("get_my_site_deletion_status",{p_project_id:projectId});
 if(signal)request=request.abortSignal(signal);
 const {data,error}=await request;
 if(error)throw new Error("Could not verify website deletion eligibility. Refresh and try again.");
 return normalizeSiteDeletionStatus(data);
}
export async function deleteUnusedDraft(client,projectId,status){
 if(status?.classification!=="eligible"||!Number.isSafeInteger(status.revision)||status.revision<1||status.isPublished||typeof status.name!=="string")throw new Error("This website is protected.");
 const {data,error}=await client.rpc("delete_my_unpublished_site",{p_project_id:projectId,p_expected_revision:status.revision,p_confirmation_name:status.name});
 if(error?.code==="40001")throw new Error("This draft has changed. Review its current details before deleting.");
 if(error?.code==="55000")throw new Error("This website is protected. No deletion was performed.");
 if(error||data!==true)throw new Error("Deletion could not be confirmed. Refresh My Sites before trying again.");
 return true;
}
export function siteDeletionCopy(status){
 if(!status)return {title:"Check website deletion",body:"We check publishing, payment and storage history before allowing deletion."};
 if(status.classification==="eligible")return {title:"Delete this draft?",body:"This draft has never been published and has no protected payment or asset history. Its saved content will be permanently removed. This cannot be undone."};
 if(status.entitlementStatus==="active"&&status.entitlementType==="paid")return {title:"Your website has an active plan",body:"Permanent deletion is protected. Make your website private instead. Your content and original plan validity remain unchanged; no automatic refund or additional charge is triggered by making it private."};
 if(status.classification==="financial_history")return {title:"Payment history protected",body:"This website has billing, trial or payment records. Keep it or make it private. Its payment history and original plan validity remain unchanged. Permanent single-site deletion requires a separate safe review."};
 if(status.classification==="publication_history")return {title:"Previously published website",body:"This website has publishing history, even if it is private now. We protect its saved content and public-link history from accidental permanent deletion."};
 if(status.classification==="asset_cleanup_required")return {title:"Image storage protected",body:"This draft has stored images or image references. Permanent deletion is not available until its image cleanup can be completed safely."};
 return {title:"Website records protected",body:"This website has records that must be preserved. Permanent deletion is not available through quick draft deletion."};
}
