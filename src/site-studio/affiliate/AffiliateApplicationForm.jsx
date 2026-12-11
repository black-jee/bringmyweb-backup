import React,{useState,useRef,useEffect} from "react";
export default function AffiliateApplicationForm({supabase,onSubmitted}){
 const [opened,setOpened]=useState(false),[busy,setBusy]=useState(false),[error,setError]=useState("");
 const lock=useRef(false),alive=useRef(false);
 useEffect(()=>{alive.current=true;return()=>{alive.current=false;};},[]);
 async function submit(e){
  e.preventDefault();if(lock.current)return;
  const f=new FormData(e.currentTarget);
  const get=k=>String(f.get(k)||"").trim();
  if(!/^[+]?[0-9]{10,15}$/.test(get("phone"))){setError("Enter a fictional test contact number of 10–15 digits.");return;}
  const profile=get("profile");
  if(profile&&!/^https:\/\/[^\s]+$/.test(profile)){setError("Use an HTTPS profile URL or leave it blank.");return;}
  lock.current=true;setBusy(true);setError("");
  try{
   const {data,error}=await supabase.rpc("bmw_test_affiliate_apply",{p_name:get("name"),p_phone:get("phone"),p_city:get("city"),p_method:get("method"),p_profile:profile||null,p_summary:get("summary"),p_adult:f.get("adult")==="on",p_consent:f.get("consent")==="on",p_terms_version:"partner-application-test-v1"});
   if(error||typeof data!=="string")throw Error();
   if(alive.current)onSubmitted?.();
  }catch{if(alive.current)setError("Application could not be confirmed. Check your verified email and refresh your account before retrying. Do not enter real test contact or bank details.");}
  finally{lock.current=false;if(alive.current)setBusy(false);}
 }
 if(!opened)return <button type="button" onClick={()=>setOpened(true)}>Complete partner application</button>;
 return <form className="bmw-affiliate-application" onSubmit={submit}>
  <h3>Partner application</h3><p>Testing001 only. Use fictional contact details and promotion information. Your verified sign-in email identifies your account. No bank details or payout credentials are needed now.</p>
  <label>Full name<input name="name" minLength="2" maxLength="100" required disabled={busy}/></label>
  <label>Contact number<input name="phone" type="tel" pattern="[+]?[0-9]{10,15}" maxLength="16" required disabled={busy}/></label>
  <label>City<input name="city" minLength="2" maxLength="100" required disabled={busy}/></label>
  <label>How will you promote BringMyWeb?<select aria-label="How will you promote BringMyWeb?" name="method" required disabled={busy} defaultValue=""><option value="" disabled>Choose a method</option><option value="social">Social media</option><option value="personal">Personal network</option><option value="local">Local businesses</option><option value="marketing">Digital marketing</option><option value="education">Education network</option><option value="other">Other</option></select></label>
  <label>Social profile / website (optional)<input name="profile" type="url" maxLength="500" disabled={busy}/></label>
  <label>Tell us about your audience<textarea name="summary" minLength="20" maxLength="1000" rows="4" required disabled={busy}/></label>
  <div className="bmw-affiliate-test-note"><strong>Test partner rules</strong><p>Approval is required. Only a first eligible verified paid purchase may generate commission. No self-referrals, spam, fake promises or renewal commissions. Test earnings cannot be withdrawn as real money. Application details are available to authorized owner reviewers.</p></div>
  <label><input name="adult" type="checkbox" required disabled={busy}/> I confirm I am at least 18 years old.</label>
  <label><input name="consent" type="checkbox" required disabled={busy}/> I accept these test rules and consent to the owner reviewing the application.</label>
  {error&&<p role="alert">{error}</p>}<div className="bmw-affiliate-actions"><button disabled={busy}>{busy?"Submitting…":"Submit for approval"}</button><button type="button" className="bmw-affiliate-secondary" disabled={busy} onClick={()=>setOpened(false)}>Cancel</button></div>
 </form>;
}
