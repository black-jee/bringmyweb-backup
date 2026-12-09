import React, { useEffect, useState } from "react";

export function OwnerPrivateOffer({ client, row }) {
  const [email, setEmail] = useState("");
  const [offer, setOffer] = useState("");
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState(false);
  async function submit(event) {
    event.preventDefault();
    const values = new FormData(event.currentTarget);
    setBusy(true);
    try {
      const { data,error } = await client.rpc("commercial_test_offer_to_customer", {
        p_email:values.get("email"), p_package:row.package_id, p_days:row.days, p_revision:row.revision,
        p_final_minor:Math.round(Number(values.get("amount"))*100),
        p_expires_at:new Date(values.get("expiry")).toISOString()
      });
      if (error) throw error;
      setOffer(data);
      setNotice("Private test offer saved for this account.");
    } catch { setNotice("Could not save. Verify the registered email, current price and expiry."); }
    finally { setBusy(false); }
  }
  async function lookup() {
    setBusy(true);
    setOffer("");
    try {
      const {data,error} = await client.rpc("commercial_test_lookup_offer",{
        p_email:email,p_package:row.package_id,p_days:row.days
      });
      if (error) throw error;
      setOffer(data?.id || "");
      setNotice(data ? "Stored offer: ₹"+(data.final_minor/100)+" · price revision "+data.revision+" · expires "+new Date(data.expires_at).toLocaleString() : "No unexpired offer for this account and term.");
    } catch { setNotice("Could not look up this offer."); }
    finally { setBusy(false); }
  }
  async function revoke() {
    setBusy(true);
    try {
      const result = await client.rpc("commercial_test_revoke_offer",{p_offer:offer});
      if (result.error) throw result.error;
      setOffer("");
      setNotice("This offer is inactive.");
    } catch { setNotice("Could not revoke the offer. Try again."); }
    finally { setBusy(false); }
  }
  return <details><summary>Assign a private test offer</summary><form onSubmit={submit}>
    <label>Verified customer email<input required name="email" type="email" value={email} disabled={busy} onChange={e=>{setEmail(e.target.value);setOffer("");setNotice("");}}/></label>
    <button type="button" disabled={busy || !email.trim()} onClick={lookup}>Look up existing offer</button>
    <label>Final price (₹)<input required name="amount" type="number" step=".01" min="500" max={(row.standard_minor-1)/100}/></label>
    <label>Expires at (local time)<input required name="expiry" type="datetime-local"/></label>
    <p>Saving replaces this account’s previous offer for this term. The customer sees the lowest eligible draft price.</p>
    <button disabled={busy}>Save private offer</button>
  </form>{offer && <button disabled={busy} onClick={revoke}>Revoke this offer</button>}<p role="status">{notice}</p></details>;
}

export function CustomerPriceReview({ client,draftId,readOnly=false }) {
  const [days,setDays] = useState(90);
  const [reservation,setReservation] = useState(null);
  const [pending,setPending] = useState(false);
  const [ready,setReady] = useState(false);
  const request = React.useRef(null);
  const [refresh,setRefresh] = useState(0);
  const [quote,setQuote] = useState(null);
  const [error,setError] = useState("");
  useEffect(() => {
    let active=true;
    setQuote(null);
    setError("");
    setReady(false);
    if(readOnly){
      client.rpc("commercial_test_review_my_price",{p_draft:draftId,p_days:days}).then(({data,error})=>{
        if(!active)return;
        if(error||data?.review_only!==true||data.currency!=="INR"||data.days!==days||!Number.isInteger(data.due_minor)||data.due_minor<50000||!Number.isInteger(data.renewal_minor)||data.renewal_minor<data.due_minor){setError("Commercial price review unavailable.");return;}
        setQuote(data);setReservation(null);setReady(true);
      }).catch(()=>{if(active)setError("Could not load the review.");});
      return ()=>{active=false;};
    }
    Promise.all([
      client.rpc("commercial_test_prepare_quote",{p_draft:draftId,p_days:days}),
      client.rpc("commercial_test_my_reservation")
    ]).then(([result,existing])=>{
      if (!active) return;
      if (result.error || result.data?.review_only!==true) setError("Commercial price review unavailable.");
      else if (existing.error) setError("Could not check your reserved quote.");
      else {
        setQuote(result.data);
        setReservation(existing.data);
        if (!existing.data) request.current=null;
        setReady(true);
      }
    }).catch(()=>{ if(active) setError("Could not load the review."); });
    return ()=>{ active=false; };
  },[client,draftId,days,refresh,readOnly]);
  async function changeReservation() {
    if(readOnly)return;
    setPending(true);
    setError("");
    try {
      if (reservation) {
        const result = await client.rpc("commercial_test_cancel_reservation",{p_id:reservation.id});
        if (result.error || !result.data) throw new Error();
        request.current=null;
      } else {
        if (request.current?.quote !== quote.quote_id) request.current={quote:quote.quote_id,id:crypto.randomUUID()};
        const result = await client.rpc("commercial_test_reserve_quote",{p_quote:quote.quote_id,p_request:request.current.id});
        if (result.error || result.data?.status !== "reserved") throw new Error();
      }
      setRefresh(value=>value+1);
    } catch {
      setError("Could not confirm the change. Refresh to check your reservation before retrying.");
    } finally { setPending(false); }
  }
  const money = value => (value/100).toLocaleString("en-IN",{style:"currency",currency:"INR"});
  return <section className="bmw-billing-message"><h2>Test price preview</h2>
    <label>Publishing period <select disabled={pending} value={days} onChange={e=>setDays(Number(e.target.value))}><option value={90}>90 days</option><option value={365}>365 days</option></select></label>
    {quote ? <p>{money(quote.due_minor)} · {quote.price_reason} price. Renewal for {quote.days} days at the current draft price is {money(quote.renewal_minor)}.</p> : <p role="status">{error || "Checking your account’s price…"}</p>}
    {ready && reservation && <p role="status">Reserved for this account · {money(reservation.due_minor)} for {reservation.days} days, until {new Date(reservation.expires_at).toLocaleTimeString()}.</p>}
    {!readOnly && ready && quote && <button type="button" className="studio-secondary" disabled={pending} onClick={changeReservation}>{reservation ? "Release reserved quote" : "Reserve test quote"}</button>}
    {quote && error && <p role="alert">{error}</p>}
    {quote?.expires_at && <small>Quote expires {new Date(quote.expires_at).toLocaleString()}.</small>}
    <button type="button" className="studio-secondary" disabled={pending} onClick={()=>setRefresh(value=>value+1)}>Refresh quote</button>
    <p>For review only. New commercial payments are not enabled. Existing checkout uses legacy Test Mode prices; do not use it to test the new commercial prices.</p>
  </section>;
}
