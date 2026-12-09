import React, { useEffect, useState } from "react";

export default function TestPartnerRate({ supabase, affiliate, editable = false }) {
  const [rate, setRate] = useState(null);
  const [percent, setPercent] = useState("");
  const [end, setEnd] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  useEffect(() => {
    let active = true;
    supabase.rpc("commercial_test_partner_rate", { p_affiliate: affiliate }).then(({ data, error }) => {
      if (!active) return;
      if (error) setMessage("Could not load the current rate.");
      else { setRate(data / 100); setPercent(String(data / 100)); }
    }).catch(() => { if (active) setMessage("Could not load the current rate."); });
    return () => { active = false; };
  }, [supabase,affiliate]);
  async function save(event) {
    event.preventDefault();
    if (busy) return;
    setBusy(true);
    try {
      const { data, error } = await supabase.rpc("commercial_test_set_partner_rate", {
        p_affiliate: affiliate, p_rate_bps: Math.round(Number(percent)*100),
        p_ends_at: end ? new Date(end).toISOString() : null
      });
      if (error) throw error;
      setRate(data/100);
      setMessage("Rate saved for future test orders.");
    } catch { setMessage("Could not save. Check the rate, end time and owner session."); }
    finally { setBusy(false); }
  }
  return <section><h3>First-purchase commission</h3>
    {rate !== null && <p>Current Test Mode rate · {rate}%</p>}
    {editable && rate !== null && <form onSubmit={save}>
      <label>Commission (%)<input required type="number" min="1" max="30" step=".01" value={percent} onChange={e=>setPercent(e.target.value)}/></label>
      <label>End time (optional)<input type="datetime-local" value={end} onChange={e=>setEnd(e.target.value)}/></label>
      <button disabled={busy}>Save partner rate</button>
    </form>}
    {message && <p role="status">{message}</p>}
  </section>;
}
