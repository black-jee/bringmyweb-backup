import React, { useEffect, useState } from "react";

function formatFieldValue(value) {
  if (value === null || value === undefined) return "";
  return typeof value === "object" ? JSON.stringify(value, null, 2) : String(value);
}

export default function ProfessionalFieldControl({ field, value, structured = false, onCommit, onPendingChange, disabled = false }) {
  const valueSignature = formatFieldValue(value);
  const [draftValue, setDraftValue] = useState(() => valueSignature);
  const [error, setError] = useState("");

  useEffect(() => {
    setDraftValue(valueSignature);
    setError("");
    onPendingChange?.(field.id + ":" + field.path, false);
  }, [valueSignature, onPendingChange]);

  useEffect(() => () => onPendingChange?.(field.id + ":" + field.path, false), [onPendingChange]);

  const commitValue = (nextValue) => {
    try {
      onCommit(nextValue);
      setError("");
      onPendingChange?.(field.id + ":" + field.path, false);
    } catch (reason) {
      onPendingChange?.(field.id + ":" + field.path, true);
      setError(reason.message || "This value is not valid for the selected template.");
    }
  };

  const commit = () => {
    try {
      let nextValue = draftValue;
      if (field.control === "number") {
        if (draftValue.trim() === "") throw new TypeError("Enter a number.");
        nextValue = Number(draftValue);
        if (!Number.isFinite(nextValue)) throw new TypeError("Enter a valid number.");
      } else if (field.control === "textarea" && structured) {
        nextValue = JSON.parse(draftValue);
      }
      commitValue(nextValue);
    } catch (reason) {
      setError(reason instanceof SyntaxError ? "Enter valid JSON for this structured field." : reason.message || "This value is not valid.");
    }
  };

  const label = field.label || field.id || "Template field";
  const lockedControl = ["image-asset", "theme-token"].includes(field.control);

  if (field.control === "toggle") {
    return <label className="professional-field professional-field-toggle">
      <span>{label}</span>
      <input
        type="checkbox"
        checked={value === true}
        disabled={disabled}
        aria-invalid={Boolean(error)}
        onChange={(event) => commitValue(event.target.checked)}
      />
      {error && <small className="professional-field-error" role="alert">{error}</small>}
    </label>;
  }

  if (field.control === "select" && Array.isArray(field.options) && field.options.length) {
    return <label className="professional-field">
      <span>{label}</span>
      <select
        value={draftValue}
        disabled={disabled}
        aria-invalid={Boolean(error)}
        onChange={(event) => {
          setDraftValue(event.target.value);
          commitValue(event.target.value);
        }}
      >
        {field.options.map((option) => {
          const optionValue = typeof option === "object" ? option.value : option;
          const optionLabel = typeof option === "object" ? option.label : option;
          return <option key={String(optionValue)} value={String(optionValue)}>{String(optionLabel)}</option>;
        })}
      </select>
      {error && <small className="professional-field-error" role="alert">{error}</small>}
    </label>;
  }

  const multiline = field.control === "textarea";
  return <label className="professional-field">
    <span>{label}</span>
    {multiline ? (
      <textarea
        rows={field.rows || 4}
        value={draftValue}
        disabled={disabled || lockedControl}
        aria-invalid={Boolean(error)}
        onChange={(event) => { setDraftValue(event.target.value); onPendingChange?.(field.id + ":" + field.path, true); }}
        onBlur={commit}
      />
    ) : (
      <input
        type={field.control === "number" ? "number" : "text"}
        value={draftValue}
        disabled={disabled || lockedControl || field.control === "select"}
        aria-invalid={Boolean(error)}
        onChange={(event) => { setDraftValue(event.target.value); onPendingChange?.(field.id + ":" + field.path, true); }}
        onBlur={commit}
      />
    )}
    {lockedControl && <small>{field.control === "theme-token" ? "Theme-token editing is waiting for the validated design-token document schema." : "The registered asset picker will be connected in a later phase."}</small>}
    {field.control === "select" && !field.options?.length && <small>This package has not registered selectable options for this field.</small>}
    {multiline && structured && <small>Structured value · edit as JSON</small>}
    {error && <small className="professional-field-error" role="alert">{error}</small>}
  </label>;
}
