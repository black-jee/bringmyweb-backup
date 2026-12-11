export const REFUND_POLICY_VERSION="refund-v2-72h-owner-exception";
export const REFUND_POLICY_COPY="Standard refund review requests must be made within 72 hours of verified payment. Approval is not guaranteed. After 72 hours, you can still request a refund, but approval is at the owner’s discretion. Duplicate or incorrect charges, service failure, and applicable consumer rights remain eligible for review. Approved refunds may reduce publishing validity.";
export function validateCheckoutRefundPolicy(value){
 if(value?.target!=="Testing001"||typeof value.required!=="boolean"||(value.version!==REFUND_POLICY_VERSION&&!(value.required===false&&value.version==="refund-v1-72h")))throw Error("refund_policy_unconfirmed");
 return value;
}
