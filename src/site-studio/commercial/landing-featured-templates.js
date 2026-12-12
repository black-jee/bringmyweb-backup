// Reviewed build-time marketing configuration; not a commercial authorization.
export const FEATURED_TEMPLATE_LIMIT=4;
export const FEATURED_TEMPLATE_ORDER=Object.freeze(["tpl_biostudio_v1","tpl_skillbridge_education_v1"]);
export const FEATURED_TEMPLATE_CATALOGUE=Object.freeze([
 Object.freeze({packageId:"tpl_biostudio_v1",packageVersion:"1.0.0",schemaVersion:1,registryKey:"BIO_STUDIO_SCHEMA",manifestPath:"bio-studio/schema.json",name:"BioStudio",category:"Products & retail",description:"Show your products and connect directly on WhatsApp.",connection:"WhatsApp contact",icon:"shop"}),
 Object.freeze({packageId:"tpl_skillbridge_education_v1",packageVersion:"1.0.0",schemaVersion:1,registryKey:"SKILLBRIDGE_SCHEMA",manifestPath:"skillbridge-education/schema.json",name:"SkillBridge",category:"Education & coaching",description:"Present your courses and manage submitted enquiries.",connection:"Enquiry management",icon:"education"})
]);
export function selectFeaturedTemplates(order=FEATURED_TEMPLATE_ORDER,catalogue=FEATURED_TEMPLATE_CATALOGUE,releases=[]){
 if(!Array.isArray(order)||!Array.isArray(catalogue)||!Array.isArray(releases))return [];
 const selected=[],seen=new Set();
 for(const id of order){
  if(typeof id!=="string"||seen.has(id))continue;
  seen.add(id);
  const entry=catalogue.find(c=>c?.packageId===id);
  if(!entry||id==="tpl_imported_website_v1"||!entry.name||!entry.category||!entry.description||!entry.connection)continue;
  if(!releases.some(r=>r?.is_active===true&&r.package_id===id&&r.package_version===entry.packageVersion&&r.schema_version===entry.schemaVersion))continue;
  selected.push(entry);
  if(selected.length===FEATURED_TEMPLATE_LIMIT)break;
 }
 return selected;
}
export function featuredSignupHref(packageId){return "/signup?next="+encodeURIComponent("/studio?page=template-preview&template="+packageId);}
export const templateGallerySignupHref="/signup?next="+encodeURIComponent("/studio?page=templates");
// Existing RLS-protected public release catalogue, no customer or financial records.
export async function readFeaturedReleaseRows(client,signal){
 if(!client||signal?.aborted)return [];
 try{
  const ids=[...new Set(FEATURED_TEMPLATE_ORDER)].filter(id=>FEATURED_TEMPLATE_CATALOGUE.some(t=>t.packageId===id));
  if(!ids.length)return [];
  let query=client.from("site_package_releases").select("package_id,package_version,schema_version,is_active").in("package_id",ids).eq("is_active",true).limit(100);
  if(signal)query=query.abortSignal(signal);
  const {data,error}=await query;
  return !signal?.aborted&&!error&&Array.isArray(data)?data:[];
 }catch{return [];}
}
