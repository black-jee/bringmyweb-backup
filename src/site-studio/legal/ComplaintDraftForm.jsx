import React,{useState} from "react";
import {COMPLAINT_CATEGORIES,prepareComplaintDraft} from "./complaint-draft.js";
const initial={category:"copyright",websiteUrl:"",name:"",email:"",details:"",work:"",authority:"",confirmed:false};
export default function ComplaintDraftForm(){
 const [values,setValues]=useState(initial),[draft,setDraft]=useState(""),[error,setError]=useState(""),[copyStatus,setCopyStatus]=useState("");
 const update=(key,value)=>{setValues(old=>({...old,[key]:value}));setDraft("");setError("");setCopyStatus("");};
 const submit=e=>{e.preventDefault();const result=prepareComplaintDraft(values);setError(result.error||"");setDraft(result.draft||"");setCopyStatus("");};
 return <section className="bmw-legal-policy" id="complaint-draft">
  <h2>Prepare a complaint</h2><p className="bmw-legal-summary">Review demonstration only. Use fictional information. Nothing is submitted or stored by this form. The official reporting mailbox is not yet configured.</p>
  <form className="bmw-legal-complaint" onSubmit={submit}>
   <label>Issue category<select value={values.category} onChange={e=>update("category",e.target.value)}>{Object.entries(COMPLAINT_CATEGORIES).map(([id,label])=><option key={id} value={id}>{label}</option>)}</select></label>
   <label>Affected website URL<input type="url" required maxLength={2048} placeholder="https://example.test/site/my-website" value={values.websiteUrl} onChange={e=>update("websiteUrl",e.target.value)}/></label>
   <label>Reporter name<input required maxLength={120} value={values.name} onChange={e=>update("name",e.target.value)}/></label>
   <label>Contact email<input type="email" required maxLength={254} value={values.email} onChange={e=>update("email",e.target.value)}/></label>
   {values.category==="copyright"&&<>
    <label>Protected work and reference<textarea required maxLength={1000} rows={3} value={values.work} onChange={e=>update("work",e.target.value)}/></label>
    <label>Authority to act for the rights holder<textarea required maxLength={500} rows={2} value={values.authority} onChange={e=>update("authority",e.target.value)}/></label>
   </>}
   <label>Describe the issue<textarea required minLength={10} maxLength={2000} rows={4} value={values.details} onChange={e=>update("details",e.target.value)}/></label>
   <p className="bmw-legal-summary">Do not enter passwords, card details, confidential documents or private access links.</p>
   <label className="bmw-legal-check"><input type="checkbox" checked={values.confirmed} onChange={e=>update("confirmed",e.target.checked)}/> I confirm the information is accurate{values.category==="copyright"?" and believe in good faith the use is unauthorized by the rights holder, its agent or applicable law.":"."}</label>
   {error&&<p role="alert">{error}</p>}
   <button type="submit">Prepare draft</button>
  </form>
  {draft&&<div className="bmw-legal-complaint"><label>Prepared text — not submitted<textarea readOnly rows={12} value={draft}/></label><button type="button" onClick={async()=>{try{await navigator.clipboard.writeText(draft);setCopyStatus("Draft copied. No complaint was sent.");}catch{setCopyStatus("Select and copy the text manually.");}}}>Copy draft</button><p role="status">{copyStatus}</p></div>}
 </section>;
}
