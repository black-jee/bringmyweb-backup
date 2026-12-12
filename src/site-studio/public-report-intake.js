// Public report intake remains off unless the exact Testing001 Preview origin is approved.
export function reportIntakeReady({enabled,environment,supabaseUrl,siteKey,allowedOrigin,origin}){
 if(enabled!=="true"||environment!=="preview"||supabaseUrl!=="https://vctyqqzedytovfsayqae.supabase.co"||typeof siteKey!=="string"||!siteKey.trim()||typeof origin!=="string"||allowedOrigin!==origin)return false;
 try{const url=new URL(origin);return url.protocol==="https:"&&url.origin===origin&&!url.username&&!url.password;}catch{return false;}
}
export const REPORT_CATEGORIES=Object.freeze([
 ["site_unavailable","Website unavailable"],["broken_link_or_button","Broken link or button"],
 ["display_or_layout","Display or layout issue"],["form_or_enquiry","Form or enquiry issue"],["other","Other problem"]
]);
export function reportPayload({slug,category,pagePath,description,contactEmail,turnstileToken}){
 const text=typeof description==="string"?description.trim():"";
 const email=typeof contactEmail==="string"?contactEmail.trim():"";
 if(typeof slug!=="string"||!/^[a-z0-9][a-z0-9-]{1,78}[a-z0-9]$/.test(slug)||!REPORT_CATEGORIES.some(([id])=>id===category)||!text||text.length>1000||email.length>254||(email&&!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))||typeof turnstileToken!=="string"||!turnstileToken||turnstileToken.length>2048)throw Error("Check the report details and complete the security check.");
 if(typeof pagePath!=="string"||!pagePath.startsWith("/")||pagePath.startsWith("//")||pagePath.length>512||/[?#\\\u0000-\u001f\u007f]/.test(pagePath))throw Error("The current website path is unavailable.");
 return {slug,category,pagePath,description:text,contactEmail:email||null,turnstileToken};
}
