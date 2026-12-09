// Local-only draft preparation. No network requests or persistent storage.
export const COMPLAINT_CATEGORIES = Object.freeze({
 copyright:"Copyright infringement", phishing:"Phishing or impersonation", fraud:"Fraud or scam",
 malware:"Malware", other_unlawful_content:"Other unlawful content"
});
const field=(value,max)=>typeof value==="string"?value.trim().slice(0,max+1):"";
export function prepareComplaintDraft(input={}){
 const category=field(input.category,40);
 if(!Object.hasOwn(COMPLAINT_CATEGORIES,category))return {error:"Choose a report category."};
 let affectedUrl;
 try{
  const raw=field(input.websiteUrl,2048);
  if(raw.length>2048||/[\u0000-\u001f\u007f]/.test(raw))throw Error();
  const url=new URL(raw);
  if(url.protocol!=="https:"||url.username||url.password||!/^\/site\/[a-z0-9][a-z0-9-]{1,78}[a-z0-9]\/?$/i.test(url.pathname))throw Error();
  affectedUrl=url.origin+url.pathname;
 }catch{return {error:"Enter an HTTPS BringMyWeb website link ending in /site/website-name."};}
 const name=field(input.name,120),email=field(input.email,254),details=field(input.details,2000),work=field(input.work,1000),authority=field(input.authority,500);
 if(!name||name.length>120||/[\r\n]/.test(name)||email.length>254||!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))return {error:"Enter a valid name and contact email."};
 if(details.length<10||details.length>2000)return {error:"Describe the issue in 10–2,000 characters."};
 if(category==="copyright"&&(!work||work.length>1000||!authority||authority.length>500))return {error:"Identify the protected work and explain your authority to act."};
 if(input.confirmed!==true)return {error:"Confirm the accuracy of the report."};
 const lines=["BringMyWeb — complaint draft","Category: "+COMPLAINT_CATEGORIES[category],"Affected website: "+affectedUrl,"Name: "+name,"Contact: "+email,"Description:",details];
 if(category==="copyright")lines.push("Protected work:",work,"Authority to act:",authority,"I believe in good faith that the reported use is unauthorized by the rights holder, its agent, or applicable law.");
 lines.push("I confirm the information is accurate to the best of my knowledge.","Electronic signature: "+name,"","Draft only. Additional information may be required under the applicable legal procedure.");
 return {draft:lines.join("\n"),affectedUrl};
}
