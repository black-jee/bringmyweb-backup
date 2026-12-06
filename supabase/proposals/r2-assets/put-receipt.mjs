// Call only after the durable reservation has succeeded. An unknown external
// result never authorizes a second PUT, a receipt, or a quota release.
export async function finishReservedPut({key,projectId,assetId,bytes,mime,putOnce,recordReceipt}) {
  try {
    if (await putOnce(key,bytes,mime) !== true) return {status:503,code:'upload_reconciliation_required'};
    const receipt=await recordReceipt(projectId,assetId);
    if(receipt==='stored')return {status:201,code:'stored'};
    if(receipt==='cleanup_pending')return {status:409,code:'upload_cleanup_pending'};
    return {status:503,code:'upload_reconciliation_required'};
  } catch { return {status:503,code:'upload_reconciliation_required'}; }
}
