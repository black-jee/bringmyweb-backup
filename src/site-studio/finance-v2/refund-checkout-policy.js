export const REFUND_POLICY_VERSION="refund-v1-72h";
export const REFUND_POLICY_COPY="Standard refund review requests must be made within 72 hours of verified payment. Approval is not guaranteed. After 72 hours, discretionary refunds are unavailable. Duplicate or incorrect charges, service failure, and applicable consumer rights remain eligible for review. Approved refunds may reduce publishing validity.";
export function validateCheckoutRefundPolicy(value){
 if(value?.target!=="Testing001"||value.version!==REFUND_POLICY_VERSION||typeof value.required!=="boolean")throw Error("refund_policy_unconfirmed");
 return value;
}
