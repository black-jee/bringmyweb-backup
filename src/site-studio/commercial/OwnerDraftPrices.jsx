import { OwnerPrivateOffer } from "./PrivateOfferReview.jsx";
import React, { useCallback, useEffect, useState } from "react";

function PriceForm({ row, client, reload }) {
  const [intro, setIntro] = useState(String(row.first_minor / 100));
  const [standard, setStandard] = useState(String(row.standard_minor / 100));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  async function save(event) {
    event.preventDefault();
    if (busy) return;
    setBusy(true);
    setError("");
    try {
      const result = await client.rpc("commercial_owner_revise_price", {
        p_package: row.package_id, p_days: row.days, p_revision: row.revision,
        p_first_minor: Math.round(Number(intro) * 100),
        p_standard_minor: Math.round(Number(standard) * 100)
      });
      if (result.error) throw result.error;
      await reload("Price revision saved.");
    } catch (reason) {
      setError(reason.code === "40001" ? "Another update was saved. Refresh prices before editing again." : "Could not save these prices. Check both amounts and your owner session.");
    } finally { setBusy(false); }
  }
  return <section><form onSubmit={save}><h3>{row.package_id === "tpl_biostudio_v1" ? "BioStudio" : "SkillBridge"} · {row.days} days</h3>
    <label>First purchase (₹) <input required type="number" min="500" max={standard} step=".01" value={intro} onChange={e => setIntro(e.target.value)}/></label>
    <label>Renewal (₹) <input required type="number" min="500" max="100000" step=".01" value={standard} onChange={e => setStandard(e.target.value)}/></label>
    <button className="bhavishya-secondary" disabled={busy}>{busy ? "Saving…" : "Save price revision"}</button>
    {error && <p role="alert">{error}</p>}
  </form><OwnerPrivateOffer client={client} row={row}/></section>;
}

export default function OwnerDraftPrices({ client }) {
  const [rows, setRows] = useState([]);
  const [notice, setNotice] = useState("Loading prices…");
  const reload = useCallback(async (message = "") => {
    try {
      const { data, error } = await client.rpc("commercial_owner_draft_prices");
      if (error || !Array.isArray(data)) throw new Error();
      setRows(data);
      setNotice(message);
    } catch {
      setRows([]);
      setNotice("Could not load draft prices. Refresh to try again.");
    }
  }, [client]);
  useEffect(() => { void reload(); }, [reload]);
  return <section><h2>Fixed publishing prices</h2><p>Each save creates a new catalogue revision for new quotes. Previously submitted orders and purchased publishing time remain unchanged. Pricing changes do not enable payments.</p>
    <button className="bhavishya-secondary" onClick={() => reload()}>Refresh prices</button><p role="status">{notice}</p>
    {rows.map(row => <PriceForm key={[row.package_id,row.days,row.revision].join("-")} row={row} client={client} reload={reload}/>)}
  </section>;
}
