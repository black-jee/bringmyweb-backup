import React, { useState } from 'react';
import { Icon } from './Icons';

/**
 * Schema-driven Lead Capture Form with client-side validation and clean submission boundary.
 * Does NOT assume a backend; delegates to injected `onSubmit(values, meta)`.
 */
export function DynamicForm({
  formId = 'lead-form',
  fields = [],
  submitLabel = 'Submit Enquiry',
  successTitle = 'Thank You',
  successMessage = 'We have received your request and will follow up shortly.',
  onSubmit,
  layout = 'grid', // 'grid' | 'inline'
  compact = false
}) {
  const [values, setValues] = useState(() =>
    fields.reduce((acc, f) => ({ ...acc, [f.name]: '' }), {})
  );
  const [errors, setErrors] = useState({});
  const [status, setStatus] = useState('idle');
  const [serverError, setServerError] = useState('');

  const validateField = (field, rawVal) => {
    const val = (rawVal || '').trim();
    if (field.required && !val) return `${field.label} is required`;
    if (val && field.type === 'email') {
      const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
      if (!emailRegex.test(val)) return 'Please enter a valid work email';
    }
    if (val && field.type === 'tel') {
      const digits = val.replace(/\D/g, '');
      if (digits.length < 7) return 'Please enter a valid phone number';
    }
    return '';
  };

  const handleChange = (name, value) => {
    setValues((prev) => ({ ...prev, [name]: value }));
    if (errors[name]) {
      const fieldDef = fields.find((f) => f.name === name);
      if (fieldDef) setErrors((prev) => ({ ...prev, [name]: validateField(fieldDef, value) }));
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    const nextErrors = {};
    let hasErrors = false;
    fields.forEach((field) => {
      const err = validateField(field, values[field.name]);
      if (err) { nextErrors[field.name] = err; hasErrors = true; }
    });
    setErrors(nextErrors);
    if (hasErrors) return;
    setStatus('submitting');
    setServerError('');
    try {
      if (typeof onSubmit === 'function') {
        await onSubmit(values, { formId, submittedAt: new Date().toISOString() });
      } else {
        window.dispatchEvent(new CustomEvent('leadflow:formSubmit', {
          detail: { formId, values, submittedAt: new Date().toISOString() }
        }));
      }
      setStatus('success');
    } catch (err) {
      setStatus('error');
      setServerError(err?.message || 'Unable to submit right now. Please try again.');
    }
  };

  if (status === 'success') {
    return (
      <div className="lf-form-success" role="status" aria-live="polite">
        <div className="lf-form-success-icon"><Icon name="check" size={24} /></div>
        <h4 className="lf-h4">{successTitle}</h4>
        <p style={{ color: 'var(--text-secondary)', margin: '0.5rem 0 1.25rem' }}>{successMessage}</p>
        <button type="button" className="lf-btn lf-btn--secondary lf-btn--sm" onClick={() => {
          setValues(fields.reduce((acc, f) => ({ ...acc, [f.name]: '' }), {}));
          setStatus('idle');
        }}>Send Another Enquiry</button>
      </div>
    );
  }

  return (
    <form className={`lf-dynamic-form lf-dynamic-form--${layout} ${compact ? 'lf-dynamic-form--compact' : ''}`} onSubmit={handleSubmit} noValidate>
      <div className="lf-form-grid">
        {fields.map((field) => {
          const inputId = `${formId}-${field.name}`;
          const errorId = `${inputId}-err`;
          const hasError = Boolean(errors[field.name]);
          const spanClass = field.width === 'half' && layout === 'grid' ? 'lf-col-half' : 'lf-col-full';
          return (
            <div key={field.name} className={`lf-field ${spanClass}`}>
              <label htmlFor={inputId} className="lf-label">
                {field.label}{field.required && <span className="lf-label-req" aria-hidden="true">*</span>}
              </label>
              {field.type === 'select' ? (
                <select id={inputId} name={field.name} className="lf-select" value={values[field.name] || ''}
                  onChange={(e) => handleChange(field.name, e.target.value)} required={field.required}
                  aria-invalid={hasError} aria-describedby={hasError ? errorId : undefined}>
                  <option value="">{field.placeholder || 'Select an option'}</option>
                  {(field.options || []).map((opt) => <option key={opt} value={opt}>{opt}</option>)}
                </select>
              ) : field.type === 'textarea' ? (
                <textarea id={inputId} name={field.name} className="lf-textarea" placeholder={field.placeholder}
                  value={values[field.name] || ''} onChange={(e) => handleChange(field.name, e.target.value)}
                  required={field.required} aria-invalid={hasError} aria-describedby={hasError ? errorId : undefined} />
              ) : (
                <input id={inputId} name={field.name} type={field.type || 'text'} className="lf-input"
                  placeholder={field.placeholder} value={values[field.name] || ''}
                  onChange={(e) => handleChange(field.name, e.target.value)} required={field.required}
                  aria-invalid={hasError} aria-describedby={hasError ? errorId : undefined} />
              )}
              {hasError && <span id={errorId} className="lf-field-error" role="alert">{errors[field.name]}</span>}
            </div>
          );
        })}
      </div>
      {status === 'error' && <div className="lf-form-alert" role="alert">{serverError}</div>}
      <button type="submit" className="lf-btn lf-btn--primary lf-btn--lg lf-btn--full" disabled={status === 'submitting'}>
        <span>{status === 'submitting' ? 'Sending Brief...' : submitLabel}</span>
        <Icon name="arrowRight" size={18} />
      </button>
    </form>
  );
}
