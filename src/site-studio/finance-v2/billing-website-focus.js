// Presentation identity: no payment or publishing authority is derived from names or slugs.
export function billingSiteIdentity(site,id=site?.id){
 const name=typeof site?.name==="string"&&site.name.trim()?site.name.trim():"Saved website";
 const slug=typeof site?.slug==="string"&&site.slug.trim()?site.slug.trim():null;
 return {name,reference:slug||("Website ID: "+(id||"unavailable")),label:name+" — "+(slug||("Website ID: "+(id||"unavailable")))};
}
export function selectedBillingSite(sites,requested){
 return sites.find(s=>s.id===requested)?.id??sites[0]?.id??null;
}
export function billingScopeMatches(row,scope){
 return scope==="all"||row.project_id===scope;
}
