// A website's saved document determines whether its cover needs an inbox.
export function canOpenSiteEnquiries(packageId,document){
 if(packageId==="tpl_biostudio_v1"||!Array.isArray(document?.sections))return false;
 return document.sections.some(s=>s?.enabled!==false&&["enquiry_form","universal_form"].includes(s?.type));
}
