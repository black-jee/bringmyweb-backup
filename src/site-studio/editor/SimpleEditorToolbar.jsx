import React from "react";

export default function SimpleEditorToolbar({
  templateName = "Website",
  status = "Your changes are saved",
  onExit,
  actions
}) {
  const statusState = /saving/i.test(status)
    ? "saving"
    : /unsaved|not saved|changes to save/i.test(status)
      ? "unsaved"
      : "saved";

  return <header className="ss-schema-editor__topbar ss-simple-editor-toolbar">
    <button type="button" onClick={onExit} aria-label="Back to My Sites">← My Sites</button>
    <strong>{templateName} Editor</strong>
    <span className="ss-simple-editor-toolbar__status" data-state={statusState} role="status" aria-live="polite">
      <span className="ss-simple-editor-toolbar__status-dot" aria-hidden="true"/>
      {status}
    </span>
    <div className="ss-simple-editor-toolbar__actions">{actions}</div>
  </header>;
}
