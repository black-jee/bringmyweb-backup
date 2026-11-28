import React, { useMemo, useState } from "react";
import { compileHtmlImport } from "../importer/html-import-compiler.js";
import { IMPORTED_WEBSITE_DEFAULT_DOCUMENT } from "../packages/imported-website/default-document.js";
import ImportedWebsiteRenderer from "../renderer/ImportedWebsiteRenderer.jsx";
import "../site-studio-app.css";

export default function HtmlWebsiteImporter({ onBack, onCreateDraft, busy = false }) {
  const [html, setHtml] = useState("");
  const [extraCss, setExtraCss] = useState("");
  const [compiled, setCompiled] = useState(null);
  const [error, setError] = useState("");
  const [acknowledged, setAcknowledged] = useState(false);
  const [creating, setCreating] = useState(false);
  const analyze = () => {
    setError(""); setCompiled(null); setAcknowledged(false);
    try {
      const result = compileHtmlImport(html, { templateId: "tpl_imported_website_v1" });
      const cssSource = [result.cssSource, extraCss].filter(Boolean).join("\n");
      const document = {
        ...IMPORTED_WEBSITE_DEFAULT_DOCUMENT,
        site: { title: result.template.name, description: result.template.description },
        sections: [{ id: "sec_imported_page", type: "imported_page", enabled: true, props: {
          title: result.template.name,
          treeJson: JSON.stringify(result.document.tree),
          cssSource
        }}],
        metadata: { locale: "en-IN", templatePackageId: "tpl_imported_website_v1", templatePackageVersion: "1.0.0", importedSource: true }
      };
      setCompiled({ ...result, document, warnings: result.warnings });
    } catch (reason) { setError(reason.message || "Could not analyze this HTML source."); }
  };
  const warningCount = compiled?.warnings?.length || 0;
  const create = async () => {
    if (!compiled || (warningCount && !acknowledged) || creating || busy) return;
    setCreating(true); setError("");
    try { await onCreateDraft(compiled.document); }
    catch (reason) { setError(reason.message || "Could not create the imported website draft."); }
    finally { setCreating(false); }
  };
  const preview = useMemo(() => compiled?.document || null, [compiled]);
  return <main className="studio-app studio-template-preview">
    <header className="studio-nav"><button className="studio-back" type="button" onClick={onBack}>← Templates</button><span className="studio-brand">HTML WEBSITE IMPORTER</span><span className="studio-user">Site Studio</span></header>
    <section className="studio-dashboard" style={{maxWidth: "1180px", margin: "0 auto"}}>
      <span className="studio-kicker">SOURCE CONVERSION</span><h1>Bring your existing website</h1>
      <p>Paste the complete HTML source. CSS inside style tags is analyzed and scoped automatically. JavaScript is never executed; unsupported behavior is listed for review.</p>
      <label>Complete HTML source<textarea rows={12} value={html} onChange={(event) => {setHtml(event.target.value);setCompiled(null);}} placeholder="Paste the complete HTML document, including head and body…" /></label>
      <label>Additional CSS (optional)<textarea rows={8} value={extraCss} onChange={(event) => {setExtraCss(event.target.value);setCompiled(null);}} placeholder="Paste external stylesheet contents here if the HTML links to CSS files." /></label>
      <button className="studio-primary" type="button" onClick={analyze} disabled={!html.trim() || busy}>Analyze and build preview</button>
      {error && <div className="studio-alert" role="alert">{error}</div>}
      {compiled && <>
        <div className="studio-success" role="status">Source analyzed · {compiled.statistics.nodes} elements · {compiled.editableFields.length} detected editable fields · {compiled.assets.length} assets · {compiled.interactions.length} interactive controls</div>
        {warningCount > 0 && <section className="studio-alert" aria-label="Conversion warnings"><h2>Review before creating the draft</h2><ul>{compiled.warnings.map((warning,index)=><li key={warning.code+index}><strong>{warning.code.replace(/_/g," ")}</strong>: {warning.detail}</li>)}</ul><label><input type="checkbox" checked={acknowledged} onChange={(event)=>setAcknowledged(event.target.checked)}/> I understand the listed items need manual review and unsupported JavaScript will not run.</label></section>}
        <div className="studio-template-preview-toolbar"><strong>Converted website preview</strong><span>Original source scripts are disabled</span></div>
        <div className="studio-template-preview-frame is-desktop"><ImportedWebsiteRenderer document={preview} preview /></div>
        <button className="studio-primary" type="button" onClick={create} disabled={creating || busy || (warningCount > 0 && !acknowledged)}>{creating || busy ? "Creating private draft…" : "Create editable website draft"}</button>
      </>}
    </section>
  </main>;
}
