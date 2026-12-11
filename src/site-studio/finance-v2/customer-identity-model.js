// The database remains authoritative. Never use a profile or its name for authorization.
export const INDIA_STATES=Object.freeze([
 ["01","Jammu and Kashmir"],["02","Himachal Pradesh"],["03","Punjab"],["04","Chandigarh"],["05","Uttarakhand"],["06","Haryana"],["07","Delhi"],["08","Rajasthan"],["09","Uttar Pradesh"],["10","Bihar"],["11","Sikkim"],["12","Arunachal Pradesh"],["13","Nagaland"],["14","Manipur"],["15","Mizoram"],["16","Tripura"],["17","Meghalaya"],["18","Assam"],["19","West Bengal"],["20","Jharkhand"],["21","Odisha"],["22","Chhattisgarh"],["23","Madhya Pradesh"],["24","Gujarat"],["26","Dadra and Nagar Haveli and Daman and Diu"],["27","Maharashtra"],["29","Karnataka"],["30","Goa"],["31","Lakshadweep"],["32","Kerala"],["33","Tamil Nadu"],["34","Puducherry"],["35","Andaman and Nicobar Islands"],["36","Telangana"],["37","Andhra Pradesh"],["38","Ladakh"]
].map(Object.freeze));
export const stateLabel=code=>INDIA_STATES.find(x=>x[0]===code)?.[1]??null;
export function cleanCustomerName(value){
 if(typeof value!=="string")throw Error("name_invalid");
 const name=value.trim();
 if(!name||Array.from(name).length>120||/[\u0000-\u001f\u007f-\u009f]/u.test(value))throw Error("name_invalid");
 return name;
}
export function validateBillingIdentity(value){
 if(!value||cleanCustomerName(value.billing_name)!==value.billing_name||value.country_code!=="IN"||!stateLabel(value.state_code)||!Number.isSafeInteger(value.revision)||value.revision<1)throw Error("billing_identity_invalid");
 return {billing_name:value.billing_name,country_code:value.country_code,state_code:value.state_code,revision:value.revision};
}
export function validateCustomerIdentity(value){
 if(!value||!(value.display_name===null||typeof value.display_name==="string")||!(value.verified_email===null||typeof value.verified_email==="string"&&value.verified_email.length<=320&&value.verified_email.includes("@"))||!("billing" in value))throw Error("customer_identity_invalid");
 return {display_name:value.display_name,verified_email:value.verified_email,billing:value.billing===null?null:validateBillingIdentity(value.billing)};
}
export function validateBillingCapability(value){
 if(!value||value.mode!=="test"||typeof value.required!=="boolean")throw Error("billing_capability_invalid");
 return value.required;
}
export function billingPurchaseRevision(required,confirmed){
 if(required===false)return null;
 if(required!==true||!Number.isSafeInteger(confirmed)||confirmed<1)throw Error("billing_confirmation_required");
 return confirmed;
}
