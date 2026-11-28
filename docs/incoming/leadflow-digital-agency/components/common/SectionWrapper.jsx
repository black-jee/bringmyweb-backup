import React from 'react';

/**
 * Universal section shell for Bring My Web integration.
 * Enforces visibility toggles, anchor IDs, surface color rhythm, and consistent spacing.
 */
export function SectionWrapper({
  id,
  sectionKey,
  variation,
  config = {},
  compact = false,
  className = '',
  children
}) {
  if (config.visible === false) {
    return null;
  }

  const surface = config.surface || 'light';

  return (
    <section
      id={id}
      data-lf-section={sectionKey}
      data-lf-variation={variation}
      data-lf-surface={surface}
      className={`lf-section ${compact ? 'lf-section--compact' : ''} ${className}`.trim()}
    >
      {children}
    </section>
  );
}
