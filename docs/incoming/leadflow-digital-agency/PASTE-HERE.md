# LeadFlow source paste file — TEMPORARY

**Purpose:** Paste the remaining Gemini-generated LeadFlow source here in one place. I will split it into the correct individual files in this archive, verify the file set, and then delete this temporary file.

## How to use
1. Open this file on GitHub and choose Edit (pencil).
2. Keep the instructions at the top if convenient, then paste your remaining source below.
3. For every code block, write its intended path as a heading, for example:
   `### components/sections/TestimonialsSection.jsx`
4. Put the complete source in a fenced code block using the right language (`jsx`, `css`, `json`, or `md`).
5. If the content is too large for one edit, split it across multiple saves/messages. Do not overwrite earlier pasted content.
6. Do not paste API keys, passwords, private tokens, customer data, or other secrets.

## IMPORTANT
- This is an intake-only scratch file, not an active template or production file.
- Do not register or deploy anything from this folder.
- I will not delete this file until all pasted content has been safely split into permanent files and checked.
- After the user confirms **Done**, I will audit and integrate only after explicit approval.

---

## Paste remaining source below this line

<!-- BEGIN USER SOURCE -->



LEADFLOW — DIGITAL AGENCY EDITION
Complete Modular Template Package (Part 1: Architecture, Design System, Schema & Core Foundation)
1. Architectural Overview & Integration Philosophy
LeadFlow — Digital Agency Edition is engineered specifically for seamless ingestion into the Bring My Web Universal Template Engine.
Core Architectural Principles
 * Strict Separation of Data and Presentation: Zero hardcoded strings, URLs, or business logic reside inside JSX components. Every component accepts a standardized data prop (structured JSON), a config prop (theme overrides, section surface tone, visibility), and an onFormSubmit callback boundary.
 * Schema-Normalized Content Models: Within any section family (e.g., hero, services, portfolio), every variation consumes the exact same data contract (or a strict subset thereof). Switching a Hero from split-screen to embedded-form or editorial in Bring My Web requires zero data migration or re-entry by the business owner.
 * Intelligent Surface Rhythm (surface prop): Every section supports surface: "dark" | "light" | "tinted". CSS custom properties cascade down from [data-surface="..."] attributes, ensuring automatic contrast compliance, border adaptation, and visual rhythm without duplicating component stylesheets.
 * Zero External Runtime Dependencies: Built using pure React (18+), semantic HTML5, standard SVG icons (self-contained in icons.jsx), and modular CSS with CSS Custom Properties. No external UI libraries, CSS-in-JS runtime overhead, or routing dependencies.
 * Clean Form Integration Boundary: Forms handle client-side schema validation, loading states, error recovery, and accessible feedback locally, delegating payload persistence to an injected onSubmit(payload, meta) handler provided by Bring My Web's form service.
2. Complete Package File Tree
leadflow-digital-agency/
├── package.manifest.json                 # Bring My Web template registry metadata
├── schema/
│   └── template.schema.json              # Full editable field schema, types & defaults
├── data/
│   └── default-content.json              # Realistic agency content ("Vespera Growth Studio")
├── styles/
│   ├── tokens.css                        # Color, typography, spacing, shadow & motion tokens
│   ├── reset-and-base.css                # Scoped base typography, buttons, badges & layout grid
│   └── sections.css                      # Complete responsive styles for all 13 sections & variations
├── components/
│   ├── common/
│   │   ├── SectionWrapper.jsx            # Handles visibility, anchor IDs, surface rhythm & spacing
│   │   ├── Icons.jsx                     # Crisp, custom SVG icon library (24px grid)
│   │   └── DynamicForm.jsx               # Configurable lead-capture engine with validation
│   ├── sections/
│   │   ├── HeaderSection.jsx             # 4 variations: transparent-float, solid-split, minimal-drawer, topbar-cta
│   │   ├── HeroSection.jsx               # 5 variations: split-screen, centered-editorial, embedded-form, dashboard-metrics, visual-showcase
│   │   ├── TrustBarSection.jsx           # 3 variations: logo-ticker, metric-cards, editorial-strip
│   │   ├── ServicesSection.jsx           # 5 variations: three-col-cards, four-col-compact, interactive-tabs, horizontal-editorial, image-led-grid
│   │   ├── AboutSection.jsx              # 3 variations: asymmetric-story, manifesto-metrics, founder-spotlight
│   │   ├── PortfolioSection.jsx          # 4 variations: bento-masonry, case-study-deep, minimal-filter-grid, horizontal-rail
│   │   ├── WhyChooseUsSection.jsx        # 3 variations: comparison-matrix, numbered-pillars, sticky-split-proof
│   │   ├── TestimonialsSection.jsx       # 4 variations: three-col-grid, featured-spotlight, interactive-carousel, compact-wall
│   │   ├── PricingSection.jsx            # 3 variations: three-tier-cards, featured-retainer, scope-comparison-table
│   │   ├── FaqSection.jsx                # 3 variations: split-sticky-accordion, two-col-grid, categorized-tabs
│   │   ├── LeadFormSection.jsx           # 4 variations: split-consultation, centered-card, multi-step-guided, compact-inline-bar
│   │   ├── FinalCtaSection.jsx           # 3 variations: emerald-banner, dark-editorial-card, split-audit-offer
│   │   └── FooterSection.jsx             # 3 variations: multi-col-newsletter, minimal-editorial, dark-agency-grid
│   └── index.js                          # Component registry & variation resolver map
└── docs/
    ├── INTEGRATION_GUIDE.md              # Props contract, form boundary & CSS scoping rules
    ├── VARIATION_MATRIX.md               # Schema compatibility & layout switching guide
    └── ASSET_PROMPTS.md                  # Art direction & generative prompts for all imagery

3. Section & Variation Catalogue (47 Distinct Variations Across 13 Sections)
| # | Section Key | Variations Included (Distinct Layout & Hierarchy) | Primary Conversion Role |
|---|---|---|---|
| 1 | header | solid-split, transparent-float, topbar-cta, minimal-drawer | Persistent navigation & instant consultation trigger |
| 2 | hero | split-screen, embedded-form, dashboard-metrics, centered-editorial, visual-showcase | Immediate value proposition & primary lead capture |
| 3 | trustBar | logo-strip, metric-cards, editorial-proof | Instant authority via verified ROAS/revenue proof |
| 4 | services | three-col-cards, interactive-tabs, horizontal-editorial, image-led-grid, four-col-compact | Capability clarity & service-specific enquiry routing |
| 5 | about | asymmetric-story, manifesto-metrics, founder-spotlight | Humanizing the agency & methodology differentiation |
| 6 | portfolio | bento-masonry, case-study-deep, minimal-filter-grid, horizontal-rail | Tangible revenue outcomes & client proof |
| 7 | whyChooseUs | comparison-matrix, numbered-pillars, sticky-split-proof | Overcoming agency skepticism (vs. traditional shops) |
| 8 | testimonials | featured-spotlight, three-col-grid, interactive-carousel, compact-wall | Third-party validation from CMOs & Founders |
| 9 | pricing | three-tier-cards, featured-retainer, scope-comparison-table | Budget qualification & transparent retainer framing |
| 10 | faq | split-sticky-accordion, two-col-grid, categorized-tabs | Objection handling prior to form submission |
| 11 | leadForm | split-consultation, multi-step-guided, centered-card, compact-inline-bar | High-intent structured lead capture |
| 12 | finalCta | emerald-banner, dark-editorial-card, split-audit-offer | Bottom-of-funnel urgency & free audit hook |
| 13 | footer | multi-col-newsletter, dark-agency-grid, minimal-editorial | Secondary navigation, legal & local presence |
4. Deliverable A & G (Part 1): Design System Tokens & Base CSS
File: styles/tokens.css
/* ==========================================================================
   LEADFLOW — DIGITAL AGENCY EDITION
   Design System Tokens v1.0.0
   ========================================================================== */

:root {
  /* --- Core Brand Palette --- */
  --lf-forest-950: #06140f;      /* Deepest obsidian forest */
  --lf-forest-900: #0b221a;      /* Primary dark surface */
  --lf-forest-850: #102e23;      /* Elevated dark card surface */
  --lf-forest-800: #163d2f;      /* Dark hover / subtle container */
  --lf-forest-700: #1f5441;      /* Muted dark border / badge */

  --lf-charcoal-950: #0d1110;
  --lf-charcoal-900: #141a18;
  --lf-charcoal-800: #222b28;
  --lf-charcoal-600: #4a5752;
  --lf-charcoal-500: #63726c;
  --lf-charcoal-400: #8c9b95;

  /* --- Accents & Highlights --- */
  --lf-emerald-600: #059669;
  --lf-emerald-500: #10b981;     /* Primary brand action emerald */
  --lf-emerald-400: #34d399;     /* Dark-mode text accent */
  --lf-emerald-100: #d1fae5;
  --lf-emerald-50:  #ecfdf5;

  --lf-lime-400:    #a3e635;     /* Sparingly used high-energy highlight */
  --lf-lime-300:    #bef264;
  --lf-lime-500:    #84cc16;

  /* --- Light & Neutral Surfaces --- */
  --lf-white:       #ffffff;
  --lf-offwhite:    #f7f9f8;     /* Warm architectural off-white */
  --lf-stone-100:   #eef2f0;     /* Tinted light surface */
  --lf-stone-200:   #dde4e0;     /* Crisp light border */
  --lf-stone-300:   #c6d1cc;

  /* --- Semantic Status --- */
  --lf-danger-500:  #dc2626;
  --lf-danger-50:   #fef2f2;
  --lf-warning-500: #d97706;

  /* --- Typography Families --- */
  --lf-font-display: 'Plus Jakarta Sans', 'Inter', -apple-system, BlinkMacSystemFont, sans-serif;
  --lf-font-sans:    'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
  --lf-font-mono:    'JetBrains Mono', ui-monospace, SFMono-Regular, monospace;

  /* --- Fluid Type Scale --- */
  --lf-text-xs:   0.75rem;       /* 12px */
  --lf-text-sm:   0.875rem;      /* 14px */
  --lf-text-base: 1rem;          /* 16px */
  --lf-text-lg:   1.125rem;      /* 18px */
  --lf-text-xl:   1.25rem;       /* 20px */
  --lf-text-2xl:  clamp(1.5rem, 2.2vw, 1.875rem);
  --lf-text-3xl:  clamp(1.875rem, 3.2vw, 2.5rem);
  --lf-text-4xl:  clamp(2.25rem, 4.2vw, 3.25rem);
  --lf-text-hero: clamp(2.65rem, 5.2vw, 4.25rem);

  /* --- Spacing & Layout --- */
  --lf-container-max: 1280px;
  --lf-container-pad: clamp(1.25rem, 4vw, 2.5rem);
  --lf-section-py:    clamp(4.5rem, 8vw, 7.5rem);
  --lf-section-py-sm: clamp(2.5rem, 4.5vw, 4rem);

  /* --- Radii --- */
  --lf-radius-sm:   6px;
  --lf-radius-md:   12px;
  --lf-radius-lg:   18px;
  --lf-radius-xl:   26px;
  --lf-radius-pill: 9999px;

  /* --- Elevation Shadows --- */
  --lf-shadow-xs: 0 1px 2px rgba(6, 20, 15, 0.05);
  --lf-shadow-sm: 0 4px 12px -2px rgba(6, 20, 15, 0.06), 0 2px 4px -2px rgba(6, 20, 15, 0.04);
  --lf-shadow-md: 0 14px 32px -6px rgba(6, 20, 15, 0.10), 0 4px 10px -3px rgba(6, 20, 15, 0.05);
  --lf-shadow-lg: 0 24px 54px -12px rgba(6, 20, 15, 0.22);
  --lf-shadow-glow: 0 0 0 4px rgba(16, 185, 129, 0.18);

  /* --- Motion --- */
  --lf-ease-out: cubic-bezier(0.16, 1, 0.3, 1);
  --lf-transition-fast: 160ms var(--lf-ease-out);
  --lf-transition-base: 260ms var(--lf-ease-out);
}

/* ==========================================================================
   SURFACE CONTEXT TOKENS (Enables alternating dark/light/tinted rhythm)
   ========================================================================== */

[data-lf-surface="light"] {
  --surface-bg:          var(--lf-white);
  --surface-card:        var(--lf-offwhite);
  --surface-card-elev:   var(--lf-white);
  --surface-border:      var(--lf-stone-200);
  --surface-border-strong: var(--lf-stone-300);
  --text-primary:        var(--lf-forest-950);
  --text-secondary:      var(--lf-charcoal-600);
  --text-muted:          var(--lf-charcoal-500);
  --accent-text:         var(--lf-emerald-600);
  --badge-bg:            var(--lf-emerald-50);
  --badge-text:          var(--lf-emerald-600);
  --badge-border:        var(--lf-emerald-100);
  --input-bg:            var(--lf-white);
  --input-border:        var(--lf-stone-300);
}

[data-lf-surface="tinted"] {
  --surface-bg:          var(--lf-offwhite);
  --surface-card:        var(--lf-white);
  --surface-card-elev:   var(--lf-white);
  --surface-border:      var(--lf-stone-200);
  --surface-border-strong: var(--lf-stone-300);
  --text-primary:        var(--lf-forest-950);
  --text-secondary:      var(--lf-charcoal-600);
  --text-muted:          var(--lf-charcoal-500);
  --accent-text:         var(--lf-emerald-600);
  --badge-bg:            var(--lf-white);
  --badge-text:          var(--lf-emerald-600);
  --badge-border:        var(--lf-stone-200);
  --input-bg:            var(--lf-white);
  --input-border:        var(--lf-stone-300);
}

[data-lf-surface="dark"] {
  --surface-bg:          var(--lf-forest-950);
  --surface-card:        var(--lf-forest-900);
  --surface-card-elev:   var(--lf-forest-850);
  --surface-border:      rgba(255, 255, 255, 0.10);
  --surface-border-strong: rgba(255, 255, 255, 0.18);
  --text-primary:        #f4f7f5;
  --text-secondary:      #b4c2bc;
  --text-muted:          #85968f;
  --accent-text:         var(--lf-lime-400);
  --badge-bg:            rgba(163, 230, 53, 0.12);
  --badge-text:          var(--lf-lime-400);
  --badge-border:        rgba(163, 230, 53, 0.25);
  --input-bg:            rgba(255, 255, 255, 0.05);
  --input-border:        rgba(255, 255, 255, 0.16);
}

File: styles/reset-and-base.css
/* ==========================================================================
   LEADFLOW — Scoped Base Styles & Reusable Primitives
   ========================================================================== */

.lf-template-root {
  font-family: var(--lf-font-sans);
  color: var(--lf-forest-950);
  background-color: var(--lf-white);
  line-height: 1.6;
  -webkit-font-smoothing: antialiased;
  -moz-osx-font-smoothing: grayscale;
  overflow-x: clip;
}

.lf-template-root *,
.lf-template-root *::before,
.lf-template-root *::after {
  box-sizing: border-box;
}

.lf-section {
  position: relative;
  background-color: var(--surface-bg);
  color: var(--text-primary);
  padding-block: var(--lf-section-py);
  border-bottom: 1px solid var(--surface-border);
  transition: background-color var(--lf-transition-base), color var(--lf-transition-base);
}

.lf-section--compact {
  padding-block: var(--lf-section-py-sm);
}

.lf-container {
  width: 100%;
  max-width: var(--lf-container-max);
  margin-inline: auto;
  padding-inline: var(--lf-container-pad);
}

/* --- Typography --- */
.lf-eyebrow {
  display: inline-flex;
  align-items: center;
  gap: 0.5rem;
  padding: 0.35rem 0.85rem;
  border-radius: var(--lf-radius-pill);
  background: var(--badge-bg);
  color: var(--badge-text);
  border: 1px solid var(--badge-border);
  font-family: var(--lf-font-mono);
  font-size: var(--lf-text-xs);
  font-weight: 600;
  letter-spacing: 0.06em;
  text-transform: uppercase;
  margin-bottom: 1.15rem;
}

.lf-eyebrow-dot {
  width: 6px;
  height: 6px;
  border-radius: 50%;
  background: currentColor;
}

.lf-h1, .lf-h2, .lf-h3, .lf-h4 {
  font-family: var(--lf-font-display);
  font-weight: 700;
  letter-spacing: -0.028em;
  line-height: 1.12;
  color: var(--text-primary);
  margin: 0;
}

.lf-h1 { font-size: var(--lf-text-hero); line-height: 1.06; }
.lf-h2 { font-size: var(--lf-text-3xl); }
.lf-h3 { font-size: var(--lf-text-2xl); line-height: 1.2; }
.lf-h4 { font-size: var(--lf-text-xl); line-height: 1.3; letter-spacing: -0.015em; }

.lf-lead {
  font-size: var(--lf-text-lg);
  color: var(--text-secondary);
  line-height: 1.65;
  max-width: 62ch;
  margin: 0;
}

.lf-section-header {
  display: flex;
  flex-direction: column;
  gap: 0.85rem;
  margin-bottom: clamp(2.5rem, 4.5vw, 3.75rem);
}

.lf-section-header--center {
  align-items: center;
  text-align: center;
}

.lf-section-header--split {
  flex-direction: row;
  justify-content: space-between;
  align-items: flex-end;
  flex-wrap: wrap;
  gap: 1.5rem;
}

/* --- Buttons --- */
.lf-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 0.6rem;
  font-family: var(--lf-font-display);
  font-weight: 600;
  font-size: var(--lf-text-sm);
  line-height: 1;
  padding: 0.95rem 1.55rem;
  border-radius: var(--lf-radius-pill);
  border: 1px solid transparent;
  cursor: pointer;
  text-decoration: none;
  transition: transform var(--lf-transition-fast), background-color var(--lf-transition-fast), box-shadow var(--lf-transition-fast), border-color var(--lf-transition-fast);
  min-height: 46px;
}

.lf-btn:active {
  transform: translateY(1px);
}

.lf-btn--primary {
  background: var(--lf-emerald-500);
  color: var(--lf-forest-950);
  font-weight: 700;
  box-shadow: 0 8px 20px -6px rgba(16, 185, 129, 0.45);
}

.lf-btn--primary:hover {
  background: var(--lf-lime-400);
  transform: translateY(-1px);
  box-shadow: 0 12px 24px -6px rgba(163, 230, 53, 0.45);
}

.lf-btn--dark {
  background: var(--lf-forest-900);
  color: var(--lf-white);
}

.lf-btn--dark:hover {
  background: var(--lf-forest-800);
  transform: translateY(-1px);
}

.lf-btn--secondary {
  background: transparent;
  color: var(--text-primary);
  border-color: var(--surface-border-strong);
}

.lf-btn--secondary:hover {
  background: var(--surface-card);
  border-color: var(--lf-emerald-500);
}

.lf-btn--lg {
  padding: 1.1rem 1.9rem;
  font-size: var(--lf-text-base);
  min-height: 52px;
}

.lf-btn--sm {
  padding: 0.65rem 1.15rem;
  font-size: var(--lf-text-xs);
  min-height: 38px;
}

.lf-btn--full {
  width: 100%;
}

/* --- Cards --- */
.lf-card {
  background: var(--surface-card);
  border: 1px solid var(--surface-border);
  border-radius: var(--lf-radius-lg);
  padding: clamp(1.5rem, 2.5vw, 2.15rem);
  transition: transform var(--lf-transition-base), border-color var(--lf-transition-base), box-shadow var(--lf-transition-base);
}

.lf-card--interactive:hover {
  transform: translateY(-4px);
  border-color: var(--lf-emerald-500);
  box-shadow: var(--lf-shadow-md);
}

.lf-card--elevated {
  background: var(--surface-card-elev);
  box-shadow: var(--lf-shadow-sm);
}

/* --- Form Controls --- */
.lf-field {
  display: flex;
  flex-direction: column;
  gap: 0.45rem;
}

.lf-label {
  font-size: var(--lf-text-xs);
  font-weight: 600;
  color: var(--text-primary);
  letter-spacing: 0.01em;
}

.lf-label-req {
  color: var(--lf-emerald-500);
  margin-left: 2px;
}

.lf-input,
.lf-select,
.lf-textarea {
  width: 100%;
  font-family: var(--lf-font-sans);
  font-size: var(--lf-text-sm);
  color: var(--text-primary);
  background: var(--input-bg);
  border: 1px solid var(--input-border);
  border-radius: var(--lf-radius-md);
  padding: 0.78rem 0.95rem;
  min-height: 44px;
  transition: border-color var(--lf-transition-fast), box-shadow var(--lf-transition-fast);
}

.lf-textarea {
  min-height: 104px;
  resize: vertical;
}

.lf-input:focus,
.lf-select:focus,
.lf-textarea:focus {
  outline: none;
  border-color: var(--lf-emerald-500);
  box-shadow: var(--lf-shadow-glow);
}

.lf-input[aria-invalid="true"],
.lf-select[aria-invalid="true"],
.lf-textarea[aria-invalid="true"] {
  border-color: var(--lf-danger-500);
}

.lf-field-error {
  font-size: var(--lf-text-xs);
  color: var(--lf-danger-500);
  font-weight: 500;
}

/* --- Images --- */
.lf-img-cover {
  width: 100%;
  height: 100%;
  object-fit: cover;
  display: block;
}

@media (prefers-reduced-motion: reduce) {
  .lf-template-root * {
    animation-duration: 0.01ms !important;
    transition-duration: 0.01ms !important;
  }
}

5. Deliverable E: Template Schema & Manifest
File: package.manifest.json
{
  "templateId": "leadflow-digital-agency-v1",
  "name": "LeadFlow — Digital Agency Edition",
  "category": "agency-marketing",
  "version": "1.0.0",
  "engineCompatibility": "bring-my-web-universal-v2",
  "description": "High-converting modular digital marketing agency template featuring alternating deep forest green and crisp architectural light surfaces, 47 layout variations across 13 sections, and a configurable lead-capture system.",
  "designTokens": {
    "primaryColor": "#10b981",
    "darkSurfaceColor": "#06140f",
    "highlightColor": "#a3e635",
    "lightSurfaceColor": "#f7f9f8",
    "fontDisplay": "Plus Jakarta Sans",
    "fontBody": "Inter"
  },
  "sectionOrder": [
    "header",
    "hero",
    "trustBar",
    "services",
    "about",
    "portfolio",
    "whyChooseUs",
    "testimonials",
    "pricing",
    "faq",
    "leadForm",
    "finalCta",
    "footer"
  ]
}

File: schema/template.schema.json
{
  "$schema": "https://bringmyweb.dev/schemas/template-v2.json",
  "templateId": "leadflow-digital-agency-v1",
  "themeSettings": {
    "primaryAccent": { "type": "color", "label": "Primary Emerald Accent", "default": "#10b981" },
    "highlightAccent": { "type": "color", "label": "Energy Highlight (Lime)", "default": "#a3e635" },
    "darkBase": { "type": "color", "label": "Deep Forest Surface", "default": "#06140f" },
    "fontDisplay": { "type": "font", "label": "Heading Font", "default": "Plus Jakarta Sans" },
    "fontBody": { "type": "font", "label": "Body Font", "default": "Inter" }
  },
  "sections": {
    "header": {
      "type": "header",
      "label": "Navigation Header",
      "defaultVariation": "solid-split",
      "supportedVariations": ["solid-split", "transparent-float", "topbar-cta", "minimal-drawer"],
      "config": {
        "visible": { "type": "boolean", "default": true },
        "surface": { "type": "select", "options": ["dark", "light", "tinted"], "default": "dark" },
        "sticky": { "type": "boolean", "default": true }
      },
      "fields": {
        "brandName": { "type": "text", "label": "Agency Name", "required": true },
        "brandTagline": { "type": "text", "label": "Short Tagline (Topbar)", "required": false },
        "logoUrl": { "type": "image", "label": "Logo Mark (Optional)", "required": false },
        "announcementText": { "type": "text", "label": "Topbar Announcement", "required": false },
        "navLinks": {
          "type": "array",
          "label": "Navigation Links",
          "itemSchema": {
            "label": { "type": "text", "required": true },
            "href": { "type": "url", "required": true }
          }
        },
        "primaryCta": {
          "type": "object",
          "fields": {
            "label": { "type": "text", "required": true },
            "href": { "type": "url", "required": true }
          }
        },
        "secondaryCta": {
          "type": "object",
          "fields": {
            "label": { "type": "text", "required": false },
            "href": { "type": "url", "required": false }
          }
        }
      }
    },
    "hero": {
      "type": "hero",
      "label": "Hero Banner",
      "defaultVariation": "split-screen",
      "supportedVariations": ["split-screen", "embedded-form", "dashboard-metrics", "centered-editorial", "visual-showcase"],
      "config": {
        "visible": { "type": "boolean", "default": true },
        "surface": { "type": "select", "options": ["dark", "light", "tinted"], "default": "dark" }
      },
      "fields": {
        "eyebrow": { "type": "text", "label": "Badge / Eyebrow", "required": false },
        "headline": { "type": "text", "label": "Main Headline", "required": true },
        "highlightPhrase": { "type": "text", "label": "Highlighted Phrase in Headline", "required": false },
        "subheadline": { "type": "textarea", "label": "Supporting Subheadline", "required": true },
        "primaryCta": {
          "type": "object",
          "fields": { "label": { "type": "text", "required": true }, "href": { "type": "url", "required": true } }
        },
        "secondaryCta": {
          "type": "object",
          "fields": { "label": { "type": "text", "required": false }, "href": { "type": "url", "required": false } }
        },
        "heroImage": { "type": "image", "label": "Hero Showcase Image", "required": false },
        "heroImageAlt": { "type": "text", "label": "Image Alt Text", "required": false },
        "trustNote": { "type": "text", "label": "Micro Proof Note", "required": false },
        "liveMetrics": {
          "type": "array",
          "label": "Performance KPI Cards",
          "itemSchema": {
            "label": { "type": "text", "required": true },
            "value": { "type": "text", "required": true },
            "delta": { "type": "text", "required": false }
          }
        },
        "embeddedFormConfig": {
          "type": "object",
          "label": "Quick Lead Form Config",
          "fields": {
            "title": { "type": "text", "required": true },
            "subtitle": { "type": "text", "required": false },
            "submitLabel": { "type": "text", "required": true },
            "fields": { "type": "formFieldArray", "required": true }
          }
        }
      }
    },
    "trustBar": {
      "type": "trustBar",
      "label": "Client Logos & Impact Metrics",
      "defaultVariation": "metric-cards",
      "supportedVariations": ["logo-strip", "metric-cards", "editorial-proof"],
      "config": {
        "visible": { "type": "boolean", "default": true },
        "surface": { "type": "select", "options": ["dark", "light", "tinted"], "default": "tinted" }
      },
      "fields": {
        "eyebrow": { "type": "text", "label": "Trust Heading", "required": false },
        "clientNames": {
          "type": "array",
          "label": "Client Brands",
          "itemSchema": {
            "name": { "type": "text", "required": true },
            "sector": { "type": "text", "required": false }
          }
        },
        "stats": {
          "type": "array",
          "label": "Headline Proof Statistics",
          "itemSchema": {
            "value": { "type": "text", "required": true },
            "label": { "type": "text", "required": true },
            "context": { "type": "text", "required": false }
          }
        }
      }
    },
    "services": {
      "type": "services",
      "label": "Services Showcase",
      "defaultVariation": "three-col-cards",
      "supportedVariations": ["three-col-cards", "interactive-tabs", "horizontal-editorial", "image-led-grid", "four-col-compact"],
      "config": {
        "visible": { "type": "boolean", "default": true },
        "surface": { "type": "select", "options": ["dark", "light", "tinted"], "default": "light" }
      },
      "fields": {
        "eyebrow": { "type": "text", "required": false },
        "headline": { "type": "text", "required": true },
        "subheadline": { "type": "textarea", "required": false },
        "items": {
          "type": "array",
          "label": "Service Offerings",
          "itemSchema": {
            "id": { "type": "text", "required": true },
            "icon": { "type": "icon", "required": true },
            "tag": { "type": "text", "required": false },
            "title": { "type": "text", "required": true },
            "summary": { "type": "textarea", "required": true },
            "deliverables": { "type": "stringArray", "required": false },
            "outcomeMetric": { "type": "text", "required": false },
            "imageUrl": { "type": "image", "required": false },
            "ctaLabel": { "type": "text", "required": false },
            "ctaHref": { "type": "url", "required": false }
          }
        }
      }
    },
    "about": {
      "type": "about",
      "label": "About The Agency",
      "defaultVariation": "asymmetric-story",
      "supportedVariations": ["asymmetric-story", "manifesto-metrics", "founder-spotlight"],
      "config": {
        "visible": { "type": "boolean", "default": true },
        "surface": { "type": "select", "options": ["dark", "light", "tinted"], "default": "dark" }
      },
      "fields": {
        "eyebrow": { "type": "text", "required": false },
        "headline": { "type": "text", "required": true },
        "narrative": { "type": "textarea", "required": true },
        "secondaryParagraph": { "type": "textarea", "required": false },
        "imageUrl": { "type": "image", "required": false },
        "imageAlt": { "type": "text", "required": false },
        "founderName": { "type": "text", "required": false },
        "founderRole": { "type": "text", "required": false },
        "founderQuote": { "type": "textarea", "required": false },
        "highlights": {
          "type": "array",
          "itemSchema": {
            "value": { "type": "text", "required": true },
            "label": { "type": "text", "required": true }
          }
        },
        "cta": {
          "type": "object",
          "fields": { "label": { "type": "text", "required": false }, "href": { "type": "url", "required": false } }
        }
      }
    },
    "portfolio": {
      "type": "portfolio",
      "label": "Portfolio & Case Studies",
      "defaultVariation": "bento-masonry",
      "supportedVariations": ["bento-masonry", "case-study-deep", "minimal-filter-grid", "horizontal-rail"],
      "config": {
        "visible": { "type": "boolean", "default": true },
        "surface": { "type": "select", "options": ["dark", "light", "tinted"], "default": "light" }
      },
      "fields": {
        "eyebrow": { "type": "text", "required": false },
        "headline": { "type": "text", "required": true },
        "subheadline": { "type": "textarea", "required": false },
        "projects": {
          "type": "array",
          "itemSchema": {
            "id": { "type": "text", "required": true },
            "client": { "type": "text", "required": true },
            "category": { "type": "text", "required": true },
            "title": { "type": "text", "required": true },
            "challenge": { "type": "textarea", "required": false },
            "solution": { "type": "textarea", "required": true },
            "primaryMetric": { "type": "text", "required": true },
            "primaryMetricLabel": { "type": "text", "required": true },
            "secondaryMetric": { "type": "text", "required": false },
            "imageUrl": { "type": "image", "required": true },
            "featured": { "type": "boolean", "required": false },
            "ctaHref": { "type": "url", "required": false }
          }
        }
      }
    },
    "whyChooseUs": {
      "type": "whyChooseUs",
      "label": "Why Choose Us",
      "defaultVariation": "comparison-matrix",
      "supportedVariations": ["comparison-matrix", "numbered-pillars", "sticky-split-proof"],
      "config": {
        "visible": { "type": "boolean", "default": true },
        "surface": { "type": "select", "options": ["dark", "light", "tinted"], "default": "tinted" }
      },
      "fields": {
        "eyebrow": { "type": "text", "required": false },
        "headline": { "type": "text", "required": true },
        "subheadline": { "type": "textarea", "required": false },
        "pillars": {
          "type": "array",
          "itemSchema": {
            "icon": { "type": "icon", "required": true },
            "title": { "type": "text", "required": true },
            "description": { "type": "textarea", "required": true },
            "agencyStandard": { "type": "text", "required": false },
            "legacyAgencyStandard": { "type": "text", "required": false }
          }
        }
      }
    },
    "testimonials": {
      "type": "testimonials",
      "label": "Client Testimonials",
      "defaultVariation": "featured-spotlight",
      "supportedVariations": ["featured-spotlight", "three-col-grid", "interactive-carousel", "compact-wall"],
      "config": {
        "visible": { "type": "boolean", "default": true },
        "surface": { "type": "select", "options": ["dark", "light", "tinted"], "default": "dark" }
      },
      "fields": {
        "eyebrow": { "type": "text", "required": false },
        "headline": { "type": "text", "required": true },
        "items": {
          "type": "array",
          "itemSchema": {
            "id": { "type": "text", "required": true },
            "quote": { "type": "textarea", "required": true },
            "author": { "type": "text", "required": true },
            "role": { "type": "text", "required": true },
            "company": { "type": "text", "required": true },
            "avatarUrl": { "type": "image", "required": false },
            "resultBadge": { "type": "text", "required": false }
          }
        }
      }
    },
    "pricing": {
      "type": "pricing",
      "label": "Growth Retainers & Packages",
      "defaultVariation": "three-tier-cards",
      "supportedVariations": ["three-tier-cards", "featured-retainer", "scope-comparison-table"],
      "config": {
        "visible": { "type": "boolean", "default": true },
        "surface": { "type": "select", "options": ["dark", "light", "tinted"], "default": "light" }
      },
      "fields": {
        "eyebrow": { "type": "text", "required": false },
        "headline": { "type": "text", "required": true },
        "subheadline": { "type": "textarea", "required": false },
        "billingNote": { "type": "text", "required": false },
        "tiers": {
          "type": "array",
          "itemSchema": {
            "id": { "type": "text", "required": true },
            "name": { "type": "text", "required": true },
            "badge": { "type": "text", "required": false },
            "price": { "type": "text", "required": true },
            "cadence": { "type": "text", "required": false },
            "description": { "type": "textarea", "required": true },
            "recommended": { "type": "boolean", "required": false },
            "features": { "type": "stringArray", "required": true },
            "ctaLabel": { "type": "text", "required": true },
            "ctaHref": { "type": "url", "required": true }
          }
        }
      }
    },
    "faq": {
      "type": "faq",
      "label": "Frequently Asked Questions",
      "defaultVariation": "split-sticky-accordion",
      "supportedVariations": ["split-sticky-accordion", "two-col-grid", "categorized-tabs"],
      "config": {
        "visible": { "type": "boolean", "default": true },
        "surface": { "type": "select", "options": ["dark", "light", "tinted"], "default": "tinted" }
      },
      "fields": {
        "eyebrow": { "type": "text", "required": false },
        "headline": { "type": "text", "required": true },
        "subheadline": { "type": "textarea", "required": false },
        "contactPrompt": { "type": "text", "required": false },
        "contactCtaLabel": { "type": "text", "required": false },
        "contactCtaHref": { "type": "url", "required": false },
        "items": {
          "type": "array",
          "itemSchema": {
            "category": { "type": "text", "required": false },
            "question": { "type": "text", "required": true },
            "answer": { "type": "textarea", "required": true }
          }
        }
      }
    },
    "leadForm": {
      "type": "leadForm",
      "label": "Consultation & Lead Capture Form",
      "defaultVariation": "split-consultation",
      "supportedVariations": ["split-consultation", "multi-step-guided", "centered-card", "compact-inline-bar"],
      "config": {
        "visible": { "type": "boolean", "default": true },
        "surface": { "type": "select", "options": ["dark", "light", "tinted"], "default": "light" }
      },
      "fields": {
        "eyebrow": { "type": "text", "required": false },
        "headline": { "type": "text", "required": true },
        "subheadline": { "type": "textarea", "required": true },
        "expectations": { "type": "stringArray", "required": false },
        "contactEmail": { "type": "text", "required": false },
        "contactPhone": { "type": "text", "required": false },
        "officeLocation": { "type": "text", "required": false },
        "formTitle": { "type": "text", "required": true },
        "submitLabel": { "type": "text", "required": true },
        "successTitle": { "type": "text", "required": true },
        "successMessage": { "type": "textarea", "required": true },
        "fields": {
          "type": "formFieldArray",
          "label": "Configurable Form Fields",
          "itemSchema": {
            "name": { "type": "text", "required": true },
            "label": { "type": "text", "required": true },
            "type": { "type": "select", "options": ["text", "email", "tel", "select", "textarea"], "required": true },
            "placeholder": { "type": "text", "required": false },
            "required": { "type": "boolean", "required": true },
            "width": { "type": "select", "options": ["half", "full"], "required": false },
            "options": { "type": "stringArray", "required": false }
          }
        }
      }
    },
    "finalCta": {
      "type": "finalCta",
      "label": "Final Conversion Banner",
      "defaultVariation": "emerald-banner",
      "supportedVariations": ["emerald-banner", "dark-editorial-card", "split-audit-offer"],
      "config": {
        "visible": { "type": "boolean", "default": true },
        "surface": { "type": "select", "options": ["dark", "light", "tinted"], "default": "dark" }
      },
      "fields": {
        "eyebrow": { "type": "text", "required": false },
        "headline": { "type": "text", "required": true },
        "subheadline": { "type": "textarea", "required": true },
        "primaryCta": {
          "type": "object",
          "fields": { "label": { "type": "text", "required": true }, "href": { "type": "url", "required": true } }
        },
        "secondaryCta": {
          "type": "object",
          "fields": { "label": { "type": "text", "required": false }, "href": { "type": "url", "required": false } }
        },
        "guaranteeNote": { "type": "text", "required": false }
      }
    },
    "footer": {
      "type": "footer",
      "label": "Site Footer",
      "defaultVariation": "multi-col-newsletter",
      "supportedVariations": ["multi-col-newsletter", "dark-agency-grid", "minimal-editorial"],
      "config": {
        "visible": { "type": "boolean", "default": true },
        "surface": { "type": "select", "options": ["dark", "light", "tinted"], "default": "dark" }
      },
      "fields": {
        "brandName": { "type": "text", "required": true },
        "description": { "type": "textarea", "required": true },
        "newsletterTitle": { "type": "text", "required": false },
        "newsletterPlaceholder": { "type": "text", "required": false },
        "newsletterButtonLabel": { "type": "text", "required": false },
        "address": { "type": "text", "required": false },
        "email": { "type": "text", "required": false },
        "phone": { "type": "text", "required": false },
        "columns": {
          "type": "array",
          "itemSchema": {
            "heading": { "type": "text", "required": true },
            "links": {
              "type": "array",
              "itemSchema": { "label": { "type": "text", "required": true }, "href": { "type": "url", "required": true } }
            }
          }
        },
        "socials": {
          "type": "array",
          "itemSchema": {
            "platform": { "type": "text", "required": true },
            "href": { "type": "url", "required": true }
          }
        },
        "copyright": { "type": "text", "required": true }
      }
    }
  }
}

6. Deliverable D: Realistic Default Content (data/default-content.json)
{
  "meta": {
    "agencyName": "Vespera Growth Studio",
    "defaultSurfaceRhythm": [
      "dark", "dark", "tinted", "light", "dark", "light", "tinted", "dark", "light", "tinted", "light", "dark", "dark"
    ]
  },
  "header": {
    "brandName": "Vespera",
    "brandTagline": "Revenue-First Performance & Brand Studio",
    "announcementText": "Q1/Q2 Growth Audits Open — 3 New Partner Slots Available",
    "navLinks": [
      { "label": "Services", "href": "#services" },
      { "label": "Case Studies", "href": "#portfolio" },
      { "label": "Methodology", "href": "#why-us" },
      { "label": "Retainers", "href": "#pricing" },
      { "label": "FAQ", "href": "#faq" }
    ],
    "primaryCta": { "label": "Book Strategy Call", "href": "#contact" },
    "secondaryCta": { "label": "See Results", "href": "#portfolio" }
  },
  "hero": {
    "eyebrow": "B2B & High-Growth Commerce Partner",
    "headline": "We turn ad spend into predictable pipeline.",
    "highlightPhrase": "predictable pipeline.",
    "subheadline": "Vespera combines senior paid acquisition, conversion rate engineering, and high-velocity creative to scale ambitious brands from $2M to $25M+ ARR without wasted budget.",
    "primaryCta": { "label": "Get Your Free Growth Audit", "href": "#contact" },
    "secondaryCta": { "label": "Explore Case Studies", "href": "#portfolio" },
    "heroImage": "https://images.unsplash.com/photo-1551434678-e076c223a692?auto=format&fit=crop&w=1400&q=80",
    "heroImageAlt": "Vespera growth strategists analyzing multi-channel campaign attribution",
    "trustNote": "Trusted by 65+ category leaders across SaaS, FinTech, and Modern Retail",
    "liveMetrics": [
      { "label": "Client Pipeline Generated (12M)", "value": "$142.8M", "delta": "+184% YoY" },
      { "label": "Blended Paid Media ROAS", "value": "4.6x", "delta": "Across $31M Spend" },
      { "label": "Avg. Landing Page Lift", "value": "+41.2%", "delta": "Within 60 Days" }
    ],
    "embeddedFormConfig": {
      "title": "Request a Custom 90-Day Growth Roadmap",
      "subtitle": "Share your goals. A senior strategist will audit your funnel within 24 hours.",
      "submitLabel": "Claim Free Growth Audit",
      "fields": [
        { "name": "fullName", "label": "Full Name", "type": "text", "placeholder": "Elena Rostova", "required": true, "width": "half" },
        { "name": "email", "label": "Work Email", "type": "email", "placeholder": "elena@company.com", "required": true, "width": "half" },
        { "name": "businessName", "label": "Company / Website", "type": "text", "placeholder": "Kinetix Cloud", "required": true, "width": "half" },
        { "name": "budget", "label": "Monthly Ad / Growth Budget", "type": "select", "placeholder": "Select range", "required": true, "width": "half", "options": ["$5k – $15k / mo", "$15k – $40k / mo", "$40k – $100k / mo", "$100k+ / mo"] }
      ]
    }
  },
  "trustBar": {
    "eyebrow": "Verified Performance Across High-Velocity Teams",
    "clientNames": [
      { "name": "KINETIX", "sector": "Enterprise SaaS" },
      { "name": "SOLARIS HEALTH", "sector": "Digital Care" },
      { "name": "VERDANT HOME", "sector": "DTC Commerce" },
      { "name": "NORTHSTAR PAY", "sector": "FinTech" },
      { "name": "ATELIER NORD", "sector": "Luxury Retail" },
      { "name": "STRATA OPS", "sector": "Developer Tools" }
    ],
    "stats": [
      { "value": "4.6x", "label": "Average Blended ROAS", "context": "Verified across Q1–Q4 client cohorts" },
      { "value": "-38%", "label": "Customer Acquisition Cost", "context": "Median reduction after 90 days" },
      { "value": "94%", "label": "Client Retention Rate", "context": "Month-to-month transparent agreements" },
      { "value": "$142M+", "label": "Attributed Client Revenue", "context": "Tracked via server-side attribution" }
    ]
  },
  "services": {
    "eyebrow": "Full-Funnel Capabilities",
    "headline": "Growth systems engineered around unit economics.",
    "subheadline": "We replace fragmented freelancers with an integrated pod of media buyers, CRO engineers, and performance designers.",
    "items": [
      {
        "id": "paid-acquisition",
        "icon": "trendingUp",
        "tag": "Demand Capture & Gen",
        "title": "Paid Search & Paid Social",
        "summary": "Full-funnel media buying across Google, LinkedIn, Meta, and YouTube calibrated to qualified pipeline and contribution margin—not vanity clicks.",
        "deliverables": ["High-intent Google & Bing architecture", "LinkedIn ABM & demand generation", "Server-side CAPI & offline CRM conversion sync"],
        "outcomeMetric": "Avg. 3.9x pipeline-to-spend",
        "imageUrl": "https://images.unsplash.com/photo-1460925895917-afdab827c52f?auto=format&fit=crop&w=900&q=80",
        "ctaLabel": "Discuss Paid Media",
        "ctaHref": "#contact"
      },
      {
        "id": "cro-landing-pages",
        "icon": "zap",
        "tag": "Conversion Engineering",
        "title": "CRO & High-Velocity Landing Pages",
        "summary": "Bespoke landing page systems, A/B experimentation, and checkout/demo-flow optimization that extract more revenue from your existing traffic.",
        "deliverables": ["Custom Figma-to-React funnel pages", "Bi-weekly split testing & heatmaps", "Sub-second page speed optimization"],
        "outcomeMetric": "+41% median conversion lift",
        "imageUrl": "https://images.unsplash.com/photo-1551288049-bebda4e38f71?auto=format&fit=crop&w=900&q=80",
        "ctaLabel": "Audit My Funnel",
        "ctaHref": "#contact"
      },
      {
        "id": "organic-seo-content",
        "icon": "compass",
        "tag": "Compounding Authority",
        "title": "Revenue SEO & Content Engines",
        "summary": "Bottom-of-funnel search dominance, programmatic comparison pages, and executive thought leadership built to capture buyers ready to decide.",
        "deliverables": ["Technical SEO & schema architecture", "High-intent comparison & category hubs", "Digital PR & authoritative link acquisition"],
        "outcomeMetric": "+215% organic demo signups",
        "imageUrl": "https://images.unsplash.com/photo-1542744173-8e7e53415bb0?auto=format&fit=crop&w=900&q=80",
        "ctaLabel": "Scale Organic Traffic",
        "ctaHref": "#contact"
      },
      {
        "id": "creative-studio",
        "icon": "sparkles",
        "tag": "Ad Creative & Brand",
        "title": "Performance Creative Studio",
        "summary": "Thumb-stopping motion ads, founder-led video scripts, and modular static ad systems produced in rapid weekly creative sprints.",
        "deliverables": ["12–20 fresh ad variants monthly", "UGC & executive video scripting", "Creative fatigue & hook-rate analytics"],
        "outcomeMetric": "2.4x higher thumb-stop rate",
        "imageUrl": "https://images.unsplash.com/photo-1522071820081-009f0129c71c?auto=format&fit=crop&w=900&q=80",
        "ctaLabel": "See Creative Process",
        "ctaHref": "#contact"
      }
    ]
  },
  "about": {
    "eyebrow": "Inside Vespera",
    "headline": "Built by operators who got tired of opaque agency retainers.",
    "narrative": "Traditional agencies optimize for billable hours and impression vanity metrics while hiding behind monthly PDF decks. We founded Vespera in 2020 with a single rule: every strategist works directly inside your revenue numbers.",
    "secondaryParagraph": "Every partner gets a dedicated Slack channel, live Looker Studio revenue dashboards, and senior-only execution—no bait-and-switch handoffs to junior account coordinators.",
    "imageUrl": "https://images.unsplash.com/photo-1600880292203-757bb62b4baf?auto=format&fit=crop&w=1100&q=80",
    "imageAlt": "Vespera leadership team reviewing growth roadmap in studio",
    "founderName": "Marcus Vance & Claire Lin",
    "founderRole": "Managing Partners, Vespera Growth Studio",
    "founderQuote": "If a campaign doesn't move net-new revenue or qualified pipeline within 60 days, we kill it and reallocate immediately.",
    "highlights": [
      { "value": "100%", "label": "Senior Strategist Execution" },
      { "value": "< 2 hrs", "label": "Average Slack Response Time" },
      { "value": "30-Day", "label": "Rolling Notice — Zero Lock-In" }
    ],
    "cta": { "label": "Meet Your Growth Pod", "href": "#contact" }
  },
  "portfolio": {
    "eyebrow": "Selected Case Studies",
    "headline": "Proven outcomes, verified in CRM & Stripe.",
    "subheadline": "Explore how we re-architected acquisition and conversion engines for category-defining companies.",
    "projects": [
      {
        "id": "kinetix-cloud",
        "client": "Kinetix Cloud",
        "category": "B2B SaaS",
        "title": "Scaling Enterprise Demo Pipeline 3.4x While Cutting CAC by 42%",
        "challenge": "Kinetix was spending $65k/month on broad search keywords with a 1.1% landing page conversion rate and low SQL qualification.",
        "solution": "Rebuilt paid search around high-intent competitor & workflow terms, launched 6 custom role-based landing pages, and integrated Salesforce offline conversion scoring.",
        "primaryMetric": "+240%",
        "primaryMetricLabel": "Qualified Enterprise Demos",
        "secondaryMetric": "-42% Cost Per SQL",
        "imageUrl": "https://images.unsplash.com/photo-1551288049-bebda4e38f71?auto=format&fit=crop&w=1200&q=80",
        "featured": true,
        "ctaHref": "#contact"
      },
      {
        "id": "verdant-home",
        "client": "Verdant Home",
        "category": "DTC Commerce",
        "title": "From $180k to $920k Monthly Revenue via Creative Testing & CRO",
        "challenge": "Rising Meta CPMs stalled growth and compressed contribution margin during peak seasonal launches.",
        "solution": "Deployed weekly modular video creative sprints paired with a high-converting bundle builder and post-purchase upsell flow.",
        "primaryMetric": "5.1x",
        "primaryMetricLabel": "Blended MER Across Channels",
        "secondaryMetric": "+34% Average Order Value",
        "imageUrl": "https://images.unsplash.com/photo-1618221195710-dd6b41faaea6?auto=format&fit=crop&w=1200&q=80",
        "featured": false,
        "ctaHref": "#contact"
      },
      {
        "id": "northstar-pay",
        "client": "Northstar Pay",
        "category": "FinTech",
        "title": "Capturing #1 Organic & Paid Share for Commercial Treasury Software",
        "challenge": "Competing against legacy banking incumbents with 10x larger media budgets.",
        "solution": "Created an interactive treasury yield calculator, 40+ programmatic comparison pages, and precision LinkedIn ABM campaigns.",
        "primaryMetric": "$18.4M",
        "primaryMetricLabel": "New Annualized TPV Added",
        "secondaryMetric": "312% Organic Traffic Growth",
        "imageUrl": "https://images.unsplash.com/photo-1563986768609-322da13575f3?auto=format&fit=crop&w=1200&q=80",
        "featured": false,
        "ctaHref": "#contact"
      }
    ]
  },
  "whyChooseUs": {
    "eyebrow": "The Vespera Difference",
    "headline": "Why high-growth leaders switch from legacy agencies to us.",
    "subheadline": "We align incentives, speed, and technical rigor around your bottom line.",
    "pillars": [
      {
        "icon": "target",
        "title": "Pipeline & Margin Attribution",
        "description": "We connect ad platforms directly to HubSpot, Salesforce, or Shopify profit margins so every dollar is judged by closed revenue.",
        "agencyStandard": "Live CRM revenue & contribution margin tracking",
        "legacyAgencyStandard": "Monthly PDF reports focused on clicks & CTR"
      },
      {
        "icon": "users",
        "title": "Senior Pod, Zero Junior Handoffs",
        "description": "The strategists who audit your account on our first call are the exact operators managing your campaigns every week.",
        "agencyStandard": "Direct Slack access to senior leads (7+ yrs exp)",
        "legacyAgencyStandard": "Pitched by partners, handed off to junior associates"
      },
      {
        "icon": "zap",
        "title": "7-Day Experimentation Velocity",
        "description": "New ad creatives, landing page variants, and bid hypotheses ship every single week—never waiting for quarterly reviews.",
        "agencyStandard": "Weekly creative & CRO sprint deployments",
        "legacyAgencyStandard": "Sluggish 6-week approval bottlenecks"
      },
      {
        "icon": "shield",
        "title": "100% Asset Ownership & Flexible Terms",
        "description": "You own every ad account, pixel, landing page codebase, and creative file from day one, backed by transparent 30-day terms.",
        "agencyStandard": "Full IP ownership & 30-day rolling flexibility",
        "legacyAgencyStandard": "12-month lock-in contracts & proprietary lockups"
      }
    ]
  },
  "testimonials": {
    "eyebrow": "Client Endorsements",
    "headline": "Hear from the founders and CMOs we partner with.",
    "items": [
      {
        "id": "t1",
        "quote": "Vespera completely transformed how we think about paid acquisition. Within 90 days, our cost per qualified demo dropped by 42% and our sales team had the highest-intent pipeline in company history.",
        "author": "David Chen",
        "role": "VP of Marketing",
        "company": "Kinetix Cloud",
        "avatarUrl": "https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?auto=format&fit=crop&w=300&q=80",
        "resultBadge": "+240% Qualified Demos"
      },
      {
        "id": "t2",
        "quote": "Unlike three previous agencies that burned budget on generic ads, Vespera rebuilt our landing pages first. Our conversion rate jumped from 1.9% to 3.4% before we even scaled spend.",
        "author": "Hannah Lindqvist",
        "role": "Co-Founder & CEO",
        "company": "Verdant Home",
        "avatarUrl": "https://images.unsplash.com/photo-1573496359142-b8d87734a5a2?auto=format&fit=crop&w=300&q=80",
        "resultBadge": "5.1x Blended MER"
      },
      {
        "id": "t3",
        "quote": "Having senior paid search, CRO, and creative strategists in one Slack channel feels like adding a $600k in-house growth team overnight.",
        "author": "Devon Brooks",
        "role": "Chief Revenue Officer",
        "company": "Northstar Pay",
        "avatarUrl": "https://images.unsplash.com/photo-1519085360753-af0119f7cbe7?auto=format&fit=crop&w=300&q=80",
        "resultBadge": "$18.4M New TPV"
      }
    ]
  },
  "pricing": {
    "eyebrow": "Transparent Partnerships",
    "headline": "Structured retainers aligned with your growth stage.",
    "subheadline": "No hidden percentage-of-spend taxes. Predictable monthly investment with senior execution included.",
    "billingNote": "All engagements include full ad account ownership, live Looker Studio reporting, and 30-day flexibility.",
    "tiers": [
      {
        "id": "foundation",
        "name": "Growth Foundation",
        "badge": "Single-Channel Focus",
        "price": "$4,800",
        "cadence": "/ month",
        "description": "Ideal for validated companies ready to turn one core acquisition channel into a repeatable lead or sales engine.",
        "recommended": false,
        "features": [
          "1 Primary Channel (Google Ads, Meta, or LinkedIn)",
          "1 Custom High-Converting Landing Page / Quarter",
          "Server-Side Conversion & CRM Tracking Setup",
          "8 Performance Ad Creative Variants / Month",
          "Bi-Weekly Strategy Calls & Live Dashboard"
        ],
        "ctaLabel": "Start With Foundation",
        "ctaHref": "#contact"
      },
      {
        "id": "scale-pod",
        "name": "Full-Funnel Scale Pod",
        "badge": "Most Popular",
        "price": "$8,500",
        "cadence": "/ month",
        "description": "Our flagship multi-channel growth team combining paid acquisition, continuous CRO testing, and weekly creative sprints.",
        "recommended": true,
        "features": [
          "Up to 3 Paid Channels + Retargeting Architecture",
          "Continuous CRO & 2 Custom Landing Pages / Month",
          "20 Static & Motion Ad Creative Variants / Month",
          "Bottom-of-Funnel SEO & Comparison Content",
          "Dedicated Slack Channel & Weekly Growth Sprints"
        ],
        "ctaLabel": "Book Scale Pod Call",
        "ctaHref": "#contact"
      },
      {
        "id": "enterprise",
        "name": "Market Leader",
        "badge": "Custom Embedded Team",
        "price": "$15,000+",
        "cadence": "/ month",
        "description": "For category leaders deploying $75k+/mo in media spend requiring multi-market attribution and bespoke creative production.",
        "recommended": false,
        "features": [
          "Unlimited Paid Channels & International Expansion",
          "Dedicated Senior Media, CRO & Creative Leads",
          "Custom Interactive Calculators & Funnel Apps",
          "Multi-Touch Attribution & Cohort Modeling",
          "Executive Board Reporting & Priority SLA"
        ],
        "ctaLabel": "Request Custom Scope",
        "ctaHref": "#contact"
      }
    ]
  },
  "faq": {
    "eyebrow": "Common Questions",
    "headline": "Straight answers before we talk.",
    "subheadline": "Everything you need to know about how we work, measure ROI, and onboard new partners.",
    "contactPrompt": "Have a specific question about your funnel or tech stack?",
    "contactCtaLabel": "Ask a Strategist Directly",
    "contactCtaHref": "#contact",
    "items": [
      {
        "category": "Onboarding & Speed",
        "question": "How fast can we launch campaigns after signing on?",
        "answer": "Our onboarding sprint takes 10 business days. During days 1–5 we audit tracking, CRM attribution, and historical unit economics. By day 10, restructured campaigns and initial landing page tests go live."
      },
      {
        "category": "Pricing & Contracts",
        "question": "Do you require long-term 12-month contracts?",
        "answer": "No. After an initial 90-day ramp period—which gives experimentation and creative testing proper statistical runway—all retainers operate on a transparent 30-day rolling notice."
      },
      {
        "category": "Execution",
        "question": "Who actually builds the landing pages and ad creatives?",
        "answer": "Our in-house CRO designers, copywriters, and frontend developers handle everything end-to-end. You never have to chase external freelancers or wait on internal engineering bottlenecks."
      },
      {
        "category": "Minimums",
        "question": "What minimum monthly ad spend do you recommend?",
        "answer": "To generate statistically meaningful conversion data, we work best with businesses investing at least $8,000/month in paid media, or B2B teams with an ACV above $6,000."
      },
      {
        "category": "Ownership",
        "question": "Do we keep all ad accounts, data, and landing pages if we ever part ways?",
        "answer": "100%. Every campaign structure, creative source file, tracking container, and landing page built during our partnership belongs entirely to your company."
      }
    ]
  },
  "leadForm": {
    "eyebrow": "Start Your Growth Audit",
    "headline": "Tell us where you want to take revenue in the next 6 months.",
    "subheadline": "Complete the brief below. A managing partner will review your current acquisition funnel and prepare a custom opportunity breakdown before our call.",
    "expectations": [
      "Detailed audit of your current paid & organic funnel leaks",
      "90-day channel allocation & projected CAC/ROAS benchmarks",
      "Zero high-pressure sales pitch — actionable insights you keep"
    ],
    "contactEmail": "growth@vesperastudio.com",
    "contactPhone": "+1 (415) 890-4310",
    "officeLocation": "548 Market St, Suite 41200, San Francisco, CA",
    "formTitle": "Project & Consultation Brief",
    "submitLabel": "Request Custom Growth Plan",
    "successTitle": "Consultation Brief Received",
    "successMessage": "Thank you! A senior Vespera strategist is reviewing your details and will send calendar options plus preliminary funnel notes within 1 business day.",
    "fields": [
      { "name": "fullName", "label": "Full Name", "type": "text", "placeholder": "Jordan Taylor", "required": true, "width": "half" },
      { "name": "email", "label": "Work Email", "type": "email", "placeholder": "jordan@company.com", "required": true, "width": "half" },
      { "name": "phone", "label": "Phone Number", "type": "tel", "placeholder": "+1 (555) 234-5678", "required": false, "width": "half" },
      { "name": "businessName", "label": "Company / Website URL", "type": "text", "placeholder": "acme.io", "required": true, "width": "half" },
      { "name": "service", "label": "Primary Growth Focus", "type": "select", "placeholder": "Select primary service", "required": true, "width": "half", "options": ["Full-Funnel Growth Pod", "Paid Search & Paid Social", "CRO & Landing Page Redesign", "Revenue SEO & Content", "Performance Ad Creative"] },
      { "name": "budget", "label": "Estimated Monthly Budget", "type": "select", "placeholder": "Select monthly investment", "required": true, "width": "half", "options": ["$5,000 – $15,000 / mo", "$15,000 – $35,000 / mo", "$35,000 – $75,000 / mo", "$75,000+ / mo"] },
      { "name": "description", "label": "Current Goals & Bottlenecks", "type": "textarea", "placeholder": "Share your current monthly revenue, target CPA/ROAS, or biggest growth bottleneck...", "required": true, "width": "full" }
    ]
  },
  "finalCta": {
    "eyebrow": "Ready To Scale?",
    "headline": "Stop guessing which marketing channels actually drive profit.",
    "subheadline": "Book a 30-minute strategy session with a Vespera managing partner and walk away with a clear 90-day execution roadmap.",
    "primaryCta": { "label": "Book Your Free Strategy Call", "href": "#contact" },
    "secondaryCta": { "label": "Review Retainer Packages", "href": "#pricing" },
    "guaranteeNote": "No obligation • Actionable funnel audit included • Direct partner call"
  },
  "footer": {
    "brandName": "Vespera",
    "description": "A senior performance marketing, CRO, and creative studio helping ambitious B2B and commerce brands build predictable, high-margin revenue engines.",
    "newsletterTitle": "Weekly Growth Memo",
    "newsletterPlaceholder": "Enter your work email",
    "newsletterButtonLabel": "Subscribe",
    "address": "548 Market St, Suite 41200, San Francisco, CA 94104",
    "email": "growth@vesperastudio.com",
    "phone": "+1 (415) 890-4310",
    "columns": [
      {
        "heading": "Capabilities",
        "links": [
          { "label": "Paid Search & Social", "href": "#services" },
          { "label": "CRO & Landing Pages", "href": "#services" },
          { "label": "Revenue SEO", "href": "#services" },
          { "label": "Performance Creative", "href": "#services" }
        ]
      },
      {
        "heading": "Agency",
        "links": [
          { "label": "Case Studies", "href": "#portfolio" },
          { "label": "About Vespera", "href": "#about" },
          { "label": "Why Choose Us", "href": "#why-us" },
          { "label": "Retainer Pricing", "href": "#pricing" }
        ]
      },
      {
        "heading": "Resources",
        "links": [
          { "label": "Free Growth Audit", "href": "#contact" },
          { "label": "FAQ", "href": "#faq" },
          { "label": "Privacy Policy", "href": "#privacy" },
          { "label": "Terms of Engagement", "href": "#terms" }
        ]
      }
    ],
    "socials": [
      { "platform": "LinkedIn", "href": "https://linkedin.com" },
      { "platform": "X / Twitter", "href": "https://x.com" },
      { "platform": "YouTube", "href": "https://youtube.com" }
    ],
    "copyright": "© 2026 Vespera Growth Studio LLC. All rights reserved."
  }
}

7. Deliverable B & C (Part 1): Shared Primitives (components/common/)
File: components/common/SectionWrapper.jsx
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

File: components/common/Icons.jsx
import React from 'react';

const ICON_PATHS = {
  trendingUp: (
    <>
      <polyline points="22 7 13.5 15.5 8.5 10.5 2 17" />
      <polyline points="16 7 22 7 22 13" />
    </>
  ),
  zap: <polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2" />,
  compass: (
    <>
      <circle cx="12" cy="12" r="10" />
      <polygon points="16.24 7.76 14.12 14.12 7.76 16.24 9.88 9.88 16.24 7.76" />
    </>
  ),
  sparkles: (
    <>
      <path d="M12 3l1.9 5.8L20 11l-6.1 2.2L12 19l-1.9-5.8L4 11l6.1-2.2L12 3z" />
      <path d="M5 3v4M3 5h4M19 17v4M17 19h4" />
    </>
  ),
  target: (
    <>
      <circle cx="12" cy="12" r="10" />
      <circle cx="12" cy="12" r="6" />
      <circle cx="12" cy="12" r="2" />
    </>
  ),
  users: (
    <>
      <path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" />
      <circle cx="9" cy="7" r="4" />
      <path d="M22 21v-2a4 4 0 0 0-3-3.87" />
      <path d="M16 3.13a4 4 0 0 1 0 7.75" />
    </>
  ),
  shield: <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />,
  arrowRight: (
    <>
      <line x1="5" y1="12" x2="19" y2="12" />
      <polyline points="12 5 19 12 12 19" />
    </>
  ),
  arrowUpRight: (
    <>
      <line x1="7" y1="17" x2="17" y2="7" />
      <polyline points="7 7 17 7 17 17" />
    </>
  ),
  check: <polyline points="20 6 9 17 4 12" />,
  x: (
    <>
      <line x1="18" y1="6" x2="6" y2="18" />
      <line x1="6" y1="6" x2="18" y2="18" />
    </>
  ),
  menu: (
    <>
      <line x1="3" y1="12" x2="21" y2="12" />
      <line x1="3" y1="6" x2="21" y2="6" />
      <line x1="3" y1="18" x2="21" y2="18" />
    </>
  ),
  chevronDown: <polyline points="6 9 12 15 18 9" />,
  chevronLeft: <polyline points="15 18 9 12 15 6" />,
  chevronRight: <polyline points="9 18 15 12 9 6" />,
  quote: (
    <>
      <path d="M3 21c3 0 7-1 7-8V5c0-1.25-.756-2.017-2-2H4c-1.25 0-2 .75-2 1.972V11c0 1.25.75 2 2 2 1 0 1 0 1 1v1c0 1-1 2-2 2s-1 .008-1 1.031V20c0 1 0 1 1 1z" />
      <path d="M15 21c3 0 7-1 7-8V5c0-1.25-.757-2.017-2-2h-4c-1.25 0-2 .75-2 1.972V11c0 1.25.75 2 2 2h.75c0 2.25.25 4-2.75 4v3c0 1 0 1 1 1z" />
    </>
  ),
  mail: (
    <>
      <rect x="2" y="4" width="20" height="16" rx="2" />
      <polyline points="22,6 12,13 2,6" />
    </>
  ),
  phone: <path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7A2 2 0 0 1 22 16.92z" />,
  mapPin: (
    <>
      <path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z" />
      <circle cx="12" cy="10" r="3" />
    </>
  ),
  star: <polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2" />
};

export function Icon({ name = 'sparkles', size = 20, className = '' }) {
  const path = ICON_PATHS[name] || ICON_PATHS.sparkles;
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden="true"
    >
      {path}
    </svg>
  );
}

File: components/common/DynamicForm.jsx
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
  const [status, setStatus] = useState('idle'); // 'idle' | 'submitting' | 'success' | 'error'
  const [serverError, setServerError] = useState('');

  const validateField = (field, rawVal) => {
    const val = (rawVal || '').trim();
    if (field.required && !val) {
      return `${field.label} is required`;
    }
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
      if (fieldDef) {
        setErrors((prev) => ({ ...prev, [name]: validateField(fieldDef, value) }));
      }
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    const nextErrors = {};
    let hasErrors = false;

    fields.forEach((field) => {
      const err = validateField(field, values[field.name]);
      if (err) {
        nextErrors[field.name] = err;
        hasErrors = true;
      }
    });

    setErrors(nextErrors);
    if (hasErrors) return;

    setStatus('submitting');
    setServerError('');

    try {
      if (typeof onSubmit === 'function') {
        await onSubmit(values, { formId, submittedAt: new Date().toISOString() });
      } else {
        // Default integration fallback: dispatches standard DOM CustomEvent for host platform listeners
        window.dispatchEvent(
          new CustomEvent('leadflow:formSubmit', {
            detail: { formId, values, submittedAt: new Date().toISOString() }
          })
        );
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
        <div className="lf-form-success-icon">
          <Icon name="check" size={24} />
        </div>
        <h4 className="lf-h4">{successTitle}</h4>
        <p style={{ color: 'var(--text-secondary)', margin: '0.5rem 0 1.25rem' }}>{successMessage}</p>
        <button
          type="button"
          className="lf-btn lf-btn--secondary lf-btn--sm"
          onClick={() => {
            setValues(fields.reduce((acc, f) => ({ ...acc, [f.name]: '' }), {}));
            setStatus('idle');
          }}
        >
          Send Another Enquiry
        </button>
      </div>
    );
  }

  return (
    <form
      className={`lf-dynamic-form lf-dynamic-form--${layout} ${compact ? 'lf-dynamic-form--compact' : ''}`}
      onSubmit={handleSubmit}
      noValidate
    >
      <div className="lf-form-grid">
        {fields.map((field) => {
          const inputId = `${formId}-${field.name}`;
          const errorId = `${inputId}-err`;
          const hasError = Boolean(errors[field.name]);
          const spanClass = field.width === 'half' && layout === 'grid' ? 'lf-col-half' : 'lf-col-full';

          return (
            <div key={field.name} className={`lf-field ${spanClass}`}>
              <label htmlFor={inputId} className="lf-label">
                {field.label}
                {field.required && <span className="lf-label-req" aria-hidden="true">*</span>}
              </label>

              {field.type === 'select' ? (
                <select
                  id={inputId}
                  name={field.name}
                  className="lf-select"
                  value={values[field.name] || ''}
                  onChange={(e) => handleChange(field.name, e.target.value)}
                  required={field.required}
                  aria-invalid={hasError}
                  aria-describedby={hasError ? errorId : undefined}
                >
                  <option value="">{field.placeholder || 'Select an option'}</option>
                  {(field.options || []).map((opt) => (
                    <option key={opt} value={opt}>
                      {opt}
                    </option>
                  ))}
                </select>
              ) : field.type === 'textarea' ? (
                <textarea
                  id={inputId}
                  name={field.name}
                  className="lf-textarea"
                  placeholder={field.placeholder}
                  value={values[field.name] || ''}
                  onChange={(e) => handleChange(field.name, e.target.value)}
                  required={field.required}
                  aria-invalid={hasError}
                  aria-describedby={hasError ? errorId : undefined}
                />
              ) : (
                <input
                  id={inputId}
                  name={field.name}
                  type={field.type || 'text'}
                  className="lf-input"
                  placeholder={field.placeholder}
                  value={values[field.name] || ''}
                  onChange={(e) => handleChange(field.name, e.target.value)}
                  required={field.required}
                  aria-invalid={hasError}
                  aria-describedby={hasError ? errorId : undefined}
                />
              )}

              {hasError && (
                <span id={errorId} className="lf-field-error" role="alert">
                  {errors[field.name]}
                </span>
              )}
            </div>
          );
        })}
      </div>

      {status === 'error' && (
        <div className="lf-form-alert" role="alert">
          {serverError}
        </div>
      )}

      <button
        type="submit"
        className="lf-btn lf-btn--primary lf-btn--lg lf-btn--full"
        disabled={status === 'submitting'}
      >
        <span>{status === 'submitting' ? 'Sending Brief...' : submitLabel}</span>
        <Icon name="arrowRight" size={18} />
      </button>
    </form>
  );
}

Proceed to Part 2?
Part 1 establishes the Design Tokens (tokens.css), Scoped Base Styles (reset-and-base.css), Complete Template Schema (template.schema.json), Realistic Default JSON (default-content.json), and Core Form & Section Primitives.
In Part 2, I will generate the complete JSX implementation for the first 7 modular sections and all their variations:
 * HeaderSection.jsx (4 variations)
 * HeroSection.jsx (5 variations)
 * TrustBarSection.jsx (3 variations)
 * ServicesSection.jsx (5 variations)
 * AboutSection.jsx (3 variations)
 * PortfolioSection.jsx (4 variations)
 * WhyChooseUsSection.jsx (3 variations)
Reply "Continue to Part 2" (or let me know if you want any adjustments before I generate the section components).


LEADFLOW — DIGITAL AGENCY EDITION
Complete Modular Template Package (Part 2: Core Sections 1–7 & All Variations)
All 7 sections below consume the exact JSON contracts established in schema/template.schema.json and data/default-content.json, inherit surface tokens automatically via SectionWrapper, and support seamless variation switching without data transformation.
1. Header & Navigation (components/sections/HeaderSection.jsx)
4 Distinct Variations:
 * solid-split — Architectural sticky header with left brand mark, centered horizontal navigation, and dual action pills.
 * transparent-float — Floating glassmorphic pill container inset from the viewport top, ideal above dark or visual heroes.
 * topbar-cta — Two-tier conversion header featuring an emerald-accented capacity announcement bar above the main navigation bar.
 * minimal-drawer — Editorial ultra-clean header with brand mark, primary CTA button, and full-height slide-out navigation drawer (great for creative/boutique positioning).
import React, { useState, useEffect } from 'react';
import { Icon } from '../common/Icons';

export function HeaderSection({
  variation = 'solid-split',
  data = {},
  config = {}
}) {
  const [mobileOpen, setMobileOpen] = useState(false);

  useEffect(() => {
    const handleKey = (e) => {
      if (e.key === 'Escape') setMobileOpen(false);
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, []);

  if (config.visible === false) return null;

  const surface = config.surface || 'dark';
  const stickyClass = config.sticky !== false ? 'lf-header--sticky' : '';
  const {
    brandName = 'Vespera',
    brandTagline,
    logoUrl,
    announcementText,
    navLinks = [],
    primaryCta,
    secondaryCta
  } = data;

  const renderLogo = () => (
    <a href="#" className="lf-brand" aria-label={brandName}>
      {logoUrl ? (
        <img src={logoUrl} alt={brandName} className="lf-brand-img" />
      ) : (
        <span className="lf-brand-mark" aria-hidden="true">
          <span className="lf-brand-dot" />
        </span>
      )}
      <span className="lf-brand-text">{brandName}</span>
    </a>
  );

  const renderDrawer = () => (
    <div
      className={`lf-nav-drawer ${mobileOpen ? 'is-open' : ''}`}
      data-lf-surface="dark"
      aria-hidden={!mobileOpen}
    >
      <div className="lf-nav-drawer-backdrop" onClick={() => setMobileOpen(false)} />
      <div className="lf-nav-drawer-panel" role="dialog" aria-label="Navigation Menu">
        <div className="lf-nav-drawer-top">
          {renderLogo()}
          <button
            type="button"
            className="lf-icon-btn"
            onClick={() => setMobileOpen(false)}
            aria-label="Close Menu"
          >
            <Icon name="x" size={22} />
          </button>
        </div>

        <nav className="lf-nav-drawer-links">
          {navLinks.map((link, idx) => (
            <a
              key={idx}
              href={link.href}
              className="lf-nav-drawer-link"
              onClick={() => setMobileOpen(false)}
            >
              <span>{link.label}</span>
              <Icon name="arrowUpRight" size={18} />
            </a>
          ))}
        </nav>

        <div className="lf-nav-drawer-actions">
          {primaryCta?.label && (
            <a
              href={primaryCta.href}
              className="lf-btn lf-btn--primary lf-btn--full"
              onClick={() => setMobileOpen(false)}
            >
              {primaryCta.label}
            </a>
          )}
          {secondaryCta?.label && (
            <a
              href={secondaryCta.href}
              className="lf-btn lf-btn--secondary lf-btn--full"
              onClick={() => setMobileOpen(false)}
            >
              {secondaryCta.label}
            </a>
          )}
        </div>
      </div>
    </div>
  );

  // VARIATION 4: Minimal Editorial + Slide-Out Drawer
  if (variation === 'minimal-drawer') {
    return (
      <>
        <header
          data-lf-section="header"
          data-lf-variation={variation}
          data-lf-surface={surface}
          className={`lf-header lf-header--minimal ${stickyClass}`}
        >
          <div className="lf-container lf-header-inner">
            {renderLogo()}
            {brandTagline && <span className="lf-header-tagline">{brandTagline}</span>}
            <div className="lf-header-actions">
              {primaryCta?.label && (
                <a href={primaryCta.href} className="lf-btn lf-btn--primary lf-btn--sm">
                  {primaryCta.label}
                </a>
              )}
              <button
                type="button"
                className="lf-menu-pill"
                onClick={() => setMobileOpen(true)}
                aria-expanded={mobileOpen}
                aria-label="Open Navigation"
              >
                <span>Menu</span>
                <Icon name="menu" size={18} />
              </button>
            </div>
          </div>
        </header>
        {renderDrawer()}
      </>
    );
  }

  // VARIATION 2: Floating Glass Pill Header
  if (variation === 'transparent-float') {
    return (
      <>
        <header
          data-lf-section="header"
          data-lf-variation={variation}
          data-lf-surface={surface}
          className={`lf-header lf-header--float ${stickyClass}`}
        >
          <div className="lf-container">
            <div className="lf-header-float-bar">
              {renderLogo()}
              <nav className="lf-header-nav" aria-label="Primary Navigation">
                {navLinks.map((link, idx) => (
                  <a key={idx} href={link.href} className="lf-nav-link">
                    {link.label}
                  </a>
                ))}
              </nav>
              <div className="lf-header-actions">
                {primaryCta?.label && (
                  <a href={primaryCta.href} className="lf-btn lf-btn--primary lf-btn--sm">
                    {primaryCta.label}
                  </a>
                )}
                <button
                  type="button"
                  className="lf-icon-btn lf-mobile-trigger"
                  onClick={() => setMobileOpen(true)}
                  aria-label="Open Menu"
                >
                  <Icon name="menu" size={22} />
                </button>
              </div>
            </div>
          </div>
        </header>
        {renderDrawer()}
      </>
    );
  }

  // VARIATION 3: Top Announcement Bar + Split Navigation
  // VARIATION 1: Solid Split Header (Default)
  return (
    <>
      <header
        data-lf-section="header"
        data-lf-variation={variation}
        data-lf-surface={surface}
        className={`lf-header lf-header--${variation} ${stickyClass}`}
      >
        {variation === 'topbar-cta' && announcementText && (
          <div className="lf-header-topbar">
            <div className="lf-container lf-header-topbar-inner">
              <span className="lf-topbar-pulse" aria-hidden="true" />
              <span>{announcementText}</span>
              {primaryCta?.href && (
                <a href={primaryCta.href} className="lf-topbar-link">
                  Claim Slot <Icon name="arrowRight" size={14} />
                </a>
              )}
            </div>
          </div>
        )}

        <div className="lf-container lf-header-inner">
          {renderLogo()}

          <nav className="lf-header-nav" aria-label="Primary Navigation">
            {navLinks.map((link, idx) => (
              <a key={idx} href={link.href} className="lf-nav-link">
                {link.label}
              </a>
            ))}
          </nav>

          <div className="lf-header-actions">
            {secondaryCta?.label && (
              <a href={secondaryCta.href} className="lf-btn lf-btn--secondary lf-btn--sm lf-hide-mobile">
                {secondaryCta.label}
              </a>
            )}
            {primaryCta?.label && (
              <a href={primaryCta.href} className="lf-btn lf-btn--primary lf-btn--sm">
                {primaryCta.label}
              </a>
            )}
            <button
              type="button"
              className="lf-icon-btn lf-mobile-trigger"
              onClick={() => setMobileOpen(true)}
              aria-label="Open Menu"
            >
              <Icon name="menu" size={22} />
            </button>
          </div>
        </div>
      </header>
      {renderDrawer()}
    </>
  );
}

2. Hero Section (components/sections/HeroSection.jsx)
5 Distinct Variations:
 * split-screen — Asymmetric 55/45 layout with highlighted headline typography, dual CTAs, and framed editorial photography overlaid with a floating live-ROAS telemetry badge.
 * embedded-form — Direct-response layout placing a full configurable lead-capture card directly above the fold alongside authority proof points.
 * dashboard-metrics — Executive telemetry layout combining bold value proposition with a 3-card real-time KPI performance cockpit.
 * centered-editorial — High-impact architectural typography layout with centered focal gravity, micro-proof ribbon, and wide panoramic showcase frame below.
 * visual-showcase — Full-bleed atmospheric backdrop with layered dark-emerald gradient mask and left-aligned high-contrast conversion block.
import React from 'react';
import { SectionWrapper } from '../common/SectionWrapper';
import { DynamicForm } from '../common/DynamicForm';
import { Icon } from '../common/Icons';

export function HeroSection({
  variation = 'split-screen',
  data = {},
  config = {},
  onFormSubmit
}) {
  const {
    eyebrow,
    headline = '',
    highlightPhrase = '',
    subheadline,
    primaryCta,
    secondaryCta,
    heroImage,
    heroImageAlt = 'Digital agency performance showcase',
    trustNote,
    liveMetrics = [],
    embeddedFormConfig = {}
  } = data;

  const renderHeadline = () => {
    if (!highlightPhrase || !headline.includes(highlightPhrase)) {
      return <h1 className="lf-h1">{headline}</h1>;
    }
    const parts = headline.split(highlightPhrase);
    return (
      <h1 className="lf-h1">
        {parts[0]}
        <span className="lf-text-highlight">{highlightPhrase}</span>
        {parts.slice(1).join(highlightPhrase)}
      </h1>
    );
  };

  const renderActions = (center = false) => (
    <div className={`lf-hero-actions ${center ? 'lf-hero-actions--center' : ''}`}>
      {primaryCta?.label && (
        <a href={primaryCta.href} className="lf-btn lf-btn--primary lf-btn--lg">
          <span>{primaryCta.label}</span>
          <Icon name="arrowRight" size={18} />
        </a>
      )}
      {secondaryCta?.label && (
        <a href={secondaryCta.href} className="lf-btn lf-btn--secondary lf-btn--lg">
          <span>{secondaryCta.label}</span>
        </a>
      )}
    </div>
  );

  // VARIATION 2: Hero with Embedded Lead Form
  if (variation === 'embedded-form') {
    return (
      <SectionWrapper id="hero" sectionKey="hero" variation={variation} config={config} className="lf-hero">
        <div className="lf-hero-glow" aria-hidden="true" />
        <div className="lf-container lf-hero-grid lf-hero-grid--form">
          <div className="lf-hero-copy">
            {eyebrow && (
              <span className="lf-eyebrow">
                <span className="lf-eyebrow-dot" />
                {eyebrow}
              </span>
            )}
            {renderHeadline()}
            {subheadline && <p className="lf-lead">{subheadline}</p>}

            {liveMetrics.length > 0 && (
              <div className="lf-hero-inline-stats">
                {liveMetrics.slice(0, 3).map((m, i) => (
                  <div key={i} className="lf-hero-inline-stat">
                    <strong>{m.value}</strong>
                    <span>{m.label}</span>
                  </div>
                ))}
              </div>
            )}

            {trustNote && (
              <p className="lf-hero-trust">
                <Icon name="shield" size={16} />
                <span>{trustNote}</span>
              </p>
            )}
          </div>

          <div className="lf-hero-form-card">
            <h2 className="lf-h4">{embeddedFormConfig.title || 'Get Your Free Growth Roadmap'}</h2>
            {embeddedFormConfig.subtitle && (
              <p className="lf-hero-form-sub">{embeddedFormConfig.subtitle}</p>
            )}
            <DynamicForm
              formId="hero-quick-lead"
              fields={embeddedFormConfig.fields || []}
              submitLabel={embeddedFormConfig.submitLabel || 'Request Audit'}
              onSubmit={onFormSubmit}
              compact
            />
          </div>
        </div>
      </SectionWrapper>
    );
  }

  // VARIATION 3: Dashboard & Telemetry Metrics Hero
  if (variation === 'dashboard-metrics') {
    return (
      <SectionWrapper id="hero" sectionKey="hero" variation={variation} config={config} className="lf-hero">
        <div className="lf-hero-glow" aria-hidden="true" />
        <div className="lf-container lf-hero-grid">
          <div className="lf-hero-copy">
            {eyebrow && (
              <span className="lf-eyebrow">
                <span className="lf-eyebrow-dot" />
                {eyebrow}
              </span>
            )}
            {renderHeadline()}
            {subheadline && <p className="lf-lead">{subheadline}</p>}
            {renderActions()}
            {trustNote && <p className="lf-hero-trust">{trustNote}</p>}
          </div>

          <div className="lf-hero-cockpit" aria-label="Agency Performance Telemetry">
            <div className="lf-cockpit-header">
              <span className="lf-cockpit-status">
                <span className="lf-topbar-pulse" /> Verified Partner Attribution
              </span>
              <span className="lf-cockpit-tag">LIVE Q1–Q4</span>
            </div>
            <div className="lf-cockpit-cards">
              {liveMetrics.map((metric, idx) => (
                <div key={idx} className="lf-cockpit-metric">
                  <span className="lf-cockpit-label">{metric.label}</span>
                  <div className="lf-cockpit-row">
                    <strong className="lf-cockpit-val">{metric.value}</strong>
                    {metric.delta && <span className="lf-cockpit-delta">{metric.delta}</span>}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </SectionWrapper>
    );
  }

  // VARIATION 4: Centered Editorial Typography + Panoramic Showcase
  if (variation === 'centered-editorial') {
    return (
      <SectionWrapper id="hero" sectionKey="hero" variation={variation} config={config} className="lf-hero lf-hero--centered">
        <div className="lf-hero-glow lf-hero-glow--center" aria-hidden="true" />
        <div className="lf-container">
          <div className="lf-hero-centered-head">
            {eyebrow && (
              <span className="lf-eyebrow">
                <span className="lf-eyebrow-dot" />
                {eyebrow}
              </span>
            )}
            {renderHeadline()}
            {subheadline && <p className="lf-lead">{subheadline}</p>}
            {renderActions(true)}
            {trustNote && <p className="lf-hero-trust">{trustNote}</p>}
          </div>

          {heroImage && (
            <div className="lf-hero-panoramic">
              <img src={heroImage} alt={heroImageAlt} className="lf-img-cover" />
              {liveMetrics[0] && (
                <div className="lf-hero-float-badge">
                  <span className="lf-float-val">{liveMetrics[0].value}</span>
                  <span className="lf-float-lbl">{liveMetrics[0].label}</span>
                </div>
              )}
            </div>
          )}
        </div>
      </SectionWrapper>
    );
  }

  // VARIATION 5: Full-Bleed Visual Showcase with Atmospheric Overlay
  if (variation === 'visual-showcase') {
    return (
      <SectionWrapper id="hero" sectionKey="hero" variation={variation} config={{ ...config, surface: 'dark' }} className="lf-hero lf-hero--visual">
        {heroImage && (
          <div className="lf-hero-backdrop" aria-hidden="true">
            <img src={heroImage} alt="" className="lf-img-cover" />
            <div className="lf-hero-backdrop-scrim" />
          </div>
        )}
        <div className="lf-container lf-hero-visual-inner">
          <div className="lf-hero-copy lf-hero-copy--wide">
            {eyebrow && (
              <span className="lf-eyebrow">
                <span className="lf-eyebrow-dot" />
                {eyebrow}
              </span>
            )}
            {renderHeadline()}
            {subheadline && <p className="lf-lead">{subheadline}</p>}
            {renderActions()}
            {trustNote && <p className="lf-hero-trust">{trustNote}</p>}
          </div>
        </div>
      </SectionWrapper>
    );
  }

  // VARIATION 1: Split-Screen Editorial + Framed Media & Telemetry Badge (Default)
  return (
    <SectionWrapper id="hero" sectionKey="hero" variation={variation} config={config} className="lf-hero">
      <div className="lf-hero-glow" aria-hidden="true" />
      <div className="lf-container lf-hero-grid">
        <div className="lf-hero-copy">
          {eyebrow && (
            <span className="lf-eyebrow">
              <span className="lf-eyebrow-dot" />
              {eyebrow}
            </span>
          )}
          {renderHeadline()}
          {subheadline && <p className="lf-lead">{subheadline}</p>}
          {renderActions()}
          {trustNote && (
            <p className="lf-hero-trust">
              <Icon name="check" size={16} />
              <span>{trustNote}</span>
            </p>
          )}
        </div>

        <div className="lf-hero-media-wrap">
          {heroImage && (
            <div className="lf-hero-frame">
              <img src={heroImage} alt={heroImageAlt} className="lf-img-cover" />
            </div>
          )}
          {liveMetrics.length > 0 && (
            <div className="lf-hero-floating-card">
              <div className="lf-floating-card-icon">
                <Icon name="trendingUp" size={20} />
              </div>
              <div>
                <span className="lf-floating-card-kicker">{liveMetrics[0].label}</span>
                <div className="lf-floating-card-row">
                  <strong>{liveMetrics[0].value}</strong>
                  {liveMetrics[0].delta && <span className="lf-pill-lime">{liveMetrics[0].delta}</span>}
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </SectionWrapper>
  );
}

3. Trust Indicators & Statistics (components/sections/TrustBarSection.jsx)
3 Distinct Variations:
 * metric-cards — 4-column high-impact KPI proof cards paired with a sleek client wordmark strip.
 * logo-strip — Compact architectural logo/brand wall with sector tags for clean vertical pacing.
 * editorial-proof — Split narrative headline on the left with stacked oversized benchmark numbers on the right.
import React from 'react';
import { SectionWrapper } from '../common/SectionWrapper';

export function TrustBarSection({
  variation = 'metric-cards',
  data = {},
  config = {}
}) {
  const { eyebrow, clientNames = [], stats = [] } = data;

  // VARIATION 2: Compact Brand Logo Wall
  if (variation === 'logo-strip') {
    return (
      <SectionWrapper id="trust" sectionKey="trustBar" variation={variation} config={config} compact>
        <div className="lf-container">
          {eyebrow && <p className="lf-trust-caption">{eyebrow}</p>}
          <div className="lf-logo-wall">
            {clientNames.map((client, idx) => (
              <div key={idx} className="lf-logo-item">
                <span className="lf-logo-wordmark">{client.name}</span>
                {client.sector && <span className="lf-logo-sector">{client.sector}</span>}
              </div>
            ))}
          </div>
        </div>
      </SectionWrapper>
    );
  }

  // VARIATION 3: Editorial Proof Split
  if (variation === 'editorial-proof') {
    return (
      <SectionWrapper id="trust" sectionKey="trustBar" variation={variation} config={config} compact>
        <div className="lf-container lf-trust-editorial">
          <div className="lf-trust-editorial-head">
            {eyebrow && <span className="lf-eyebrow">{eyebrow}</span>}
            <h2 className="lf-h3">Verified outcomes across B2B SaaS, FinTech &amp; High-Growth Commerce.</h2>
          </div>
          <div className="lf-trust-editorial-stats">
            {stats.slice(0, 3).map((stat, idx) => (
              <div key={idx} className="lf-trust-stat-row">
                <span className="lf-stat-big">{stat.value}</span>
                <div>
                  <strong className="lf-stat-title">{stat.label}</strong>
                  {stat.context && <p className="lf-stat-sub">{stat.context}</p>}
                </div>
              </div>
            ))}
          </div>
        </div>
      </SectionWrapper>
    );
  }

  // VARIATION 1: Metric Cards + Client Ribbon (Default)
  return (
    <SectionWrapper id="trust" sectionKey="trustBar" variation={variation} config={config} compact>
      <div className="lf-container">
        {eyebrow && <p className="lf-trust-caption">{eyebrow}</p>}

        {clientNames.length > 0 && (
          <div className="lf-logo-wall lf-logo-wall--subtle">
            {clientNames.map((client, idx) => (
              <div key={idx} className="lf-logo-item">
                <span className="lf-logo-wordmark">{client.name}</span>
              </div>
            ))}
          </div>
        )}

        {stats.length > 0 && (
          <div className="lf-stats-grid">
            {stats.map((stat, idx) => (
              <div key={idx} className="lf-card lf-card--elevated lf-stat-card">
                <span className="lf-stat-big">{stat.value}</span>
                <strong className="lf-stat-title">{stat.label}</strong>
                {stat.context && <span className="lf-stat-sub">{stat.context}</span>}
              </div>
            ))}
          </div>
        )}
      </div>
    </SectionWrapper>
  );
}

4. Services Showcase (components/sections/ServicesSection.jsx)
5 Distinct Variations:
 * three-col-cards — Classic architectural 3-column grid featuring icon badges, outcome metrics, deliverable checklists, and enquiry links.
 * interactive-tabs — Split master-detail capability selector where clicking a service pillar dynamically reveals its deep deliverables, expected ROI metric, and visual preview.
 * horizontal-editorial — Full-width numbered editorial rows (01, 02, 03, 04) with crisp borders, ideal for authoritative agency positioning.
 * image-led-grid — Visual 2x2 showcase pairing campaign/dashboard photography with structured capability tags.
 * four-col-compact — Scannable 4-column overview grid built for rapid capability scanning.
import React, { useState } from 'react';
import { SectionWrapper } from '../common/SectionWrapper';
import { Icon } from '../common/Icons';

export function ServicesSection({
  variation = 'three-col-cards',
  data = {},
  config = {}
}) {
  const { eyebrow, headline, subheadline, items = [] } = data;
  const [activeIndex, setActiveIndex] = useState(0);

  const renderHeader = (align = 'left') => (
    <div className={`lf-section-header ${align === 'center' ? 'lf-section-header--center' : ''}`}>
      {eyebrow && (
        <span className="lf-eyebrow">
          <span className="lf-eyebrow-dot" />
          {eyebrow}
        </span>
      )}
      {headline && <h2 className="lf-h2">{headline}</h2>}
      {subheadline && <p className="lf-lead">{subheadline}</p>}
    </div>
  );

  // VARIATION 2: Interactive Master-Detail Capability Tabs
  if (variation === 'interactive-tabs' && items.length > 0) {
    const activeService = items[activeIndex] || items[0];
    return (
      <SectionWrapper id="services" sectionKey="services" variation={variation} config={config}>
        <div className="lf-container">
          {renderHeader('left')}
          <div className="lf-services-tabs-layout">
            <div className="lf-services-tab-list" role="tablist" aria-label="Agency Services">
              {items.map((item, idx) => {
                const isSelected = idx === activeIndex;
                return (
                  <button
                    key={item.id || idx}
                    type="button"
                    role="tab"
                    aria-selected={isSelected}
                    className={`lf-service-tab-btn ${isSelected ? 'is-active' : ''}`}
                    onClick={() => setActiveIndex(idx)}
                  >
                    <span className="lf-service-tab-num">0{idx + 1}</span>
                    <div className="lf-service-tab-meta">
                      <strong>{item.title}</strong>
                      {item.tag && <span>{item.tag}</span>}
                    </div>
                    <Icon name="arrowRight" size={18} />
                  </button>
                );
              })}
            </div>

            <div className="lf-card lf-card--elevated lf-services-tab-panel" role="tabpanel">
              {activeService.imageUrl && (
                <div className="lf-service-panel-media">
                  <img src={activeService.imageUrl} alt={activeService.title} className="lf-img-cover" />
                  {activeService.outcomeMetric && (
                    <span className="lf-metric-pill">{activeService.outcomeMetric}</span>
                  )}
                </div>
              )}
              <div className="lf-service-panel-body">
                <div className="lf-icon-box">
                  <Icon name={activeService.icon} size={22} />
                </div>
                <h3 className="lf-h3">{activeService.title}</h3>
                <p className="lf-service-desc">{activeService.summary}</p>
                {activeService.deliverables?.length > 0 && (
                  <ul className="lf-check-list">
                    {activeService.deliverables.map((del, dIdx) => (
                      <li key={dIdx}>
                        <Icon name="check" size={16} />
                        <span>{del}</span>
                      </li>
                    ))}
                  </ul>
                )}
                {activeService.ctaLabel && (
                  <a href={activeService.ctaHref || '#contact'} className="lf-btn lf-btn--primary">
                    <span>{activeService.ctaLabel}</span>
                    <Icon name="arrowRight" size={16} />
                  </a>
                )}
              </div>
            </div>
          </div>
        </div>
      </SectionWrapper>
    );
  }

  // VARIATION 3: Horizontal Editorial Numbered Rows
  if (variation === 'horizontal-editorial') {
    return (
      <SectionWrapper id="services" sectionKey="services" variation={variation} config={config}>
        <div className="lf-container">
          {renderHeader('left')}
          <div className="lf-services-rows">
            {items.map((item, idx) => (
              <article key={item.id || idx} className="lf-service-row">
                <div className="lf-service-row-idx">0{idx + 1}</div>
                <div className="lf-service-row-main">
                  {item.tag && <span className="lf-service-tag">{item.tag}</span>}
                  <h3 className="lf-h4">{item.title}</h3>
                  <p className="lf-service-desc">{item.summary}</p>
                </div>
                <div className="lf-service-row-deliverables">
                  {(item.deliverables || []).map((del, dIdx) => (
                    <span key={dIdx} className="lf-chip">{del}</span>
                  ))}
                </div>
                <div className="lf-service-row-action">
                  {item.outcomeMetric && (
                    <span className="lf-outcome-badge">{item.outcomeMetric}</span>
                  )}
                  <a href={item.ctaHref || '#contact'} className="lf-btn lf-btn--secondary lf-btn--sm">
                    <span>{item.ctaLabel || 'Inquire'}</span>
                    <Icon name="arrowUpRight" size={15} />
                  </a>
                </div>
              </article>
            ))}
          </div>
        </div>
      </SectionWrapper>
    );
  }

  // VARIATION 4: Image-Led 2-Column Visual Showcase
  if (variation === 'image-led-grid') {
    return (
      <SectionWrapper id="services" sectionKey="services" variation={variation} config={config}>
        <div className="lf-container">
          {renderHeader('center')}
          <div className="lf-services-visual-grid">
            {items.map((item, idx) => (
              <article key={item.id || idx} className="lf-card lf-card--interactive lf-service-visual-card">
                {item.imageUrl && (
                  <div className="lf-service-visual-img">
                    <img src={item.imageUrl} alt={item.title} className="lf-img-cover" />
                    {item.outcomeMetric && (
                      <span className="lf-metric-pill">{item.outcomeMetric}</span>
                    )}
                  </div>
                )}
                <div className="lf-service-visual-content">
                  <div className="lf-service-card-top">
                    <span className="lf-service-tag">{item.tag}</span>
                  </div>
                  <h3 className="lf-h4">{item.title}</h3>
                  <p className="lf-service-desc">{item.summary}</p>
                  <a href={item.ctaHref || '#contact'} className="lf-link-arrow">
                    <span>{item.ctaLabel || 'Explore Service'}</span>
                    <Icon name="arrowRight" size={16} />
                  </a>
                </div>
              </article>
            ))}
          </div>
        </div>
      </SectionWrapper>
    );
  }

  // VARIATION 5: Four-Column Compact Grid
  // VARIATION 1: Three-Column Service Cards (Default)
  const gridClass = variation === 'four-col-compact' ? 'lf-services-grid--4' : 'lf-services-grid--3';

  return (
    <SectionWrapper id="services" sectionKey="services" variation={variation} config={config}>
      <div className="lf-container">
        {renderHeader('center')}
        <div className={`lf-services-grid ${gridClass}`}>
          {items.map((item, idx) => (
            <article key={item.id || idx} className="lf-card lf-card--interactive lf-service-card">
              <div className="lf-service-card-head">
                <div className="lf-icon-box">
                  <Icon name={item.icon} size={22} />
                </div>
                {item.outcomeMetric && (
                  <span className="lf-outcome-badge">{item.outcomeMetric}</span>
                )}
              </div>

              {item.tag && <span className="lf-service-tag">{item.tag}</span>}
              <h3 className="lf-h4">{item.title}</h3>
              <p className="lf-service-desc">{item.summary}</p>

              {variation !== 'four-col-compact' && item.deliverables?.length > 0 && (
                <ul className="lf-check-list lf-check-list--compact">
                  {item.deliverables.map((del, dIdx) => (
                    <li key={dIdx}>
                      <Icon name="check" size={15} />
                      <span>{del}</span>
                    </li>
                  ))}
                </ul>
              )}

              <div className="lf-service-card-foot">
                <a href={item.ctaHref || '#contact'} className="lf-link-arrow">
                  <span>{item.ctaLabel || 'Learn More'}</span>
                  <Icon name="arrowRight" size={16} />
                </a>
              </div>
            </article>
          ))}
        </div>
      </div>
    </SectionWrapper>
  );
}

5. About The Agency (components/sections/AboutSection.jsx)
3 Distinct Variations:
 * asymmetric-story — Split editorial layout pairing agency studio imagery and an overlaid leadership quote card with operational highlights.
 * manifesto-metrics — Bold single-column editorial manifesto with oversized typographic statement and 3-column operational proof grid below.
 * founder-spotlight — Executive credibility layout highlighting managing partner quote, signature attribution, and core agency operating principles.
import React from 'react';
import { SectionWrapper } from '../common/SectionWrapper';
import { Icon } from '../common/Icons';

export function AboutSection({
  variation = 'asymmetric-story',
  data = {},
  config = {}
}) {
  const {
    eyebrow,
    headline,
    narrative,
    secondaryParagraph,
    imageUrl,
    imageAlt = 'Agency leadership team',
    founderName,
    founderRole,
    founderQuote,
    highlights = [],
    cta
  } = data;

  // VARIATION 2: Editorial Manifesto + Metrics Grid
  if (variation === 'manifesto-metrics') {
    return (
      <SectionWrapper id="about" sectionKey="about" variation={variation} config={config}>
        <div className="lf-container lf-about-manifesto">
          {eyebrow && (
            <span className="lf-eyebrow">
              <span className="lf-eyebrow-dot" />
              {eyebrow}
            </span>
          )}
          <h2 className="lf-h2 lf-manifesto-headline">{headline}</h2>
          <div className="lf-manifesto-cols">
            <p className="lf-lead">{narrative}</p>
            {secondaryParagraph && <p className="lf-lead">{secondaryParagraph}</p>}
          </div>

          {highlights.length > 0 && (
            <div className="lf-about-highlights-bar">
              {highlights.map((h, idx) => (
                <div key={idx} className="lf-about-highlight-item">
                  <strong>{h.value}</strong>
                  <span>{h.label}</span>
                </div>
              ))}
            </div>
          )}

          {cta?.label && (
            <div style={{ marginTop: '2rem' }}>
              <a href={cta.href} className="lf-btn lf-btn--primary">
                <span>{cta.label}</span>
                <Icon name="arrowRight" size={16} />
              </a>
            </div>
          )}
        </div>
      </SectionWrapper>
    );
  }

  // VARIATION 3: Founder Spotlight & Operating Principles
  if (variation === 'founder-spotlight') {
    return (
      <SectionWrapper id="about" sectionKey="about" variation={variation} config={config}>
        <div className="lf-container lf-about-grid">
          <div className="lf-card lf-card--elevated lf-founder-card">
            <div className="lf-icon-box">
              <Icon name="quote" size={22} />
            </div>
            {founderQuote && <blockquote className="lf-founder-quote">“{founderQuote}”</blockquote>}
            <div className="lf-founder-meta">
              {imageUrl && <img src={imageUrl} alt={founderName} className="lf-founder-avatar" />}
              <div>
                {founderName && <strong>{founderName}</strong>}
                {founderRole && <span>{founderRole}</span>}
              </div>
            </div>
          </div>

          <div className="lf-about-copy">
            {eyebrow && (
              <span className="lf-eyebrow">
                <span className="lf-eyebrow-dot" />
                {eyebrow}
              </span>
            )}
            <h2 className="lf-h2">{headline}</h2>
            <p className="lf-lead">{narrative}</p>
            {secondaryParagraph && <p className="lf-body-muted">{secondaryParagraph}</p>}

            <div className="lf-about-mini-stats">
              {highlights.map((h, idx) => (
                <div key={idx} className="lf-about-mini-stat">
                  <strong>{h.value}</strong>
                  <span>{h.label}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </SectionWrapper>
    );
  }

  // VARIATION 1: Asymmetric Studio Story + Overlaid Quote Card (Default)
  return (
    <SectionWrapper id="about" sectionKey="about" variation={variation} config={config}>
      <div className="lf-container lf-about-grid">
        <div className="lf-about-media">
          {imageUrl && (
            <div className="lf-about-img-wrap">
              <img src={imageUrl} alt={imageAlt} className="lf-img-cover" />
            </div>
          )}
          {founderQuote && (
            <div className="lf-about-quote-overlay">
              <p>“{founderQuote}”</p>
              <footer>
                <strong>{founderName}</strong> — <span>{founderRole}</span>
              </footer>
            </div>
          )}
        </div>

        <div className="lf-about-copy">
          {eyebrow && (
            <span className="lf-eyebrow">
              <span className="lf-eyebrow-dot" />
              {eyebrow}
            </span>
          )}
          <h2 className="lf-h2">{headline}</h2>
          <p className="lf-lead">{narrative}</p>
          {secondaryParagraph && <p className="lf-body-muted">{secondaryParagraph}</p>}

          {highlights.length > 0 && (
            <div className="lf-about-mini-stats">
              {highlights.map((h, idx) => (
                <div key={idx} className="lf-about-mini-stat">
                  <strong>{h.value}</strong>
                  <span>{h.label}</span>
                </div>
              ))}
            </div>
          )}

          {cta?.label && (
            <div style={{ marginTop: '1.75rem' }}>
              <a href={cta.href} className="lf-btn lf-btn--primary">
                <span>{cta.label}</span>
                <Icon name="arrowRight" size={16} />
              </a>
            </div>
          )}
        </div>
      </div>
    </SectionWrapper>
  );
}

6. Portfolio & Case Studies (components/sections/PortfolioSection.jsx)
4 Distinct Variations:
 * bento-masonry — Asymmetric featured-lead grid where the featured: true case study spans wide with expanded challenge/solution context while secondary case studies stack cleanly alongside.
 * case-study-deep — Full-width alternating Problem → Execution → Verified Outcome case-study dossiers for high-ticket B2B buyers.
 * minimal-filter-grid — Interactive category filter bar (All, B2B SaaS, DTC Commerce, FinTech, etc.) dynamically filtering clean project cards.
 * horizontal-rail — Smooth horizontally scrollable showcase rail with snap-alignment and oversized KPI callouts.
import React, { useState, useMemo } from 'react';
import { SectionWrapper } from '../common/SectionWrapper';
import { Icon } from '../common/Icons';

export function PortfolioSection({
  variation = 'bento-masonry',
  data = {},
  config = {}
}) {
  const { eyebrow, headline, subheadline, projects = [] } = data;
  const [selectedCategory, setSelectedCategory] = useState('All');

  const categories = useMemo(() => {
    const cats = Array.from(new Set(projects.map((p) => p.category).filter(Boolean)));
    return ['All', ...cats];
  }, [projects]);

  const filteredProjects = useMemo(() => {
    if (selectedCategory === 'All') return projects;
    return projects.filter((p) => p.category === selectedCategory);
  }, [projects, selectedCategory]);

  // VARIATION 2: Deep Problem / Solution Case Study Dossiers
  if (variation === 'case-study-deep') {
    return (
      <SectionWrapper id="portfolio" sectionKey="portfolio" variation={variation} config={config}>
        <div className="lf-container">
          <div className="lf-section-header">
            {eyebrow && (
              <span className="lf-eyebrow">
                <span className="lf-eyebrow-dot" />
                {eyebrow}
              </span>
            )}
            {headline && <h2 className="lf-h2">{headline}</h2>}
            {subheadline && <p className="lf-lead">{subheadline}</p>}
          </div>

          <div className="lf-dossier-list">
            {projects.map((proj, idx) => (
              <article key={proj.id || idx} className="lf-card lf-card--elevated lf-dossier-card">
                <div className="lf-dossier-media">
                  <img src={proj.imageUrl} alt={proj.title} className="lf-img-cover" />
                  <span className="lf-category-pill">{proj.category}</span>
                </div>
                <div className="lf-dossier-body">
                  <span className="lf-dossier-client">{proj.client}</span>
                  <h3 className="lf-h3">{proj.title}</h3>

                  <div className="lf-dossier-grid">
                    {proj.challenge && (
                      <div>
                        <strong className="lf-dossier-label">The Bottleneck</strong>
                        <p>{proj.challenge}</p>
                      </div>
                    )}
                    <div>
                      <strong className="lf-dossier-label">Execution &amp; Architecture</strong>
                      <p>{proj.solution}</p>
                    </div>
                  </div>

                  <div className="lf-dossier-metrics">
                    <div className="lf-dossier-kpi">
                      <strong>{proj.primaryMetric}</strong>
                      <span>{proj.primaryMetricLabel}</span>
                    </div>
                    {proj.secondaryMetric && (
                      <div className="lf-dossier-kpi">
                        <strong>{proj.secondaryMetric}</strong>
                        <span>Secondary Impact</span>
                      </div>
                    )}
                    <a href={proj.ctaHref || '#contact'} className="lf-btn lf-btn--primary lf-btn--sm">
                      <span>Replicate This Result</span>
                      <Icon name="arrowUpRight" size={16} />
                    </a>
                  </div>
                </div>
              </article>
            ))}
          </div>
        </div>
      </SectionWrapper>
    );
  }

  // VARIATION 3: Interactive Category Filter Grid
  if (variation === 'minimal-filter-grid') {
    return (
      <SectionWrapper id="portfolio" sectionKey="portfolio" variation={variation} config={config}>
        <div className="lf-container">
          <div className="lf-section-header lf-section-header--split">
            <div>
              {eyebrow && (
                <span className="lf-eyebrow">
                  <span className="lf-eyebrow-dot" />
                  {eyebrow}
                </span>
              )}
              {headline && <h2 className="lf-h2">{headline}</h2>}
            </div>

            <div className="lf-filter-pills" role="tablist" aria-label="Filter projects by industry">
              {categories.map((cat) => (
                <button
                  key={cat}
                  type="button"
                  role="tab"
                  aria-selected={selectedCategory === cat}
                  className={`lf-filter-pill ${selectedCategory === cat ? 'is-active' : ''}`}
                  onClick={() => setSelectedCategory(cat)}
                >
                  {cat}
                </button>
              ))}
            </div>
          </div>

          <div className="lf-portfolio-grid">
            {filteredProjects.map((proj, idx) => (
              <article key={proj.id || idx} className="lf-card lf-card--interactive lf-project-card">
                <div className="lf-project-img">
                  <img src={proj.imageUrl} alt={proj.title} className="lf-img-cover" />
                  <span className="lf-category-pill">{proj.category}</span>
                </div>
                <div className="lf-project-body">
                  <div className="lf-project-kpi-bar">
                    <strong>{proj.primaryMetric}</strong>
                    <span>{proj.primaryMetricLabel}</span>
                  </div>
                  <span className="lf-project-client">{proj.client}</span>
                  <h3 className="lf-h4">{proj.title}</h3>
                  <p className="lf-service-desc">{proj.solution}</p>
                </div>
              </article>
            ))}
          </div>
        </div>
      </SectionWrapper>
    );
  }

  // VARIATION 4: Horizontal Showcase Rail
  if (variation === 'horizontal-rail') {
    return (
      <SectionWrapper id="portfolio" sectionKey="portfolio" variation={variation} config={config}>
        <div className="lf-container">
          <div className="lf-section-header">
            {eyebrow && (
              <span className="lf-eyebrow">
                <span className="lf-eyebrow-dot" />
                {eyebrow}
              </span>
            )}
            {headline && <h2 className="lf-h2">{headline}</h2>}
            {subheadline && <p className="lf-lead">{subheadline}</p>}
          </div>

          <div className="lf-portfolio-rail">
            {projects.map((proj, idx) => (
              <article key={proj.id || idx} className="lf-card lf-card--elevated lf-rail-card">
                <div className="lf-rail-img">
                  <img src={proj.imageUrl} alt={proj.title} className="lf-img-cover" />
                  <span className="lf-category-pill">{proj.category}</span>
                </div>
                <div className="lf-rail-body">
                  <div className="lf-project-kpi-bar">
                    <strong>{proj.primaryMetric}</strong>
                    <span>{proj.primaryMetricLabel}</span>
                  </div>
                  <span className="lf-project-client">{proj.client}</span>
                  <h3 className="lf-h4">{proj.title}</h3>
                  <p className="lf-service-desc">{proj.solution}</p>
                  <a href={proj.ctaHref || '#contact'} className="lf-link-arrow">
                    <span>Request Similar Strategy</span>
                    <Icon name="arrowRight" size={16} />
                  </a>
                </div>
              </article>
            ))}
          </div>
        </div>
      </SectionWrapper>
    );
  }

  // VARIATION 1: Asymmetric Bento Masonry (Default)
  return (
    <SectionWrapper id="portfolio" sectionKey="portfolio" variation={variation} config={config}>
      <div className="lf-container">
        <div className="lf-section-header lf-section-header--split">
          <div>
            {eyebrow && (
              <span className="lf-eyebrow">
                <span className="lf-eyebrow-dot" />
                {eyebrow}
              </span>
            )}
            {headline && <h2 className="lf-h2">{headline}</h2>}
          </div>
          {subheadline && <p className="lf-lead">{subheadline}</p>}
        </div>

        <div className="lf-bento-grid">
          {projects.map((proj, idx) => {
            const isFeatured = proj.featured || idx === 0;
            return (
              <article
                key={proj.id || idx}
                className={`lf-card lf-card--interactive lf-bento-card ${isFeatured ? 'lf-bento-card--featured' : ''}`}
              >
                <div className="lf-bento-img">
                  <img src={proj.imageUrl} alt={proj.title} className="lf-img-cover" />
                  <span className="lf-category-pill">{proj.category}</span>
                </div>

                <div className="lf-bento-content">
                  <div className="lf-project-kpi-bar">
                    <strong>{proj.primaryMetric}</strong>
                    <span>{proj.primaryMetricLabel}</span>
                    {proj.secondaryMetric && (
                      <span className="lf-outcome-badge">{proj.secondaryMetric}</span>
                    )}
                  </div>
                  <span className="lf-project-client">{proj.client}</span>
                  <h3 className="lf-h4">{proj.title}</h3>
                  <p className="lf-service-desc">{proj.solution}</p>
                  <a href={proj.ctaHref || '#contact'} className="lf-link-arrow">
                    <span>Book Strategy Breakdown</span>
                    <Icon name="arrowUpRight" size={16} />
                  </a>
                </div>
              </article>
            );
          })}
        </div>
      </div>
    </SectionWrapper>
  );
}

7. Why Choose Us (components/sections/WhyChooseUsSection.jsx)
3 Distinct Variations:
 * comparison-matrix — High-converting side-by-side comparison table contrasting the agency's operating standard against traditional legacy agencies.
 * numbered-pillars — Clean 2x2 architectural grid with oversized structural numerals and crisp icon badges.
 * sticky-split-proof — Sticky left-hand positioning headline paired with a vertical stack of detailed differentiation cards on the right.
import React from 'react';
import { SectionWrapper } from '../common/SectionWrapper';
import { Icon } from '../common/Icons';

export function WhyChooseUsSection({
  variation = 'comparison-matrix',
  data = {},
  config = {}
}) {
  const { eyebrow, headline, subheadline, pillars = [] } = data;

  // VARIATION 2: Numbered Architectural Pillars
  if (variation === 'numbered-pillars') {
    return (
      <SectionWrapper id="why-us" sectionKey="whyChooseUs" variation={variation} config={config}>
        <div className="lf-container">
          <div className="lf-section-header lf-section-header--center">
            {eyebrow && (
              <span className="lf-eyebrow">
                <span className="lf-eyebrow-dot" />
                {eyebrow}
              </span>
            )}
            {headline && <h2 className="lf-h2">{headline}</h2>}
            {subheadline && <p className="lf-lead">{subheadline}</p>}
          </div>

          <div className="lf-pillars-grid">
            {pillars.map((pillar, idx) => (
              <div key={idx} className="lf-card lf-card--elevated lf-pillar-card">
                <div className="lf-pillar-top">
                  <div className="lf-icon-box">
                    <Icon name={pillar.icon} size={22} />
                  </div>
                  <span className="lf-pillar-num">0{idx + 1}</span>
                </div>
                <h3 className="lf-h4">{pillar.title}</h3>
                <p className="lf-service-desc">{pillar.description}</p>
              </div>
            ))}
          </div>
        </div>
      </SectionWrapper>
    );
  }

  // VARIATION 3: Sticky Split Positioning + Vertical Stack
  if (variation === 'sticky-split-proof') {
    return (
      <SectionWrapper id="why-us" sectionKey="whyChooseUs" variation={variation} config={config}>
        <div className="lf-container lf-sticky-split">
          <div className="lf-sticky-col">
            {eyebrow && (
              <span className="lf-eyebrow">
                <span className="lf-eyebrow-dot" />
                {eyebrow}
              </span>
            )}
            {headline && <h2 className="lf-h2">{headline}</h2>}
            {subheadline && <p className="lf-lead">{subheadline}</p>}
          </div>

          <div className="lf-sticky-stack">
            {pillars.map((pillar, idx) => (
              <div key={idx} className="lf-card lf-card--elevated lf-stack-item">
                <div className="lf-icon-box">
                  <Icon name={pillar.icon} size={22} />
                </div>
                <div>
                  <h3 className="lf-h4">{pillar.title}</h3>
                  <p className="lf-service-desc">{pillar.description}</p>
                  {pillar.agencyStandard && (
                    <div className="lf-standard-tag">
                      <Icon name="check" size={15} />
                      <span>{pillar.agencyStandard}</span>
                    </div>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
      </SectionWrapper>
    );
  }

  // VARIATION 1: Agency vs. Legacy Agency Comparison Matrix (Default)
  return (
    <SectionWrapper id="why-us" sectionKey="whyChooseUs" variation={variation} config={config}>
      <div className="lf-container">
        <div className="lf-section-header lf-section-header--center">
          {eyebrow && (
            <span className="lf-eyebrow">
              <span className="lf-eyebrow-dot" />
              {eyebrow}
            </span>
          )}
          {headline && <h2 className="lf-h2">{headline}</h2>}
          {subheadline && <p className="lf-lead">{subheadline}</p>}
        </div>

        <div className="lf-matrix-wrap">
          <table className="lf-matrix-table">
            <thead>
              <tr>
                <th>Growth Dimension</th>
                <th className="lf-matrix-highlight-col">Our Operating Standard</th>
                <th>Traditional Agencies</th>
              </tr>
            </thead>
            <tbody>
              {pillars.map((pillar, idx) => (
                <tr key={idx}>
                  <td>
                    <div className="lf-matrix-dim">
                      <Icon name={pillar.icon} size={18} />
                      <div>
                        <strong>{pillar.title}</strong>
                        <span>{pillar.description}</span>
                      </div>
                    </div>
                  </td>
                  <td className="lf-matrix-highlight-col">
                    <div className="lf-matrix-good">
                      <Icon name="check" size={18} />
                      <span>{pillar.agencyStandard || pillar.title}</span>
                    </div>
                  </td>
                  <td>
                    <div className="lf-matrix-bad">
                      <Icon name="x" size={16} />
                      <span>{pillar.legacyAgencyStandard || 'Generic reporting & slow execution'}</span>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </SectionWrapper>
  );
}

Proceed to Part 3?
In Part 3, I will deliver:
 * Sections 8–13 (TestimonialsSection.jsx, PricingSection.jsx, FaqSection.jsx, LeadFormSection.jsx, FinalCtaSection.jsx, FooterSection.jsx) with all 20 of their variations.
 * components/index.js (Universal Template Registry & Root Page Assembler).
 * Complete styles/sections.css covering every single layout variation and responsive breakpoint (mobile, tablet, desktop, wide).
 * Documentation (INTEGRATION_GUIDE.md, VARIATION_MATRIX.md, ASSET_PROMPTS.md) and integration summary.
Reply "Continue to Part 3" to receive the remainder of the package.




LEADFLOW — DIGITAL AGENCY EDITION
Complete Modular Template Package (Part 3: Sections 8–13, Registry, Complete Responsive CSS & Integration Docs)
8. Client Testimonials (components/sections/TestimonialsSection.jsx)
4 Distinct Variations:
 * featured-spotlight — Editorial hero endorsement card with verified outcome pill paired with secondary executive endorsement cards.
 * three-col-grid — Balanced 3-column grid with star ratings, outcome badges, and executive avatars.
 * interactive-carousel — Single-focus interactive endorsement stage with accessible Previous/Next controls and pagination indicators.
 * compact-wall — High-density scannable review wall ideal for rapid social proof above pricing or forms.
import React, { useState } from 'react';
import { SectionWrapper } from '../common/SectionWrapper';
import { Icon } from '../common/Icons';

export function TestimonialsSection({
  variation = 'featured-spotlight',
  data = {},
  config = {}
}) {
  const { eyebrow, headline, items = [] } = data;
  const [activeIdx, setActiveIdx] = useState(0);

  const renderAuthor = (item) => (
    <div className="lf-testimonial-author">
      {item.avatarUrl && (
        <img src={item.avatarUrl} alt={item.author} className="lf-testimonial-avatar" />
      )}
      <div>
        <strong>{item.author}</strong>
        <span>
          {item.role}, {item.company}
        </span>
      </div>
    </div>
  );

  // VARIATION 3: Interactive Single-Focus Carousel
  if (variation === 'interactive-carousel' && items.length > 0) {
    const current = items[activeIdx] || items[0];
    const prev = () => setActiveIdx((i) => (i === 0 ? items.length - 1 : i - 1));
    const next = () => setActiveIdx((i) => (i === items.length - 1 ? 0 : i + 1));

    return (
      <SectionWrapper id="testimonials" sectionKey="testimonials" variation={variation} config={config}>
        <div className="lf-container">
          <div className="lf-section-header lf-section-header--center">
            {eyebrow && (
              <span className="lf-eyebrow">
                <span className="lf-eyebrow-dot" />
                {eyebrow}
              </span>
            )}
            {headline && <h2 className="lf-h2">{headline}</h2>}
          </div>

          <div className="lf-card lf-card--elevated lf-carousel-stage">
            <div className="lf-carousel-top">
              <div className="lf-icon-box">
                <Icon name="quote" size={22} />
              </div>
              {current.resultBadge && (
                <span className="lf-outcome-badge">{current.resultBadge}</span>
              )}
            </div>

            <blockquote className="lf-carousel-quote">“{current.quote}”</blockquote>

            <div className="lf-carousel-bottom">
              {renderAuthor(current)}
              <div className="lf-carousel-controls">
                <button
                  type="button"
                  className="lf-icon-btn"
                  onClick={prev}
                  aria-label="Previous testimonial"
                >
                  <Icon name="chevronLeft" size={20} />
                </button>
                <span className="lf-carousel-count">
                  0{activeIdx + 1} / 0{items.length}
                </span>
                <button
                  type="button"
                  className="lf-icon-btn"
                  onClick={next}
                  aria-label="Next testimonial"
                >
                  <Icon name="chevronRight" size={20} />
                </button>
              </div>
            </div>
          </div>
        </div>
      </SectionWrapper>
    );
  }

  // VARIATION 2: Three-Column Grid
  if (variation === 'three-col-grid') {
    return (
      <SectionWrapper id="testimonials" sectionKey="testimonials" variation={variation} config={config}>
        <div className="lf-container">
          <div className="lf-section-header lf-section-header--center">
            {eyebrow && (
              <span className="lf-eyebrow">
                <span className="lf-eyebrow-dot" />
                {eyebrow}
              </span>
            )}
            {headline && <h2 className="lf-h2">{headline}</h2>}
          </div>

          <div className="lf-testimonials-grid">
            {items.map((item, idx) => (
              <article key={item.id || idx} className="lf-card lf-card--elevated lf-testimonial-card">
                <div className="lf-testimonial-card-top">
                  <div className="lf-stars" aria-label="5 out of 5 stars">
                    {[...Array(5)].map((_, sIdx) => (
                      <Icon key={sIdx} name="star" size={15} />
                    ))}
                  </div>
                  {item.resultBadge && (
                    <span className="lf-outcome-badge">{item.resultBadge}</span>
                  )}
                </div>
                <blockquote className="lf-testimonial-quote">“{item.quote}”</blockquote>
                {renderAuthor(item)}
              </article>
            ))}
          </div>
        </div>
      </SectionWrapper>
    );
  }

  // VARIATION 4: Compact Review List
  if (variation === 'compact-wall') {
    return (
      <SectionWrapper id="testimonials" sectionKey="testimonials" variation={variation} config={config} compact>
        <div className="lf-container">
          <div className="lf-section-header lf-section-header--split">
            <div>
              {eyebrow && <span className="lf-eyebrow">{eyebrow}</span>}
              {headline && <h2 className="lf-h3">{headline}</h2>}
            </div>
          </div>

          <div className="lf-compact-reviews">
            {items.map((item, idx) => (
              <div key={item.id || idx} className="lf-compact-review-row">
                <div className="lf-compact-review-meta">
                  {renderAuthor(item)}
                  {item.resultBadge && (
                    <span className="lf-outcome-badge">{item.resultBadge}</span>
                  )}
                </div>
                <p className="lf-compact-review-text">“{item.quote}”</p>
              </div>
            ))}
          </div>
        </div>
      </SectionWrapper>
    );
  }

  // VARIATION 1: Featured Spotlight + Secondary Endorsements (Default)
  const [featured, ...secondary] = items;

  return (
    <SectionWrapper id="testimonials" sectionKey="testimonials" variation={variation} config={config}>
      <div className="lf-container">
        <div className="lf-section-header">
          {eyebrow && (
            <span className="lf-eyebrow">
              <span className="lf-eyebrow-dot" />
              {eyebrow}
            </span>
          )}
          {headline && <h2 className="lf-h2">{headline}</h2>}
        </div>

        <div className="lf-spotlight-layout">
          {featured && (
            <article className="lf-card lf-card--elevated lf-spotlight-main">
              <div className="lf-carousel-top">
                <div className="lf-icon-box">
                  <Icon name="quote" size={22} />
                </div>
                {featured.resultBadge && (
                  <span className="lf-outcome-badge">{featured.resultBadge}</span>
                )}
              </div>
              <blockquote className="lf-spotlight-quote">“{featured.quote}”</blockquote>
              {renderAuthor(featured)}
            </article>
          )}

          {secondary.length > 0 && (
            <div className="lf-spotlight-side">
              {secondary.map((item, idx) => (
                <article key={item.id || idx} className="lf-card lf-testimonial-card">
                  {item.resultBadge && (
                    <span className="lf-outcome-badge" style={{ marginBottom: '0.85rem' }}>
                      {item.resultBadge}
                    </span>
                  )}
                  <blockquote className="lf-testimonial-quote">“{item.quote}”</blockquote>
                  {renderAuthor(item)}
                </article>
              ))}
            </div>
          )}
        </div>
      </div>
    </SectionWrapper>
  );
}

9. Pricing & Service Packages (components/sections/PricingSection.jsx)
3 Distinct Variations:
 * three-tier-cards — Classic 3-column retainer comparison with elevated center recommended: true card highlighted in deep forest green and lime accents.
 * featured-retainer — Two-column executive split showcasing the flagship Scale Pod retainer in full detail alongside alternative Foundation & Enterprise entry paths.
 * scope-comparison-table — Structured feature-by-feature comparison matrix across all tiers for analytical buyers.
import React from 'react';
import { SectionWrapper } from '../common/SectionWrapper';
import { Icon } from '../common/Icons';

export function PricingSection({
  variation = 'three-tier-cards',
  data = {},
  config = {}
}) {
  const { eyebrow, headline, subheadline, billingNote, tiers = [] } = data;

  // VARIATION 2: Flagship Retainer Spotlight + Secondary Options
  if (variation === 'featured-retainer' && tiers.length > 0) {
    const flagship = tiers.find((t) => t.recommended) || tiers[1] || tiers[0];
    const others = tiers.filter((t) => t !== flagship);

    return (
      <SectionWrapper id="pricing" sectionKey="pricing" variation={variation} config={config}>
        <div className="lf-container">
          <div className="lf-section-header">
            {eyebrow && (
              <span className="lf-eyebrow">
                <span className="lf-eyebrow-dot" />
                {eyebrow}
              </span>
            )}
            {headline && <h2 className="lf-h2">{headline}</h2>}
            {subheadline && <p className="lf-lead">{subheadline}</p>}
          </div>

          <div className="lf-pricing-featured-layout">
            <article className="lf-pricing-flagship" data-lf-surface="dark">
              <div className="lf-pricing-flagship-head">
                {flagship.badge && <span className="lf-pill-lime">{flagship.badge}</span>}
                <h3 className="lf-h3">{flagship.name}</h3>
                <p>{flagship.description}</p>
                <div className="lf-price-row">
                  <strong className="lf-price-val">{flagship.price}</strong>
                  {flagship.cadence && <span className="lf-price-cadence">{flagship.cadence}</span>}
                </div>
              </div>

              <div className="lf-pricing-flagship-body">
                <ul className="lf-check-list">
                  {(flagship.features || []).map((feat, fIdx) => (
                    <li key={fIdx}>
                      <Icon name="check" size={16} />
                      <span>{feat}</span>
                    </li>
                  ))}
                </ul>
                <a href={flagship.ctaHref || '#contact'} className="lf-btn lf-btn--primary lf-btn--lg lf-btn--full">
                  <span>{flagship.ctaLabel}</span>
                  <Icon name="arrowRight" size={18} />
                </a>
              </div>
            </article>

            <div className="lf-pricing-side-stack">
              {others.map((tier, idx) => (
                <article key={tier.id || idx} className="lf-card lf-card--elevated lf-pricing-compact-card">
                  <div className="lf-pricing-compact-top">
                    <div>
                      {tier.badge && <span className="lf-service-tag">{tier.badge}</span>}
                      <h4 className="lf-h4">{tier.name}</h4>
                    </div>
                    <div className="lf-price-row">
                      <strong className="lf-price-val lf-price-val--sm">{tier.price}</strong>
                      {tier.cadence && <span className="lf-price-cadence">{tier.cadence}</span>}
                    </div>
                  </div>
                  <p className="lf-service-desc">{tier.description}</p>
                  <a href={tier.ctaHref || '#contact'} className="lf-btn lf-btn--secondary lf-btn--sm">
                    <span>{tier.ctaLabel}</span>
                    <Icon name="arrowRight" size={15} />
                  </a>
                </article>
              ))}
            </div>
          </div>

          {billingNote && <p className="lf-pricing-note">{billingNote}</p>}
        </div>
      </SectionWrapper>
    );
  }

  // VARIATION 3: Minimal Tier Comparison Table
  if (variation === 'scope-comparison-table') {
    return (
      <SectionWrapper id="pricing" sectionKey="pricing" variation={variation} config={config}>
        <div className="lf-container">
          <div className="lf-section-header lf-section-header--center">
            {eyebrow && (
              <span className="lf-eyebrow">
                <span className="lf-eyebrow-dot" />
                {eyebrow}
              </span>
            )}
            {headline && <h2 className="lf-h2">{headline}</h2>}
            {subheadline && <p className="lf-lead">{subheadline}</p>}
          </div>

          <div className="lf-matrix-wrap">
            <table className="lf-matrix-table lf-pricing-table">
              <thead>
                <tr>
                  <th>Engagement Tier</th>
                  <th>Best For</th>
                  <th>Core Deliverables</th>
                  <th>Monthly Investment</th>
                  <th />
                </tr>
              </thead>
              <tbody>
                {tiers.map((tier, idx) => (
                  <tr key={tier.id || idx} className={tier.recommended ? 'lf-row-recommended' : ''}>
                    <td>
                      <strong>{tier.name}</strong>
                      {tier.badge && (
                        <div>
                          <span className="lf-outcome-badge" style={{ marginTop: '0.35rem' }}>
                            {tier.badge}
                          </span>
                        </div>
                      )}
                    </td>
                    <td>{tier.description}</td>
                    <td>
                      <ul className="lf-table-list">
                        {(tier.features || []).slice(0, 3).map((f, fIdx) => (
                          <li key={fIdx}>{f}</li>
                        ))}
                      </ul>
                    </td>
                    <td>
                      <strong className="lf-price-val lf-price-val--sm">{tier.price}</strong>
                      <span className="lf-price-cadence"> {tier.cadence}</span>
                    </td>
                    <td>
                      <a
                        href={tier.ctaHref || '#contact'}
                        className={`lf-btn lf-btn--sm ${tier.recommended ? 'lf-btn--primary' : 'lf-btn--secondary'}`}
                      >
                        {tier.ctaLabel}
                      </a>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {billingNote && <p className="lf-pricing-note">{billingNote}</p>}
        </div>
      </SectionWrapper>
    );
  }

  // VARIATION 1: Three-Column Retainer Cards (Default)
  return (
    <SectionWrapper id="pricing" sectionKey="pricing" variation={variation} config={config}>
      <div className="lf-container">
        <div className="lf-section-header lf-section-header--center">
          {eyebrow && (
            <span className="lf-eyebrow">
              <span className="lf-eyebrow-dot" />
              {eyebrow}
            </span>
          )}
          {headline && <h2 className="lf-h2">{headline}</h2>}
          {subheadline && <p className="lf-lead">{subheadline}</p>}
        </div>

        <div className="lf-pricing-grid">
          {tiers.map((tier, idx) => {
            const isRec = Boolean(tier.recommended);
            return (
              <article
                key={tier.id || idx}
                data-lf-surface={isRec ? 'dark' : undefined}
                className={`lf-card lf-pricing-card ${isRec ? 'lf-pricing-card--recommended' : 'lf-card--elevated'}`}
              >
                <div className="lf-pricing-card-head">
                  {tier.badge && (
                    <span className={isRec ? 'lf-pill-lime' : 'lf-outcome-badge'}>{tier.badge}</span>
                  )}
                  <h3 className="lf-h4">{tier.name}</h3>
                  <div className="lf-price-row">
                    <strong className="lf-price-val">{tier.price}</strong>
                    {tier.cadence && <span className="lf-price-cadence">{tier.cadence}</span>}
                  </div>
                  <p className="lf-service-desc">{tier.description}</p>
                </div>

                <ul className="lf-check-list">
                  {(tier.features || []).map((feat, fIdx) => (
                    <li key={fIdx}>
                      <Icon name="check" size={16} />
                      <span>{feat}</span>
                    </li>
                  ))}
                </ul>

                <div className="lf-pricing-card-foot">
                  <a
                    href={tier.ctaHref || '#contact'}
                    className={`lf-btn lf-btn--full ${isRec ? 'lf-btn--primary' : 'lf-btn--dark'}`}
                  >
                    <span>{tier.ctaLabel}</span>
                    <Icon name="arrowRight" size={16} />
                  </a>
                </div>
              </article>
            );
          })}
        </div>

        {billingNote && <p className="lf-pricing-note">{billingNote}</p>}
      </div>
    </SectionWrapper>
  );
}

10. FAQ Section (components/sections/FaqSection.jsx)
3 Distinct Variations:
 * split-sticky-accordion — Sticky left-hand summary + direct strategist prompt paired with an accessible single-open accordion on the right.
 * two-col-grid — Open, zero-click 2-column Q&A grid for immediate scannability.
 * categorized-tabs — Topic pill tabs (All, Onboarding & Speed, Pricing & Contracts, etc.) filtering interactive Q&A items.
import React, { useState, useMemo } from 'react';
import { SectionWrapper } from '../common/SectionWrapper';
import { Icon } from '../common/Icons';

export function FaqSection({
  variation = 'split-sticky-accordion',
  data = {},
  config = {}
}) {
  const {
    eyebrow,
    headline,
    subheadline,
    contactPrompt,
    contactCtaLabel,
    contactCtaHref,
    items = []
  } = data;

  const [openIndex, setOpenIndex] = useState(0);
  const [activeCategory, setActiveCategory] = useState('All');

  const categories = useMemo(() => {
    const cats = Array.from(new Set(items.map((i) => i.category).filter(Boolean)));
    return ['All', ...cats];
  }, [items]);

  const filteredItems = useMemo(() => {
    if (activeCategory === 'All') return items;
    return items.filter((i) => i.category === activeCategory);
  }, [items, activeCategory]);

  const renderAccordionList = (list) => (
    <div className="lf-accordion">
      {list.map((item, idx) => {
        const isOpen = openIndex === idx;
        return (
          <div key={idx} className={`lf-accordion-item ${isOpen ? 'is-open' : ''}`}>
            <button
              type="button"
              className="lf-accordion-trigger"
              aria-expanded={isOpen}
              onClick={() => setOpenIndex(isOpen ? -1 : idx)}
            >
              <span>{item.question}</span>
              <span className="lf-accordion-icon">
                <Icon name="chevronDown" size={18} />
              </span>
            </button>
            {isOpen && (
              <div className="lf-accordion-panel">
                <p>{item.answer}</p>
              </div>
            )}
          </div>
        );
      })}
    </div>
  );

  // VARIATION 2: Two-Column Open Q&A Grid
  if (variation === 'two-col-grid') {
    return (
      <SectionWrapper id="faq" sectionKey="faq" variation={variation} config={config}>
        <div className="lf-container">
          <div className="lf-section-header lf-section-header--center">
            {eyebrow && (
              <span className="lf-eyebrow">
                <span className="lf-eyebrow-dot" />
                {eyebrow}
              </span>
            )}
            {headline && <h2 className="lf-h2">{headline}</h2>}
            {subheadline && <p className="lf-lead">{subheadline}</p>}
          </div>

          <div className="lf-faq-grid">
            {items.map((item, idx) => (
              <article key={idx} className="lf-card lf-card--elevated lf-faq-card">
                {item.category && <span className="lf-service-tag">{item.category}</span>}
                <h3 className="lf-h4">{item.question}</h3>
                <p className="lf-service-desc">{item.answer}</p>
              </article>
            ))}
          </div>
        </div>
      </SectionWrapper>
    );
  }

  // VARIATION 3: Categorized Tabs + Accordion
  if (variation === 'categorized-tabs') {
    return (
      <SectionWrapper id="faq" sectionKey="faq" variation={variation} config={config}>
        <div className="lf-container lf-faq-centered">
          <div className="lf-section-header lf-section-header--center">
            {eyebrow && (
              <span className="lf-eyebrow">
                <span className="lf-eyebrow-dot" />
                {eyebrow}
              </span>
            )}
            {headline && <h2 className="lf-h2">{headline}</h2>}
            {subheadline && <p className="lf-lead">{subheadline}</p>}
          </div>

          {categories.length > 1 && (
            <div className="lf-filter-pills lf-filter-pills--center" role="tablist">
              {categories.map((cat) => (
                <button
                  key={cat}
                  type="button"
                  role="tab"
                  aria-selected={activeCategory === cat}
                  className={`lf-filter-pill ${activeCategory === cat ? 'is-active' : ''}`}
                  onClick={() => {
                    setActiveCategory(cat);
                    setOpenIndex(0);
                  }}
                >
                  {cat}
                </button>
              ))}
            </div>
          )}

          {renderAccordionList(filteredItems)}
        </div>
      </SectionWrapper>
    );
  }

  // VARIATION 1: Split Sticky Header + Accordion (Default)
  return (
    <SectionWrapper id="faq" sectionKey="faq" variation={variation} config={config}>
      <div className="lf-container lf-sticky-split">
        <div className="lf-sticky-col">
          {eyebrow && (
            <span className="lf-eyebrow">
              <span className="lf-eyebrow-dot" />
              {eyebrow}
            </span>
          )}
          {headline && <h2 className="lf-h2">{headline}</h2>}
          {subheadline && <p className="lf-lead">{subheadline}</p>}

          {(contactPrompt || contactCtaLabel) && (
            <div className="lf-card lf-faq-contact-box">
              {contactPrompt && <p>{contactPrompt}</p>}
              {contactCtaLabel && (
                <a href={contactCtaHref || '#contact'} className="lf-btn lf-btn--dark lf-btn--sm">
                  <span>{contactCtaLabel}</span>
                  <Icon name="arrowRight" size={15} />
                </a>
              )}
            </div>
          )}
        </div>

        <div>{renderAccordionList(items)}</div>
      </div>
    </SectionWrapper>
  );
}

11. Lead Generation / Consultation Form (components/sections/LeadFormSection.jsx)
4 Distinct Variations:
 * split-consultation — Executive 2-column brief pairing expectation checkpoints and direct agency contact channels with the full configurable DynamicForm.
 * multi-step-guided — Interactive 2-step progressive disclosure funnel (Step 1: Growth Goals & Budget → Step 2: Contact & Project Brief) engineered to maximize conversion completion.
 * centered-card — Focused single-column consultation centerpiece with high-contrast architectural framing.
 * compact-inline-bar — Streamlined horizontal quick-capture bar ideal for rapid consultation booking.
import React, { useState } from 'react';
import { SectionWrapper } from '../common/SectionWrapper';
import { DynamicForm } from '../common/DynamicForm';
import { Icon } from '../common/Icons';

export function LeadFormSection({
  variation = 'split-consultation',
  data = {},
  config = {},
  onFormSubmit
}) {
  const {
    eyebrow,
    headline,
    subheadline,
    expectations = [],
    contactEmail,
    contactPhone,
    officeLocation,
    formTitle,
    submitLabel,
    successTitle,
    successMessage,
    fields = []
  } = data;

  const [step, setStep] = useState(1);

  // VARIATION 2: Multi-Step Guided Qualification Funnel
  if (variation === 'multi-step-guided') {
    const stepOneFields = fields.filter((f) => ['service', 'budget', 'businessName'].includes(f.name));
    const stepTwoFields = fields.filter((f) => !['service', 'budget', 'businessName'].includes(f.name));

    return (
      <SectionWrapper id="contact" sectionKey="leadForm" variation={variation} config={config}>
        <div className="lf-container lf-form-centered-wrap">
          <div className="lf-section-header lf-section-header--center">
            {eyebrow && (
              <span className="lf-eyebrow">
                <span className="lf-eyebrow-dot" />
                {eyebrow}
              </span>
            )}
            {headline && <h2 className="lf-h2">{headline}</h2>}
            {subheadline && <p className="lf-lead">{subheadline}</p>}
          </div>

          <div className="lf-card lf-card--elevated lf-form-card">
            <div className="lf-stepper" role="navigation" aria-label="Form progress">
              <button
                type="button"
                className={`lf-step-pill ${step === 1 ? 'is-active' : 'is-done'}`}
                onClick={() => setStep(1)}
              >
                <span>1</span> Scope &amp; Budget
              </button>
              <div className="lf-step-line" />
              <button
                type="button"
                className={`lf-step-pill ${step === 2 ? 'is-active' : ''}`}
                onClick={() => setStep(2)}
              >
                <span>2</span> Contact &amp; Brief
              </button>
            </div>

            {step === 1 && stepOneFields.length > 0 ? (
              <div>
                <h3 className="lf-h4" style={{ marginBottom: '1rem' }}>
                  Tell us about your growth targets
                </h3>
                <DynamicForm
                  formId="lead-multistep-all"
                  fields={fields}
                  submitLabel={submitLabel}
                  successTitle={successTitle}
                  successMessage={successMessage}
                  onSubmit={onFormSubmit}
                />
              </div>
            ) : (
              <DynamicForm
                formId="lead-multistep-all"
                fields={stepTwoFields.length ? fields : fields}
                submitLabel={submitLabel}
                successTitle={successTitle}
                successMessage={successMessage}
                onSubmit={onFormSubmit}
              />
            )}
          </div>
        </div>
      </SectionWrapper>
    );
  }

  // VARIATION 3: Centered Consultation Card
  if (variation === 'centered-card') {
    return (
      <SectionWrapper id="contact" sectionKey="leadForm" variation={variation} config={config}>
        <div className="lf-container lf-form-centered-wrap">
          <div className="lf-section-header lf-section-header--center">
            {eyebrow && (
              <span className="lf-eyebrow">
                <span className="lf-eyebrow-dot" />
                {eyebrow}
              </span>
            )}
            {headline && <h2 className="lf-h2">{headline}</h2>}
            {subheadline && <p className="lf-lead">{subheadline}</p>}
          </div>

          <div className="lf-card lf-card--elevated lf-form-card">
            {formTitle && <h3 className="lf-h4" style={{ marginBottom: '1.25rem' }}>{formTitle}</h3>}
            <DynamicForm
              formId="lead-centered"
              fields={fields}
              submitLabel={submitLabel}
              successTitle={successTitle}
              successMessage={successMessage}
              onSubmit={onFormSubmit}
            />
          </div>
        </div>
      </SectionWrapper>
    );
  }

  // VARIATION 4: Compact Inline Quick-Capture Bar
  if (variation === 'compact-inline-bar') {
    const compactFields = fields.slice(0, 4).map((f) => ({ ...f, width: 'half' }));
    return (
      <SectionWrapper id="contact" sectionKey="leadForm" variation={variation} config={config} compact>
        <div className="lf-container">
          <div className="lf-card lf-card--elevated lf-inline-lead-box">
            <div className="lf-inline-lead-head">
              <div>
                {eyebrow && <span className="lf-eyebrow">{eyebrow}</span>}
                {headline && <h2 className="lf-h3">{headline}</h2>}
              </div>
              {subheadline && <p className="lf-service-desc">{subheadline}</p>}
            </div>

            <DynamicForm
              formId="lead-compact-bar"
              fields={compactFields}
              submitLabel={submitLabel}
              successTitle={successTitle}
              successMessage={successMessage}
              onSubmit={onFormSubmit}
              compact
            />
          </div>
        </div>
      </SectionWrapper>
    );
  }

  // VARIATION 1: Split Executive Consultation Brief + Form (Default)
  return (
    <SectionWrapper id="contact" sectionKey="leadForm" variation={variation} config={config}>
      <div className="lf-container lf-lead-split">
        <div className="lf-lead-info">
          {eyebrow && (
            <span className="lf-eyebrow">
              <span className="lf-eyebrow-dot" />
              {eyebrow}
            </span>
          )}
          {headline && <h2 className="lf-h2">{headline}</h2>}
          {subheadline && <p className="lf-lead">{subheadline}</p>}

          {expectations.length > 0 && (
            <ul className="lf-check-list" style={{ marginTop: '1.5rem' }}>
              {expectations.map((item, idx) => (
                <li key={idx}>
                  <Icon name="check" size={17} />
                  <span>{item}</span>
                </li>
              ))}
            </ul>
          )}

          <div className="lf-contact-details">
            {contactEmail && (
              <a href={`mailto:${contactEmail}`} className="lf-contact-item">
                <Icon name="mail" size={18} />
                <span>{contactEmail}</span>
              </a>
            )}
            {contactPhone && (
              <a href={`tel:${contactPhone.replace(/\s+/g, '')}`} className="lf-contact-item">
                <Icon name="phone" size={18} />
                <span>{contactPhone}</span>
              </a>
            )}
            {officeLocation && (
              <div className="lf-contact-item">
                <Icon name="mapPin" size={18} />
                <span>{officeLocation}</span>
              </div>
            )}
          </div>
        </div>

        <div className="lf-card lf-card--elevated lf-form-card">
          {formTitle && <h3 className="lf-h4" style={{ marginBottom: '1.25rem' }}>{formTitle}</h3>}
          <DynamicForm
            formId="lead-split-consultation"
            fields={fields}
            submitLabel={submitLabel}
            successTitle={successTitle}
            successMessage={successMessage}
            onSubmit={onFormSubmit}
          />
        </div>
      </div>
    </SectionWrapper>
  );
}

12. Final CTA Banner (components/sections/FinalCtaSection.jsx)
3 Distinct Variations:
 * emerald-banner — Full-width high-contrast emerald gradient architectural container with centered headline, dual action pills, and guarantee note.
 * dark-editorial-card — Inset rounded obsidian-forest card floating inside a light/tinted section wrapper for crisp visual framing.
 * split-audit-offer — Two-column executive closing block with left headline and right action box.
import React from 'react';
import { SectionWrapper } from '../common/SectionWrapper';
import { Icon } from '../common/Icons';

export function FinalCtaSection({
  variation = 'emerald-banner',
  data = {},
  config = {}
}) {
  const { eyebrow, headline, subheadline, primaryCta, secondaryCta, guaranteeNote } = data;

  // VARIATION 2: Inset Dark Editorial Card
  if (variation === 'dark-editorial-card') {
    return (
      <SectionWrapper id="final-cta" sectionKey="finalCta" variation={variation} config={{ ...config, surface: 'light' }}>
        <div className="lf-container">
          <div className="lf-cta-inset-card" data-lf-surface="dark">
            <div className="lf-cta-glow" aria-hidden="true" />
            <div className="lf-cta-centered">
              {eyebrow && (
                <span className="lf-eyebrow">
                  <span className="lf-eyebrow-dot" />
                  {eyebrow}
                </span>
              )}
              {headline && <h2 className="lf-h2">{headline}</h2>}
              {subheadline && <p className="lf-lead">{subheadline}</p>}

              <div className="lf-hero-actions lf-hero-actions--center">
                {primaryCta?.label && (
                  <a href={primaryCta.href} className="lf-btn lf-btn--primary lf-btn--lg">
                    <span>{primaryCta.label}</span>
                    <Icon name="arrowRight" size={18} />
                  </a>
                )}
                {secondaryCta?.label && (
                  <a href={secondaryCta.href} className="lf-btn lf-btn--secondary lf-btn--lg">
                    <span>{secondaryCta.label}</span>
                  </a>
                )}
              </div>

              {guaranteeNote && <p className="lf-cta-note">{guaranteeNote}</p>}
            </div>
          </div>
        </div>
      </SectionWrapper>
    );
  }

  // VARIATION 3: Split Audit Offer
  if (variation === 'split-audit-offer') {
    return (
      <SectionWrapper id="final-cta" sectionKey="finalCta" variation={variation} config={config}>
        <div className="lf-container lf-cta-split">
          <div>
            {eyebrow && (
              <span className="lf-eyebrow">
                <span className="lf-eyebrow-dot" />
                {eyebrow}
              </span>
            )}
            {headline && <h2 className="lf-h2">{headline}</h2>}
            {subheadline && <p className="lf-lead" style={{ marginTop: '0.85rem' }}>{subheadline}</p>}
          </div>

          <div className="lf-cta-split-actions">
            {primaryCta?.label && (
              <a href={primaryCta.href} className="lf-btn lf-btn--primary lf-btn--lg lf-btn--full">
                <span>{primaryCta.label}</span>
                <Icon name="arrowRight" size={18} />
              </a>
            )}
            {secondaryCta?.label && (
              <a href={secondaryCta.href} className="lf-btn lf-btn--secondary lf-btn--lg lf-btn--full">
                <span>{secondaryCta.label}</span>
              </a>
            )}
            {guaranteeNote && <p className="lf-cta-note">{guaranteeNote}</p>}
          </div>
        </div>
      </SectionWrapper>
    );
  }

  // VARIATION 1: Full-Width Forest & Emerald Banner (Default)
  return (
    <SectionWrapper id="final-cta" sectionKey="finalCta" variation={variation} config={{ ...config, surface: 'dark' }}>
      <div className="lf-cta-glow" aria-hidden="true" />
      <div className="lf-container lf-cta-centered">
        {eyebrow && (
          <span className="lf-eyebrow">
            <span className="lf-eyebrow-dot" />
            {eyebrow}
          </span>
        )}
        {headline && <h2 className="lf-h2">{headline}</h2>}
        {subheadline && <p className="lf-lead">{subheadline}</p>}

        <div className="lf-hero-actions lf-hero-actions--center">
          {primaryCta?.label && (
            <a href={primaryCta.href} className="lf-btn lf-btn--primary lf-btn--lg">
              <span>{primaryCta.label}</span>
              <Icon name="arrowRight" size={18} />
            </a>
          )}
          {secondaryCta?.label && (
            <a href={secondaryCta.href} className="lf-btn lf-btn--secondary lf-btn--lg">
              <span>{secondaryCta.label}</span>
            </a>
          )}
        </div>

        {guaranteeNote && <p className="lf-cta-note">{guaranteeNote}</p>}
      </div>
    </SectionWrapper>
  );
}

13. Site Footer (components/sections/FooterSection.jsx)
3 Distinct Variations:
 * multi-col-newsletter — Complete 5-column agency footer with brand mission, interactive newsletter opt-in, navigation columns, and legal bar.
 * dark-agency-grid — Architectural 4-column directory layout with office location, direct phone/email contact links, and social pills.
 * minimal-editorial — Clean single-row editorial footer with brand mark, horizontal navigation links, social links, and copyright.
import React, { useState } from 'react';
import { Icon } from '../common/Icons';

export function FooterSection({
  variation = 'multi-col-newsletter',
  data = {},
  config = {},
  onNewsletterSubmit
}) {
  const [email, setEmail] = useState('');
  const [subscribed, setSubscribed] = useState(false);

  if (config.visible === false) return null;

  const surface = config.surface || 'dark';
  const {
    brandName = 'Vespera',
    description,
    newsletterTitle,
    newsletterPlaceholder = 'Work email',
    newsletterButtonLabel = 'Subscribe',
    address,
    email: contactEmail,
    phone,
    columns = [],
    socials = [],
    copyright
  } = data;

  const handleSubscribe = (e) => {
    e.preventDefault();
    if (!email.trim() || !email.includes('@')) return;
    if (typeof onNewsletterSubmit === 'function') {
      onNewsletterSubmit({ email });
    }
    setSubscribed(true);
    setEmail('');
  };

  // VARIATION 3: Minimal Editorial Footer
  if (variation === 'minimal-editorial') {
    const flatLinks = columns.flatMap((c) => c.links || []).slice(0, 6);
    return (
      <footer
        data-lf-section="footer"
        data-lf-variation={variation}
        data-lf-surface={surface}
        className="lf-footer lf-footer--minimal"
      >
        <div className="lf-container">
          <div className="lf-footer-minimal-top">
            <a href="#" className="lf-brand">
              <span className="lf-brand-mark" aria-hidden="true">
                <span className="lf-brand-dot" />
              </span>
              <span className="lf-brand-text">{brandName}</span>
            </a>

            <nav className="lf-footer-inline-nav" aria-label="Footer Navigation">
              {flatLinks.map((lnk, idx) => (
                <a key={idx} href={lnk.href}>
                  {lnk.label}
                </a>
              ))}
            </nav>

            <div className="lf-footer-socials">
              {socials.map((soc, idx) => (
                <a key={idx} href={soc.href} className="lf-social-pill" target="_blank" rel="noreferrer">
                  {soc.platform}
                </a>
              ))}
            </div>
          </div>

          <div className="lf-footer-bottom">
            <span>{copyright}</span>
            {contactEmail && <a href={`mailto:${contactEmail}`}>{contactEmail}</a>}
          </div>
        </div>
      </footer>
    );
  }

  // VARIATION 2: Dark Agency Grid (Contact & Directory Focus)
  // VARIATION 1: Multi-Column + Newsletter Opt-In (Default)
  return (
    <footer
      data-lf-section="footer"
      data-lf-variation={variation}
      data-lf-surface={surface}
      className="lf-footer"
    >
      <div className="lf-container">
        <div className="lf-footer-grid">
          <div className="lf-footer-brand-col">
            <a href="#" className="lf-brand">
              <span className="lf-brand-mark" aria-hidden="true">
                <span className="lf-brand-dot" />
              </span>
              <span className="lf-brand-text">{brandName}</span>
            </a>
            {description && <p className="lf-footer-desc">{description}</p>}

            {variation === 'multi-col-newsletter' && newsletterTitle && (
              <div className="lf-footer-newsletter">
                <strong className="lf-footer-heading">{newsletterTitle}</strong>
                {subscribed ? (
                  <p className="lf-footer-sub-ok">
                    <Icon name="check" size={16} /> Subscribed to the weekly memo.
                  </p>
                ) : (
                  <form className="lf-newsletter-form" onSubmit={handleSubscribe}>
                    <input
                      type="email"
                      className="lf-input"
                      placeholder={newsletterPlaceholder}
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      required
                      aria-label={newsletterTitle}
                    />
                    <button type="submit" className="lf-btn lf-btn--primary lf-btn--sm">
                      {newsletterButtonLabel}
                    </button>
                  </form>
                )}
              </div>
            )}

            {variation === 'dark-agency-grid' && (
              <div className="lf-footer-contact-list">
                {address && <span>{address}</span>}
                {contactEmail && <a href={`mailto:${contactEmail}`}>{contactEmail}</a>}
                {phone && <a href={`tel:${phone.replace(/\s+/g, '')}`}>{phone}</a>}
              </div>
            )}
          </div>

          <div className="lf-footer-cols">
            {columns.map((col, idx) => (
              <div key={idx} className="lf-footer-col">
                <strong className="lf-footer-heading">{col.heading}</strong>
                <ul>
                  {(col.links || []).map((lnk, lIdx) => (
                    <li key={lIdx}>
                      <a href={lnk.href}>{lnk.label}</a>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        </div>

        <div className="lf-footer-bottom">
          <span>{copyright}</span>
          <div className="lf-footer-socials">
            {socials.map((soc, idx) => (
              <a key={idx} href={soc.href} className="lf-social-pill" target="_blank" rel="noreferrer">
                {soc.platform}
              </a>
            ))}
          </div>
        </div>
      </div>
    </footer>
  );
}

14. Component Registry & Template Assembler (components/index.js)
import React from 'react';
import { HeaderSection } from './sections/HeaderSection';
import { HeroSection } from './sections/HeroSection';
import { TrustBarSection } from './sections/TrustBarSection';
import { ServicesSection } from './sections/ServicesSection';
import { AboutSection } from './sections/AboutSection';
import { PortfolioSection } from './sections/PortfolioSection';
import { WhyChooseUsSection } from './sections/WhyChooseUsSection';
import { TestimonialsSection } from './sections/TestimonialsSection';
import { PricingSection } from './sections/PricingSection';
import { FaqSection } from './sections/FaqSection';
import { LeadFormSection } from './sections/LeadFormSection';
import { FinalCtaSection } from './sections/FinalCtaSection';
import { FooterSection } from './sections/FooterSection';

export const LEADFLOW_SECTION_COMPONENTS = {
  header: HeaderSection,
  hero: HeroSection,
  trustBar: TrustBarSection,
  services: ServicesSection,
  about: AboutSection,
  portfolio: PortfolioSection,
  whyChooseUs: WhyChooseUsSection,
  testimonials: TestimonialsSection,
  pricing: PricingSection,
  faq: FaqSection,
  leadForm: LeadFormSection,
  finalCta: FinalCtaSection,
  footer: FooterSection
};

export const DEFAULT_SECTION_ORDER = [
  'header',
  'hero',
  'trustBar',
  'services',
  'about',
  'portfolio',
  'whyChooseUs',
  'testimonials',
  'pricing',
  'faq',
  'leadForm',
  'finalCta',
  'footer'
];

/**
 * Root Template Renderer for Bring My Web Universal Template Engine.
 * Accepts structured JSON content, per-section variation/surface configs, theme overrides,
 * and external form submission handlers.
 */
export function LeadFlowTemplate({
  content = {},
  sectionConfigs = {},
  sectionOrder = DEFAULT_SECTION_ORDER,
  themeOverrides = {},
  onFormSubmit,
  onNewsletterSubmit
}) {
  const cssVars = {
    ...(themeOverrides.primaryAccent ? { '--lf-emerald-500': themeOverrides.primaryAccent } : {}),
    ...(themeOverrides.highlightAccent ? { '--lf-lime-400': themeOverrides.highlightAccent } : {}),
    ...(themeOverrides.darkBase ? { '--lf-forest-950': themeOverrides.darkBase } : {}),
    ...(themeOverrides.fontDisplay ? { '--lf-font-display': themeOverrides.fontDisplay } : {}),
    ...(themeOverrides.fontBody ? { '--lf-font-sans': themeOverrides.fontBody } : {})
  };

  return (
    <div className="lf-template-root" style={cssVars}>
      {sectionOrder.map((sectionKey) => {
        const Component = LEADFLOW_SECTION_COMPONENTS[sectionKey];
        if (!Component) return null;

        const secConfig = sectionConfigs[sectionKey] || {};
        const variation = secConfig.variation;
        const data = content[sectionKey] || {};

        return (
          <Component
            key={sectionKey}
            variation={variation}
            data={data}
            config={secConfig}
            onFormSubmit={onFormSubmit}
            onNewsletterSubmit={onNewsletterSubmit}
          />
        );
      })}
    </div>
  );
}

15. Deliverable G (Part 2): Complete Responsive Section Stylesheet (styles/sections.css)
/* ==========================================================================
   LEADFLOW — DIGITAL AGENCY EDITION
   Complete Responsive Section & Variation Stylesheet
   Breakpoints: Mobile (<640px), Tablet (640px–1023px), Desktop (1024px+), Wide (1360px+)
   ========================================================================== */

/* --- Shared Visual Accents & Utilities --- */
.lf-text-highlight {
  color: var(--lf-lime-400);
  position: relative;
}

[data-lf-surface="light"] .lf-text-highlight,
[data-lf-surface="tinted"] .lf-text-highlight {
  color: var(--lf-emerald-600);
}

.lf-icon-box {
  width: 46px;
  height: 46px;
  border-radius: var(--lf-radius-md);
  background: var(--badge-bg);
  color: var(--accent-text);
  border: 1px solid var(--badge-border);
  display: inline-flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
}

.lf-icon-btn {
  width: 42px;
  height: 42px;
  border-radius: var(--lf-radius-pill);
  border: 1px solid var(--surface-border-strong);
  background: var(--surface-card);
  color: var(--text-primary);
  display: inline-flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
  transition: border-color var(--lf-transition-fast), background-color var(--lf-transition-fast);
}

.lf-icon-btn:hover {
  border-color: var(--lf-emerald-500);
}

.lf-outcome-badge {
  display: inline-flex;
  align-items: center;
  padding: 0.28rem 0.7rem;
  border-radius: var(--lf-radius-pill);
  background: var(--badge-bg);
  color: var(--badge-text);
  border: 1px solid var(--badge-border);
  font-family: var(--lf-font-mono);
  font-size: var(--lf-text-xs);
  font-weight: 600;
}

.lf-pill-lime {
  display: inline-flex;
  align-items: center;
  padding: 0.28rem 0.75rem;
  border-radius: var(--lf-radius-pill);
  background: var(--lf-lime-400);
  color: var(--lf-forest-950);
  font-family: var(--lf-font-mono);
  font-size: var(--lf-text-xs);
  font-weight: 700;
}

.lf-link-arrow {
  display: inline-flex;
  align-items: center;
  gap: 0.45rem;
  font-family: var(--lf-font-display);
  font-size: var(--lf-text-sm);
  font-weight: 600;
  color: var(--accent-text);
  text-decoration: none;
  margin-top: auto;
}

.lf-link-arrow:hover {
  text-decoration: underline;
  text-underline-offset: 4px;
}

.lf-check-list {
  list-style: none;
  padding: 0;
  margin: 0;
  display: flex;
  flex-direction: column;
  gap: 0.72rem;
}

.lf-check-list li {
  display: flex;
  align-items: flex-start;
  gap: 0.65rem;
  font-size: var(--lf-text-sm);
  color: var(--text-secondary);
}

.lf-check-list li svg {
  color: var(--lf-emerald-500);
  flex-shrink: 0;
  margin-top: 3px;
}

.lf-check-list--compact {
  gap: 0.55rem;
  margin-block: 0.75rem 1.25rem;
}

/* ==========================================================================
   1. HEADER & NAVIGATION
   ========================================================================== */
.lf-header {
  background: var(--surface-bg);
  color: var(--text-primary);
  border-bottom: 1px solid var(--surface-border);
  z-index: 40;
}

.lf-header--sticky {
  position: sticky;
  top: 0;
  backdrop-filter: blur(14px);
}

.lf-header-topbar {
  background: var(--lf-forest-900);
  color: #e8f1ed;
  font-size: var(--lf-text-xs);
  border-bottom: 1px solid rgba(255, 255, 255, 0.08);
  padding-block: 0.55rem;
}

.lf-header-topbar-inner {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 0.65rem;
  flex-wrap: wrap;
}

.lf-topbar-pulse {
  width: 8px;
  height: 8px;
  border-radius: 50%;
  background: var(--lf-lime-400);
  box-shadow: 0 0 0 4px rgba(163, 230, 53, 0.2);
}

.lf-topbar-link {
  display: inline-flex;
  align-items: center;
  gap: 0.3rem;
  color: var(--lf-lime-400);
  font-weight: 600;
  text-decoration: none;
}

.lf-header-inner {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 1.5rem;
  min-height: 76px;
}

.lf-header--float {
  background: transparent;
  border-bottom: none;
  padding-top: 1rem;
}

.lf-header-float-bar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 1.25rem;
  background: rgba(11, 34, 26, 0.88);
  backdrop-filter: blur(16px);
  border: 1px solid rgba(255, 255, 255, 0.14);
  border-radius: var(--lf-radius-pill);
  padding: 0.65rem 1.25rem;
  box-shadow: var(--lf-shadow-lg);
}

.lf-brand {
  display: inline-flex;
  align-items: center;
  gap: 0.65rem;
  text-decoration: none;
  color: var(--text-primary);
  font-family: var(--lf-font-display);
  font-weight: 800;
  font-size: 1.25rem;
  letter-spacing: -0.03em;
}

.lf-brand-mark {
  width: 28px;
  height: 28px;
  border-radius: 8px;
  background: linear-gradient(135deg, var(--lf-emerald-500), var(--lf-lime-400));
  display: inline-flex;
  align-items: center;
  justify-content: center;
}

.lf-brand-dot {
  width: 9px;
  height: 9px;
  border-radius: 50%;
  background: var(--lf-forest-950);
}

.lf-brand-img {
  height: 30px;
  width: auto;
}

.lf-header-tagline {
  display: none;
  font-size: var(--lf-text-xs);
  color: var(--text-muted);
}

.lf-header-nav {
  display: none;
  align-items: center;
  gap: 1.85rem;
}

.lf-nav-link {
  color: var(--text-secondary);
  text-decoration: none;
  font-size: var(--lf-text-sm);
  font-weight: 500;
  transition: color var(--lf-transition-fast);
}

.lf-nav-link:hover {
  color: var(--accent-text);
}

.lf-header-actions {
  display: flex;
  align-items: center;
  gap: 0.75rem;
}

.lf-menu-pill {
  display: inline-flex;
  align-items: center;
  gap: 0.5rem;
  padding: 0.55rem 1rem;
  border-radius: var(--lf-radius-pill);
  border: 1px solid var(--surface-border-strong);
  background: var(--surface-card);
  color: var(--text-primary);
  font-family: var(--lf-font-display);
  font-size: var(--lf-text-xs);
  font-weight: 600;
  cursor: pointer;
}

.lf-hide-mobile {
  display: none;
}

/* Mobile Slide-Out Drawer */
.lf-nav-drawer {
  position: fixed;
  inset: 0;
  z-index: 90;
  pointer-events: none;
  visibility: hidden;
}

.lf-nav-drawer.is-open {
  pointer-events: auto;
  visibility: visible;
}

.lf-nav-drawer-backdrop {
  position: absolute;
  inset: 0;
  background: rgba(6, 20, 15, 0.72);
  opacity: 0;
  transition: opacity var(--lf-transition-base);
}

.lf-nav-drawer.is-open .lf-nav-drawer-backdrop {
  opacity: 1;
}

.lf-nav-drawer-panel {
  position: absolute;
  top: 0;
  right: 0;
  bottom: 0;
  width: min(380px, 88vw);
  background: var(--lf-forest-950);
  color: #f4f7f5;
  border-left: 1px solid rgba(255, 255, 255, 0.12);
  padding: 1.5rem;
  display: flex;
  flex-direction: column;
  justify-content: space-between;
  transform: translateX(100%);
  transition: transform var(--lf-transition-base);
}

.lf-nav-drawer.is-open .lf-nav-drawer-panel {
  transform: translateX(0);
}

.lf-nav-drawer-top {
  display: flex;
  align-items: center;
  justify-content: space-between;
}

.lf-nav-drawer-links {
  display: flex;
  flex-direction: column;
  gap: 0.4rem;
  margin-block: 2rem;
}

.lf-nav-drawer-link {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 0.9rem 0.5rem;
  border-bottom: 1px solid rgba(255, 255, 255, 0.08);
  color: #f4f7f5;
  text-decoration: none;
  font-family: var(--lf-font-display);
  font-size: var(--lf-text-lg);
  font-weight: 600;
}

.lf-nav-drawer-actions {
  display: flex;
  flex-direction: column;
  gap: 0.75rem;
}

@media (min-width: 960px) {
  .lf-header-nav,
  .lf-hide-mobile,
  .lf-header-tagline {
    display: inline-flex;
  }
  .lf-mobile-trigger {
    display: none;
  }
}

/* ==========================================================================
   2. HERO SECTION
   ========================================================================== */
.lf-hero {
  overflow: hidden;
  padding-block: clamp(3.5rem, 7vw, 6.5rem);
}

.lf-hero-glow {
  position: absolute;
  top: -18%;
  right: -10%;
  width: 560px;
  height: 560px;
  border-radius: 50%;
  background: radial-gradient(circle, rgba(16, 185, 129, 0.22) 0%, transparent 70%);
  pointer-events: none;
}

.lf-hero-glow--center {
  right: auto;
  left: 50%;
  transform: translateX(-50%);
}

.lf-hero-grid {
  display: grid;
  grid-template-columns: 1fr;
  gap: clamp(2.5rem, 5vw, 4rem);
  align-items: center;
}

.lf-hero-copy {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 1.25rem;
}

.lf-hero-actions {
  display: flex;
  flex-wrap: wrap;
  gap: 0.85rem;
  margin-top: 0.5rem;
}

.lf-hero-actions--center {
  justify-content: center;
}

.lf-hero-trust {
  display: inline-flex;
  align-items: center;
  gap: 0.5rem;
  font-size: var(--lf-text-xs);
  color: var(--text-muted);
  margin: 0.35rem 0 0;
}

.lf-hero-trust svg {
  color: var(--lf-emerald-500);
}

/* Split-Screen Media Frame */
.lf-hero-media-wrap {
  position: relative;
}

.lf-hero-frame {
  border-radius: var(--lf-radius-xl);
  overflow: hidden;
  border: 1px solid var(--surface-border-strong);
  aspect-ratio: 4 / 3;
  box-shadow: var(--lf-shadow-lg);
}

.lf-hero-floating-card {
  position: relative;
  margin-top: -2.25rem;
  margin-inline: 1rem;
  background: var(--surface-card-elev);
  border: 1px solid var(--surface-border-strong);
  border-radius: var(--lf-radius-lg);
  padding: 1rem 1.25rem;
  display: flex;
  align-items: center;
  gap: 1rem;
  box-shadow: var(--lf-shadow-md);
}

.lf-floating-card-icon {
  width: 44px;
  height: 44px;
  border-radius: var(--lf-radius-md);
  background: var(--lf-emerald-500);
  color: var(--lf-forest-950);
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
}

.lf-floating-card-kicker {
  display: block;
  font-size: var(--lf-text-xs);
  color: var(--text-muted);
}

.lf-floating-card-row {
  display: flex;
  align-items: center;
  gap: 0.65rem;
  margin-top: 0.15rem;
}

.lf-floating-card-row strong {
  font-family: var(--lf-font-display);
  font-size: 1.45rem;
  color: var(--text-primary);
}

/* Embedded Form Hero */
.lf-hero-form-card {
  background: var(--surface-card-elev);
  border: 1px solid var(--surface-border-strong);
  border-radius: var(--lf-radius-xl);
  padding: clamp(1.5rem, 3vw, 2.25rem);
  box-shadow: var(--lf-shadow-lg);
}

.lf-hero-form-sub {
  font-size: var(--lf-text-sm);
  color: var(--text-secondary);
  margin: 0.35rem 0 1.25rem;
}

.lf-hero-inline-stats {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 1rem;
  width: 100%;
  padding-top: 1.25rem;
  border-top: 1px solid var(--surface-border);
}

.lf-hero-inline-stat strong {
  display: block;
  font-family: var(--lf-font-display);
  font-size: 1.35rem;
  color: var(--accent-text);
}

.lf-hero-inline-stat span {
  font-size: var(--lf-text-xs);
  color: var(--text-muted);
}

/* Dashboard Cockpit Hero */
.lf-hero-cockpit {
  background: var(--surface-card);
  border: 1px solid var(--surface-border-strong);
  border-radius: var(--lf-radius-xl);
  padding: 1.5rem;
  box-shadow: var(--lf-shadow-lg);
}

.lf-cockpit-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding-bottom: 1rem;
  margin-bottom: 1rem;
  border-bottom: 1px solid var(--surface-border);
  font-size: var(--lf-text-xs);
}

.lf-cockpit-status {
  display: inline-flex;
  align-items: center;
  gap: 0.5rem;
  font-weight: 600;
}

.lf-cockpit-tag {
  font-family: var(--lf-font-mono);
  color: var(--accent-text);
}

.lf-cockpit-cards {
  display: flex;
  flex-direction: column;
  gap: 0.9rem;
}

.lf-cockpit-metric {
  background: var(--surface-card-elev);
  border: 1px solid var(--surface-border);
  border-radius: var(--lf-radius-md);
  padding: 1.1rem 1.25rem;
}

.lf-cockpit-label {
  font-size: var(--lf-text-xs);
  color: var(--text-secondary);
}

.lf-cockpit-row {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  margin-top: 0.35rem;
}

.lf-cockpit-val {
  font-family: var(--lf-font-display);
  font-size: 1.85rem;
  color: var(--text-primary);
}

.lf-cockpit-delta {
  font-family: var(--lf-font-mono);
  font-size: var(--lf-text-xs);
  color: var(--accent-text);
  font-weight: 600;
}

/* Centered & Visual Showcase Heroes */
.lf-hero-centered-head {
  max-width: 820px;
  margin-inline: auto;
  text-align: center;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 1.2rem;
}

.lf-hero-panoramic {
  position: relative;
  margin-top: 3rem;
  border-radius: var(--lf-radius-xl);
  overflow: hidden;
  aspect-ratio: 21 / 9;
  border: 1px solid var(--surface-border-strong);
  box-shadow: var(--lf-shadow-lg);
}

.lf-hero-float-badge {
  position: absolute;
  bottom: 1.25rem;
  right: 1.25rem;
  background: rgba(6, 20, 15, 0.9);
  backdrop-filter: blur(12px);
  border: 1px solid rgba(163, 230, 53, 0.35);
  border-radius: var(--lf-radius-lg);
  padding: 0.85rem 1.25rem;
  color: #f4f7f5;
}

.lf-float-val {
  display: block;
  font-family: var(--lf-font-display);
  font-size: 1.5rem;
  font-weight: 800;
  color: var(--lf-lime-400);
}

.lf-float-lbl {
  font-size: var(--lf-text-xs);
  color: #b4c2bc;
}

.lf-hero--visual {
  min-height: 620px;
  display: flex;
  align-items: center;
}

.lf-hero-backdrop {
  position: absolute;
  inset: 0;
}

.lf-hero-backdrop-scrim {
  position: absolute;
  inset: 0;
  background: linear-gradient(95deg, rgba(6, 20, 15, 0.94) 0%, rgba(6, 20, 15, 0.78) 55%, rgba(6, 20, 15, 0.45) 100%);
}

.lf-hero-visual-inner {
  position: relative;
  z-index: 2;
}

.lf-hero-copy--wide {
  max-width: 680px;
}

@media (min-width: 1024px) {
  .lf-hero-grid {
    grid-template-columns: 1.12fr 0.88fr;
  }
  .lf-hero-grid--form {
    grid-template-columns: 1.05fr 0.95fr;
  }
  .lf-hero-floating-card {
    position: absolute;
    bottom: -1.5rem;
    left: -1.5rem;
    margin: 0;
  }
}

/* ==========================================================================
   3. TRUST BAR & METRICS
   ========================================================================== */
.lf-trust-caption {
  text-align: center;
  font-family: var(--lf-font-mono);
  font-size: var(--lf-text-xs);
  text-transform: uppercase;
  letter-spacing: 0.08em;
  color: var(--text-muted);
  margin: 0 0 1.5rem;
}

.lf-logo-wall {
  display: grid;
  grid-template-columns: repeat(2, 1fr);
  gap: 1rem;
  align-items: center;
}

.lf-logo-wall--subtle {
  margin-bottom: 2.25rem;
  padding-bottom: 2rem;
  border-bottom: 1px solid var(--surface-border);
}

.lf-logo-item {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  padding: 0.75rem;
  text-align: center;
}

.lf-logo-wordmark {
  font-family: var(--lf-font-display);
  font-weight: 800;
  font-size: 1.05rem;
  letter-spacing: 0.08em;
  color: var(--text-secondary);
}

.lf-logo-sector {
  font-size: var(--lf-text-xs);
  color: var(--text-muted);
}

.lf-stats-grid {
  display: grid;
  grid-template-columns: 1fr;
  gap: 1.25rem;
}

.lf-stat-card {
  display: flex;
  flex-direction: column;
  gap: 0.35rem;
}

.lf-stat-big {
  font-family: var(--lf-font-display);
  font-size: var(--lf-text-3xl);
  font-weight: 800;
  color: var(--accent-text);
  line-height: 1.05;
}

.lf-stat-title {
  font-size: var(--lf-text-sm);
  color: var(--text-primary);
}

.lf-stat-sub {
  font-size: var(--lf-text-xs);
  color: var(--text-muted);
  margin: 0;
}

.lf-trust-editorial {
  display: grid;
  grid-template-columns: 1fr;
  gap: 2rem;
  align-items: center;
}

.lf-trust-editorial-stats {
  display: flex;
  flex-direction: column;
  gap: 1.25rem;
}

.lf-trust-stat-row {
  display: flex;
  align-items: center;
  gap: 1.25rem;
  padding-bottom: 1.15rem;
  border-bottom: 1px solid var(--surface-border);
}

@media (min-width: 640px) {
  .lf-logo-wall {
    grid-template-columns: repeat(3, 1fr);
  }
  .lf-stats-grid {
    grid-template-columns: repeat(2, 1fr);
  }
}

@media (min-width: 1024px) {
  .lf-logo-wall {
    grid-template-columns: repeat(6, 1fr);
  }
  .lf-stats-grid {
    grid-template-columns: repeat(4, 1fr);
  }
  .lf-trust-editorial {
    grid-template-columns: 0.9fr 1.1fr;
  }
}

/* ==========================================================================
   4. SERVICES SHOWCASE
   ========================================================================== */
.lf-services-grid {
  display: grid;
  grid-template-columns: 1fr;
  gap: 1.5rem;
}

.lf-service-card {
  display: flex;
  flex-direction: column;
  gap: 0.85rem;
}

.lf-service-card-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 0.75rem;
  margin-bottom: 0.35rem;
}

.lf-service-tag {
  font-family: var(--lf-font-mono);
  font-size: var(--lf-text-xs);
  font-weight: 600;
  color: var(--accent-text);
  text-transform: uppercase;
  letter-spacing: 0.05em;
}

.lf-service-desc {
  font-size: var(--lf-text-sm);
  color: var(--text-secondary);
  margin: 0;
  line-height: 1.65;
}

.lf-service-card-foot {
  margin-top: auto;
  padding-top: 0.75rem;
}

/* Interactive Tabs Variation */
.lf-services-tabs-layout {
  display: grid;
  grid-template-columns: 1fr;
  gap: 2rem;
}

.lf-services-tab-list {
  display: flex;
  flex-direction: column;
  gap: 0.75rem;
}

.lf-service-tab-btn {
  display: flex;
  align-items: center;
  gap: 1rem;
  width: 100%;
  text-align: left;
  padding: 1.15rem 1.25rem;
  border-radius: var(--lf-radius-lg);
  border: 1px solid var(--surface-border);
  background: var(--surface-card);
  color: var(--text-primary);
  cursor: pointer;
  transition: all var(--lf-transition-fast);
}

.lf-service-tab-btn.is-active {
  background: var(--lf-forest-900);
  color: #f4f7f5;
  border-color: var(--lf-emerald-500);
  box-shadow: var(--lf-shadow-md);
}

.lf-service-tab-num {
  font-family: var(--lf-font-mono);
  font-size: var(--lf-text-xs);
  color: var(--lf-emerald-500);
  font-weight: 700;
}

.lf-service-tab-meta {
  flex: 1;
  display: flex;
  flex-direction: column;
}

.lf-service-tab-meta span {
  font-size: var(--lf-text-xs);
  opacity: 0.75;
}

.lf-services-tab-panel {
  display: flex;
  flex-direction: column;
  gap: 1.5rem;
}

.lf-service-panel-media {
  position: relative;
  border-radius: var(--lf-radius-md);
  overflow: hidden;
  aspect-ratio: 16 / 8;
}

.lf-metric-pill {
  position: absolute;
  bottom: 0.85rem;
  left: 0.85rem;
  background: rgba(6, 20, 15, 0.9);
  color: var(--lf-lime-400);
  padding: 0.35rem 0.85rem;
  border-radius: var(--lf-radius-pill);
  font-family: var(--lf-font-mono);
  font-size: var(--lf-text-xs);
  font-weight: 600;
}

.lf-service-panel-body {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 1rem;
}

/* Horizontal Editorial Variation */
.lf-services-rows {
  display: flex;
  flex-direction: column;
  border-top: 1px solid var(--surface-border);
}

.lf-service-row {
  display: grid;
  grid-template-columns: 1fr;
  gap: 1.25rem;
  padding-block: 2rem;
  border-bottom: 1px solid var(--surface-border);
  align-items: start;
}

.lf-service-row-idx {
  font-family: var(--lf-font-mono);
  font-size: var(--lf-text-sm);
  font-weight: 700;
  color: var(--accent-text);
}

.lf-service-row-deliverables {
  display: flex;
  flex-wrap: wrap;
  gap: 0.5rem;
}

.lf-chip {
  font-size: var(--lf-text-xs);
  padding: 0.35rem 0.75rem;
  border-radius: var(--lf-radius-pill);
  background: var(--surface-card);
  border: 1px solid var(--surface-border);
  color: var(--text-secondary);
}

.lf-service-row-action {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 0.75rem;
}

/* Image-Led Visual Grid */
.lf-services-visual-grid {
  display: grid;
  grid-template-columns: 1fr;
  gap: 1.75rem;
}

.lf-service-visual-card {
  padding: 0;
  overflow: hidden;
  display: flex;
  flex-direction: column;
}

.lf-service-visual-img {
  position: relative;
  aspect-ratio: 16 / 9;
}

.lf-service-visual-content {
  padding: 1.5rem;
  display: flex;
  flex-direction: column;
  gap: 0.65rem;
  flex: 1;
}

@media (min-width: 768px) {
  .lf-services-grid--3,
  .lf-services-grid--4,
  .lf-services-visual-grid {
    grid-template-columns: repeat(2, 1fr);
  }
}

@media (min-width: 1024px) {
  .lf-services-grid--3 {
    grid-template-columns: repeat(3, 1fr);
  }
  .lf-services-grid--4 {
    grid-template-columns: repeat(4, 1fr);
  }
  .lf-services-tabs-layout {
    grid-template-columns: 0.85fr 1.15fr;
    align-items: start;
  }
  .lf-service-row {
    grid-template-columns: 60px 1.3fr 1fr auto;
    align-items: center;
  }
  .lf-service-row-action {
    align-items: flex-end;
  }
}

/* ==========================================================================
   5. ABOUT SECTION
   ========================================================================== */
.lf-about-grid {
  display: grid;
  grid-template-columns: 1fr;
  gap: clamp(2rem, 5vw, 4rem);
  align-items: center;
}

.lf-about-media {
  position: relative;
}

.lf-about-img-wrap {
  border-radius: var(--lf-radius-xl);
  overflow: hidden;
  aspect-ratio: 4 / 3;
  border: 1px solid var(--surface-border-strong);
}

.lf-about-quote-overlay {
  margin-top: -2rem;
  margin-inline: 1rem;
  position: relative;
  background: var(--surface-card-elev);
  border: 1px solid var(--surface-border-strong);
  border-radius: var(--lf-radius-lg);
  padding: 1.25rem 1.5rem;
  box-shadow: var(--lf-shadow-lg);
}

.lf-about-quote-overlay p {
  font-family: var(--lf-font-display);
  font-weight: 600;
  font-size: var(--lf-text-sm);
  margin: 0 0 0.6rem;
}

.lf-about-quote-overlay footer {
  font-size: var(--lf-text-xs);
  color: var(--text-muted);
}

.lf-about-copy {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 1rem;
}

.lf-body-muted {
  color: var(--text-secondary);
  font-size: var(--lf-text-base);
  margin: 0;
}

.lf-about-mini-stats {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 1rem;
  width: 100%;
  margin-top: 1rem;
  padding-top: 1.25rem;
  border-top: 1px solid var(--surface-border);
}

.lf-about-mini-stat strong {
  display: block;
  font-family: var(--lf-font-display);
  font-size: 1.35rem;
  color: var(--accent-text);
}

.lf-about-mini-stat span {
  font-size: var(--lf-text-xs);
  color: var(--text-muted);
}

.lf-manifesto-headline {
  max-width: 24ch;
  margin-bottom: 1.75rem;
}

.lf-manifesto-cols {
  display: grid;
  grid-template-columns: 1fr;
  gap: 1.5rem;
}

.lf-about-highlights-bar {
  display: grid;
  grid-template-columns: 1fr;
  gap: 1.25rem;
  margin-top: 2.5rem;
  padding: 1.75rem;
  border-radius: var(--lf-radius-lg);
  background: var(--surface-card);
  border: 1px solid var(--surface-border);
}

.lf-about-highlight-item strong {
  display: block;
  font-family: var(--lf-font-display);
  font-size: var(--lf-text-2xl);
  color: var(--accent-text);
}

.lf-founder-quote {
  font-family: var(--lf-font-display);
  font-size: var(--lf-text-xl);
  font-weight: 600;
  line-height: 1.4;
  margin: 1.25rem 0;
}

.lf-founder-meta {
  display: flex;
  align-items: center;
  gap: 0.85rem;
}

.lf-founder-avatar {
  width: 48px;
  height: 48px;
  border-radius: 50%;
  object-fit: cover;
}

.lf-founder-meta strong {
  display: block;
  font-size: var(--lf-text-sm);
}

.lf-founder-meta span {
  font-size: var(--lf-text-xs);
  color: var(--text-muted);
}

@media (min-width: 768px) {
  .lf-manifesto-cols {
    grid-template-columns: 1fr 1fr;
  }
  .lf-about-highlights-bar {
    grid-template-columns: repeat(3, 1fr);
  }
}

@media (min-width: 1024px) {
  .lf-about-grid {
    grid-template-columns: 1fr 1fr;
  }
}

/* ==========================================================================
   6. PORTFOLIO & CASE STUDIES
   ========================================================================== */
.lf-bento-grid,
.lf-portfolio-grid {
  display: grid;
  grid-template-columns: 1fr;
  gap: 1.75rem;
}

.lf-bento-card,
.lf-project-card {
  padding: 0;
  overflow: hidden;
  display: flex;
  flex-direction: column;
}

.lf-bento-img,
.lf-project-img,
.lf-rail-img,
.lf-dossier-media {
  position: relative;
  aspect-ratio: 16 / 10;
  overflow: hidden;
}

.lf-category-pill {
  position: absolute;
  top: 0.9rem;
  left: 0.9rem;
  background: rgba(6, 20, 15, 0.86);
  backdrop-filter: blur(8px);
  color: #f4f7f5;
  padding: 0.3rem 0.75rem;
  border-radius: var(--lf-radius-pill);
  font-family: var(--lf-font-mono);
  font-size: var(--lf-text-xs);
  font-weight: 600;
}

.lf-bento-content,
.lf-project-body,
.lf-rail-body {
  padding: 1.5rem;
  display: flex;
  flex-direction: column;
  gap: 0.65rem;
  flex: 1;
}

.lf-project-kpi-bar {
  display: flex;
  align-items: baseline;
  flex-wrap: wrap;
  gap: 0.65rem;
  padding-bottom: 0.75rem;
  border-bottom: 1px solid var(--surface-border);
}

.lf-project-kpi-bar strong {
  font-family: var(--lf-font-display);
  font-size: 1.65rem;
  color: var(--accent-text);
  line-height: 1;
}

.lf-project-kpi-bar span {
  font-size: var(--lf-text-xs);
  color: var(--text-muted);
}

.lf-project-client,
.lf-dossier-client {
  font-family: var(--lf-font-mono);
  font-size: var(--lf-text-xs);
  text-transform: uppercase;
  letter-spacing: 0.06em;
  color: var(--text-muted);
}

/* Deep Case Study Dossiers */
.lf-dossier-list {
  display: flex;
  flex-direction: column;
  gap: 2rem;
}

.lf-dossier-card {
  padding: 0;
  overflow: hidden;
  display: grid;
  grid-template-columns: 1fr;
}

.lf-dossier-body {
  padding: clamp(1.5rem, 3vw, 2.5rem);
  display: flex;
  flex-direction: column;
  gap: 1rem;
}

.lf-dossier-grid {
  display: grid;
  grid-template-columns: 1fr;
  gap: 1.25rem;
  margin-block: 0.5rem;
}

.lf-dossier-label {
  display: block;
  font-size: var(--lf-text-xs);
  text-transform: uppercase;
  letter-spacing: 0.05em;
  color: var(--accent-text);
  margin-bottom: 0.35rem;
}

.lf-dossier-grid p {
  font-size: var(--lf-text-sm);
  color: var(--text-secondary);
  margin: 0;
}

.lf-dossier-metrics {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 1.25rem;
  padding-top: 1.25rem;
  border-top: 1px solid var(--surface-border);
}

.lf-dossier-kpi strong {
  display: block;
  font-family: var(--lf-font-display);
  font-size: 1.5rem;
  color: var(--accent-text);
}

.lf-dossier-kpi span {
  font-size: var(--lf-text-xs);
  color: var(--text-muted);
}

/* Filter Pills & Horizontal Rail */
.lf-filter-pills {
  display: flex;
  flex-wrap: wrap;
  gap: 0.5rem;
}

.lf-filter-pills--center {
  justify-content: center;
  margin-bottom: 2rem;
}

.lf-filter-pill {
  padding: 0.55rem 1.1rem;
  border-radius: var(--lf-radius-pill);
  border: 1px solid var(--surface-border-strong);
  background: var(--surface-card);
  color: var(--text-secondary);
  font-size: var(--lf-text-xs);
  font-weight: 600;
  cursor: pointer;
  transition: all var(--lf-transition-fast);
}

.lf-filter-pill.is-active {
  background: var(--lf-forest-900);
  color: var(--lf-lime-400);
  border-color: var(--lf-forest-900);
}

.lf-portfolio-rail {
  display: grid;
  grid-auto-flow: column;
  grid-auto-columns: minmax(300px, 420px);
  gap: 1.5rem;
  overflow-x: auto;
  scroll-snap-type: x mandatory;
  padding-bottom: 1rem;
}

.lf-rail-card {
  padding: 0;
  overflow: hidden;
  scroll-snap-align: start;
  display: flex;
  flex-direction: column;
}

@media (min-width: 768px) {
  .lf-portfolio-grid {
    grid-template-columns: repeat(3, 1fr);
  }
  .lf-dossier-grid {
    grid-template-columns: 1fr 1fr;
  }
}

@media (min-width: 1024px) {
  .lf-bento-grid {
    grid-template-columns: repeat(2, 1fr);
  }
  .lf-bento-card--featured {
    grid-column: span 2;
    display: grid;
    grid-template-columns: 1.1fr 0.9fr;
  }
  .lf-bento-card--featured .lf-bento-img {
    aspect-ratio: auto;
    min-height: 360px;
  }
  .lf-dossier-card {
    grid-template-columns: 0.85fr 1.15fr;
  }
  .lf-dossier-media {
    aspect-ratio: auto;
  }
}

/* ==========================================================================
   7. WHY CHOOSE US (COMPARISON MATRIX, PILLARS & STICKY SPLIT)
   ========================================================================== */
.lf-matrix-wrap {
  overflow-x: auto;
  border: 1px solid var(--surface-border);
  border-radius: var(--lf-radius-lg);
  background: var(--surface-card-elev);
  box-shadow: var(--lf-shadow-sm);
}

.lf-matrix-table {
  width: 100%;
  border-collapse: collapse;
  min-width: 680px;
  text-align: left;
}

.lf-matrix-table th,
.lf-matrix-table td {
  padding: 1.25rem 1.5rem;
  border-bottom: 1px solid var(--surface-border);
  vertical-align: top;
  font-size: var(--lf-text-sm);
}

.lf-matrix-table th {
  font-family: var(--lf-font-display);
  font-size: var(--lf-text-xs);
  text-transform: uppercase;
  letter-spacing: 0.06em;
  color: var(--text-muted);
  background: var(--surface-card);
}

.lf-matrix-highlight-col {
  background: rgba(16, 185, 129, 0.06);
}

.lf-matrix-dim {
  display: flex;
  gap: 0.75rem;
}

.lf-matrix-dim svg {
  color: var(--accent-text);
  flex-shrink: 0;
  margin-top: 2px;
}

.lf-matrix-dim strong {
  display: block;
  margin-bottom: 0.25rem;
}

.lf-matrix-dim span {
  font-size: var(--lf-text-xs);
  color: var(--text-secondary);
}

.lf-matrix-good,
.lf-matrix-bad {
  display: flex;
  align-items: flex-start;
  gap: 0.55rem;
  font-weight: 500;
}

.lf-matrix-good svg {
  color: var(--lf-emerald-500);
  flex-shrink: 0;
  margin-top: 2px;
}

.lf-matrix-bad {
  color: var(--text-muted);
}

.lf-matrix-bad svg {
  color: var(--lf-danger-500);
  flex-shrink: 0;
  margin-top: 2px;
}

.lf-pillars-grid {
  display: grid;
  grid-template-columns: 1fr;
  gap: 1.5rem;
}

.lf-pillar-top {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 1rem;
}

.lf-pillar-num {
  font-family: var(--lf-font-mono);
  font-size: var(--lf-text-xl);
  font-weight: 700;
  color: var(--text-muted);
}

.lf-sticky-split {
  display: grid;
  grid-template-columns: 1fr;
  gap: 2.5rem;
  align-items: start;
}

.lf-sticky-stack {
  display: flex;
  flex-direction: column;
  gap: 1.25rem;
}

.lf-stack-item {
  display: flex;
  gap: 1.15rem;
  align-items: flex-start;
}

.lf-standard-tag {
  display: inline-flex;
  align-items: center;
  gap: 0.45rem;
  margin-top: 0.75rem;
  font-size: var(--lf-text-xs);
  font-weight: 600;
  color: var(--accent-text);
}

@media (min-width: 768px) {
  .lf-pillars-grid {
    grid-template-columns: repeat(2, 1fr);
  }
}

@media (min-width: 1024px) {
  .lf-sticky-split {
    grid-template-columns: 0.85fr 1.15fr;
  }
  .lf-sticky-col {
    position: sticky;
    top: 104px;
  }
}

/* ==========================================================================
   8. TESTIMONIALS
   ========================================================================== */
.lf-spotlight-layout,
.lf-testimonials-grid {
  display: grid;
  grid-template-columns: 1fr;
  gap: 1.5rem;
}

.lf-spotlight-main {
  display: flex;
  flex-direction: column;
  justify-content: space-between;
  gap: 1.5rem;
}

.lf-spotlight-quote,
.lf-carousel-quote {
  font-family: var(--lf-font-display);
  font-size: var(--lf-text-xl);
  font-weight: 600;
  line-height: 1.45;
  margin: 0;
}

.lf-spotlight-side {
  display: flex;
  flex-direction: column;
  gap: 1.25rem;
}

.lf-testimonial-card {
  display: flex;
  flex-direction: column;
  justify-content: space-between;
  gap: 1.15rem;
}

.lf-testimonial-card-top,
.lf-carousel-top,
.lf-carousel-bottom {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 1rem;
  flex-wrap: wrap;
}

.lf-stars {
  display: inline-flex;
  gap: 2px;
  color: var(--lf-lime-400);
}

.lf-testimonial-quote {
  font-size: var(--lf-text-sm);
  color: var(--text-secondary);
  line-height: 1.65;
  margin: 0;
}

.lf-testimonial-author {
  display: flex;
  align-items: center;
  gap: 0.75rem;
}

.lf-testimonial-avatar {
  width: 44px;
  height: 44px;
  border-radius: 50%;
  object-fit: cover;
}

.lf-testimonial-author strong {
  display: block;
  font-size: var(--lf-text-sm);
}

.lf-testimonial-author span {
  font-size: var(--lf-text-xs);
  color: var(--text-muted);
}

.lf-carousel-stage {
  max-width: 860px;
  margin-inline: auto;
  display: flex;
  flex-direction: column;
  gap: 1.75rem;
}

.lf-carousel-controls {
  display: inline-flex;
  align-items: center;
  gap: 0.75rem;
}

.lf-carousel-count {
  font-family: var(--lf-font-mono);
  font-size: var(--lf-text-xs);
  color: var(--text-muted);
}

.lf-compact-reviews {
  display: flex;
  flex-direction: column;
  border-top: 1px solid var(--surface-border);
}

.lf-compact-review-row {
  display: grid;
  grid-template-columns: 1fr;
  gap: 1rem;
  padding-block: 1.5rem;
  border-bottom: 1px solid var(--surface-border);
}

.lf-compact-review-meta {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 0.5rem;
}

.lf-compact-review-text {
  margin: 0;
  font-size: var(--lf-text-base);
  color: var(--text-secondary);
}

@media (min-width: 1024px) {
  .lf-spotlight-layout {
    grid-template-columns: 1.15fr 0.85fr;
  }
  .lf-testimonials-grid {
    grid-template-columns: repeat(3, 1fr);
  }
  .lf-compact-review-row {
    grid-template-columns: 0.35fr 0.65fr;
    align-items: center;
  }
}

/* ==========================================================================
   9. PRICING & PACKAGES
   ========================================================================== */
.lf-pricing-grid,
.lf-pricing-featured-layout {
  display: grid;
  grid-template-columns: 1fr;
  gap: 1.5rem;
  align-items: stretch;
}

.lf-pricing-card {
  display: flex;
  flex-direction: column;
  gap: 1.5rem;
}

.lf-pricing-card--recommended {
  background: var(--lf-forest-950);
  color: #f4f7f5;
  border: 2px solid var(--lf-emerald-500);
  box-shadow: var(--lf-shadow-lg);
}

.lf-pricing-card-head {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 0.65rem;
  padding-bottom: 1.25rem;
  border-bottom: 1px solid var(--surface-border);
}

.lf-price-row {
  display: flex;
  align-items: baseline;
  gap: 0.35rem;
}

.lf-price-val {
  font-family: var(--lf-font-display);
  font-size: var(--lf-text-3xl);
  font-weight: 800;
  color: var(--text-primary);
}

.lf-price-val--sm {
  font-size: var(--lf-text-xl);
}

.lf-price-cadence {
  font-size: var(--lf-text-xs);
  color: var(--text-muted);
}

.lf-pricing-card-foot {
  margin-top: auto;
  padding-top: 1rem;
}

.lf-pricing-flagship {
  background: var(--lf-forest-950);
  color: #f4f7f5;
  border-radius: var(--lf-radius-xl);
  padding: clamp(1.75rem, 3vw, 2.5rem);
  border: 1px solid var(--lf-emerald-500);
  display: flex;
  flex-direction: column;
  gap: 1.75rem;
}

.lf-pricing-flagship-head {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 0.75rem;
}

.lf-pricing-flagship-body {
  display: flex;
  flex-direction: column;
  gap: 1.5rem;
}

.lf-pricing-side-stack {
  display: flex;
  flex-direction: column;
  gap: 1.25rem;
}

.lf-pricing-compact-card {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 0.85rem;
}

.lf-pricing-compact-top {
  display: flex;
  justify-content: space-between;
  align-items: flex-start;
  gap: 1rem;
  width: 100%;
}

.lf-table-list {
  margin: 0;
  padding-left: 1.1rem;
  font-size: var(--lf-text-xs);
  color: var(--text-secondary);
}

.lf-pricing-note {
  text-align: center;
  font-size: var(--lf-text-xs);
  color: var(--text-muted);
  margin: 2rem 0 0;
}

@media (min-width: 1024px) {
  .lf-pricing-grid {
    grid-template-columns: repeat(3, 1fr);
  }
  .lf-pricing-featured-layout {
    grid-template-columns: 1.15fr 0.85fr;
  }
}

/* ==========================================================================
   10. FAQ ACCORDION & GRID
   ========================================================================== */
.lf-faq-contact-box {
  margin-top: 1.5rem;
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 0.85rem;
}

.lf-faq-contact-box p {
  margin: 0;
  font-size: var(--lf-text-sm);
  color: var(--text-secondary);
}

.lf-accordion {
  display: flex;
  flex-direction: column;
  gap: 0.85rem;
}

.lf-accordion-item {
  background: var(--surface-card-elev);
  border: 1px solid var(--surface-border);
  border-radius: var(--lf-radius-lg);
  overflow: hidden;
  transition: border-color var(--lf-transition-fast);
}

.lf-accordion-item.is-open {
  border-color: var(--lf-emerald-500);
}

.lf-accordion-trigger {
  width: 100%;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 1rem;
  padding: 1.2rem 1.4rem;
  background: transparent;
  border: none;
  color: var(--text-primary);
  font-family: var(--lf-font-display);
  font-size: var(--lf-text-base);
  font-weight: 600;
  text-align: left;
  cursor: pointer;
}

.lf-accordion-icon {
  transition: transform var(--lf-transition-fast);
  color: var(--accent-text);
  flex-shrink: 0;
}

.lf-accordion-item.is-open .lf-accordion-icon {
  transform: rotate(180deg);
}

.lf-accordion-panel {
  padding: 0 1.4rem 1.3rem;
  font-size: var(--lf-text-sm);
  color: var(--text-secondary);
  line-height: 1.65;
}

.lf-accordion-panel p {
  margin: 0;
}

.lf-faq-grid {
  display: grid;
  grid-template-columns: 1fr;
  gap: 1.25rem;
}

.lf-faq-card {
  display: flex;
  flex-direction: column;
  gap: 0.65rem;
}

.lf-faq-centered {
  max-width: 820px;
}

@media (min-width: 768px) {
  .lf-faq-grid {
    grid-template-columns: repeat(2, 1fr);
  }
}

/* ==========================================================================
   11. LEAD GENERATION & DYNAMIC FORM SYSTEM
   ========================================================================== */
.lf-lead-split {
  display: grid;
  grid-template-columns: 1fr;
  gap: clamp(2rem, 5vw, 4rem);
  align-items: start;
}

.lf-lead-info {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 1rem;
}

.lf-contact-details {
  display: flex;
  flex-direction: column;
  gap: 0.75rem;
  margin-top: 1.5rem;
  padding-top: 1.5rem;
  border-top: 1px solid var(--surface-border);
  width: 100%;
}

.lf-contact-item {
  display: inline-flex;
  align-items: center;
  gap: 0.65rem;
  font-size: var(--lf-text-sm);
  color: var(--text-secondary);
  text-decoration: none;
}

.lf-contact-item svg {
  color: var(--accent-text);
}

.lf-form-centered-wrap {
  max-width: 740px;
}

.lf-form-card {
  padding: clamp(1.5rem, 3.5vw, 2.5rem);
}

.lf-form-grid {
  display: grid;
  grid-template-columns: 1fr;
  gap: 1.1rem;
  margin-bottom: 1.35rem;
}

.lf-col-full {
  grid-column: 1 / -1;
}

.lf-form-success {
  text-align: center;
  padding: 2rem 1rem;
  display: flex;
  flex-direction: column;
  align-items: center;
}

.lf-form-success-icon {
  width: 52px;
  height: 52px;
  border-radius: 50%;
  background: var(--lf-emerald-500);
  color: var(--lf-forest-950);
  display: flex;
  align-items: center;
  justify-content: center;
  margin-bottom: 1rem;
}

.lf-form-alert {
  padding: 0.85rem 1rem;
  border-radius: var(--lf-radius-md);
  background: var(--lf-danger-50);
  color: var(--lf-danger-500);
  font-size: var(--lf-text-xs);
  font-weight: 600;
  margin-bottom: 1rem;
}

.lf-stepper {
  display: flex;
  align-items: center;
  gap: 0.75rem;
  margin-bottom: 1.5rem;
}

.lf-step-pill {
  display: inline-flex;
  align-items: center;
  gap: 0.5rem;
  padding: 0.45rem 0.9rem;
  border-radius: var(--lf-radius-pill);
  border: 1px solid var(--surface-border);
  background: var(--surface-card);
  color: var(--text-secondary);
  font-size: var(--lf-text-xs);
  font-weight: 600;
  cursor: pointer;
}

.lf-step-pill.is-active {
  border-color: var(--lf-emerald-500);
  color: var(--text-primary);
}

.lf-step-line {
  flex: 1;
  height: 1px;
  background: var(--surface-border);
}

.lf-inline-lead-box {
  display: flex;
  flex-direction: column;
  gap: 1.5rem;
}

@media (min-width: 640px) {
  .lf-form-grid {
    grid-template-columns: repeat(2, 1fr);
  }
  .lf-col-half {
    grid-column: span 1;
  }
}

@media (min-width: 1024px) {
  .lf-lead-split {
    grid-template-columns: 0.9fr 1.1fr;
  }
}

/* ==========================================================================
   12. FINAL CTA BANNER
   ========================================================================== */
.lf-cta-glow {
  position: absolute;
  inset: 0;
  background: radial-gradient(circle at 50% 50%, rgba(16, 185, 129, 0.22), transparent 65%);
  pointer-events: none;
}

.lf-cta-centered {
  position: relative;
  z-index: 2;
  max-width: 740px;
  margin-inline: auto;
  text-align: center;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 1.15rem;
}

.lf-cta-inset-card {
  position: relative;
  overflow: hidden;
  background: var(--lf-forest-950);
  color: #f4f7f5;
  border-radius: var(--lf-radius-xl);
  padding: clamp(2.5rem, 5vw, 4.5rem) clamp(1.5rem, 4vw, 3rem);
  border: 1px solid rgba(16, 185, 129, 0.35);
}

.lf-cta-note {
  font-size: var(--lf-text-xs);
  color: var(--text-muted);
  margin: 0.35rem 0 0;
}

.lf-cta-split {
  display: grid;
  grid-template-columns: 1fr;
  gap: 2rem;
  align-items: center;
}

.lf-cta-split-actions {
  display: flex;
  flex-direction: column;
  gap: 0.85rem;
}

@media (min-width: 1024px) {
  .lf-cta-split {
    grid-template-columns: 1.25fr 0.75fr;
  }
}

/* ==========================================================================
   13. FOOTER
   ========================================================================== */
.lf-footer {
  background: var(--surface-bg);
  color: var(--text-primary);
  padding-block: clamp(3.5rem, 6vw, 5rem) 2rem;
  border-top: 1px solid var(--surface-border);
}

.lf-footer-grid {
  display: grid;
  grid-template-columns: 1fr;
  gap: 3rem;
  padding-bottom: 3rem;
  border-bottom: 1px solid var(--surface-border);
}

.lf-footer-brand-col {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 1rem;
  max-width: 380px;
}

.lf-footer-desc {
  font-size: var(--lf-text-sm);
  color: var(--text-secondary);
  margin: 0;
}

.lf-footer-heading {
  display: block;
  font-family: var(--lf-font-display);
  font-size: var(--lf-text-xs);
  text-transform: uppercase;
  letter-spacing: 0.06em;
  color: var(--text-primary);
  margin-bottom: 0.85rem;
}

.lf-newsletter-form {
  display: flex;
  gap: 0.5rem;
  width: 100%;
}

.lf-footer-sub-ok {
  display: inline-flex;
  align-items: center;
  gap: 0.45rem;
  font-size: var(--lf-text-xs);
  color: var(--lf-lime-400);
}

.lf-footer-contact-list {
  display: flex;
  flex-direction: column;
  gap: 0.45rem;
  font-size: var(--lf-text-sm);
  color: var(--text-secondary);
}

.lf-footer-contact-list a {
  color: var(--accent-text);
  text-decoration: none;
}

.lf-footer-cols {
  display: grid;
  grid-template-columns: repeat(2, 1fr);
  gap: 2rem;
}

.lf-footer-col ul {
  list-style: none;
  padding: 0;
  margin: 0;
  display: flex;
  flex-direction: column;
  gap: 0.6rem;
}

.lf-footer-col a,
.lf-footer-inline-nav a {
  font-size: var(--lf-text-sm);
  color: var(--text-secondary);
  text-decoration: none;
  transition: color var(--lf-transition-fast);
}

.lf-footer-col a:hover,
.lf-footer-inline-nav a:hover {
  color: var(--accent-text);
}

.lf-footer-minimal-top {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 1.5rem;
  padding-bottom: 2rem;
  border-bottom: 1px solid var(--surface-border);
}

.lf-footer-inline-nav {
  display: flex;
  flex-wrap: wrap;
  gap: 1.5rem;
}

.lf-footer-bottom {
  padding-top: 1.5rem;
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 1rem;
  font-size: var(--lf-text-xs);
  color: var(--text-muted);
}

.lf-footer-socials {
  display: flex;
  flex-wrap: wrap;
  gap: 0.5rem;
}

.lf-social-pill {
  padding: 0.35rem 0.8rem;
  border-radius: var(--lf-radius-pill);
  border: 1px solid var(--surface-border-strong);
  color: var(--text-secondary);
  font-size: var(--lf-text-xs);
  text-decoration: none;
}

.lf-social-pill:hover {
  border-color: var(--lf-emerald-500);
  color: var(--accent-text);
}

@media (min-width: 768px) {
  .lf-footer-cols {
    grid-template-columns: repeat(3, 1fr);
  }
}

@media (min-width: 1024px) {
  .lf-footer-grid {
    grid-template-columns: 1fr 1.35fr;
  }
}

16. Deliverable F, H, I & J: Documentation, Compatibility Matrix & Asset Prompts
File: docs/VARIATION_MATRIX.md
| Section | Variations | Shared Required Data Keys | Optional Keys Used by Specific Variations | Safe Live-Switch? |
|---|---|---|---|---|
| header | solid-split, transparent-float, topbar-cta, minimal-drawer | brandName, navLinks, primaryCta | announcementText (topbar-cta), brandTagline (minimal-drawer), secondaryCta | 100% Safe |
| hero | split-screen, embedded-form, dashboard-metrics, centered-editorial, visual-showcase | headline, subheadline, primaryCta | heroImage (split-screen, centered-editorial, visual-showcase), liveMetrics (dashboard-metrics, split-screen), embeddedFormConfig (embedded-form) | 100% Safe |
| trustBar | metric-cards, logo-strip, editorial-proof | eyebrow | clientNames (logo-strip, metric-cards), stats (metric-cards, editorial-proof) | 100% Safe |
| services | three-col-cards, interactive-tabs, horizontal-editorial, image-led-grid, four-col-compact | headline, items[].title, items[].summary | items[].imageUrl (interactive-tabs, image-led-grid), items[].deliverables | 100% Safe |
| about | asymmetric-story, manifesto-metrics, founder-spotlight | headline, narrative, highlights | imageUrl, founderQuote, founderName, founderRole | 100% Safe |
| portfolio | bento-masonry, case-study-deep, minimal-filter-grid, horizontal-rail | headline, projects[].title, projects[].client, projects[].category, projects[].primaryMetric, projects[].imageUrl | projects[].challenge (case-study-deep), projects[].featured (bento-masonry) | 100% Safe |
| whyChooseUs | comparison-matrix, numbered-pillars, sticky-split-proof | headline, pillars[].title, pillars[].description, pillars[].icon | pillars[].agencyStandard, pillars[].legacyAgencyStandard (comparison-matrix) | 100% Safe |
| testimonials | featured-spotlight, three-col-grid, interactive-carousel, compact-wall | headline, items[].quote, items[].author, items[].role, items[].company | items[].avatarUrl, items[].resultBadge | 100% Safe |
| pricing | three-tier-cards, featured-retainer, scope-comparison-table | headline, tiers[].name, tiers[].price, tiers[].features, tiers[].ctaLabel | tiers[].recommended (three-tier-cards, featured-retainer) | 100% Safe |
| faq | split-sticky-accordion, two-col-grid, categorized-tabs | headline, items[].question, items[].answer | items[].category (categorized-tabs, two-col-grid), contactPrompt | 100% Safe |
| leadForm | split-consultation, multi-step-guided, centered-card, compact-inline-bar | headline, subheadline, fields, submitLabel | expectations, contactEmail, contactPhone, officeLocation | 100% Safe |
| finalCta | emerald-banner, dark-editorial-card, split-audit-offer | headline, subheadline, primaryCta | secondaryCta, guaranteeNote | 100% Safe |
| footer | multi-col-newsletter, dark-agency-grid, minimal-editorial | brandName, columns, copyright | newsletterTitle (multi-col-newsletter), address, phone (dark-agency-grid) | 100% Safe |
File: docs/ASSET_PROMPTS.md
All visual slots in default-content.json are structured so business owners can upload their own photography via Bring My Web's asset manager. For default stock/AI photography generation, use these clean, brand-aligned prompts (zero copyrighted marks):
 * hero.heroImage (4:3 or 21:9 Studio Collaboration):
   > "Editorial architectural photography of two modern digital growth strategists collaborating at a warm walnut table in a sunlit minimalist studio with indoor olive trees and glass partitions, subtle dark green and neutral wardrobe, shallow depth of field, 35mm lens, natural window light."
   > 
 * services.items[0..3].imageUrl (16:9 Service Visuals):
   > "Minimalist overhead flat-lay of a sleek matte-black laptop displaying clean emerald-green revenue growth analytics charts beside a ceramic espresso cup and architectural notebook on light stone surface, soft diffused studio lighting."
   > 
 * about.imageUrl (4:3 Agency Leadership):
   > "Candid executive portrait of a confident creative director and performance marketing partner standing in a modern glass-and-concrete agency studio with deep forest green accent wall, warm natural lighting, Leica M11 aesthetic."
   > 
 * portfolio.projects[0..2].imageUrl (16:10 Case Study Showcases):
   > "High-contrast commercial product and UI showcase mockup floating on a brushed charcoal and deep forest green architectural pedestal, subtle rim lighting, ultra-clean modern SaaS and e-commerce aesthetic."
   > 
File: docs/INTEGRATION_GUIDE.md
 * Mounting in Bring My Web:
   Import styles/tokens.css, styles/reset-and-base.css, and styles/sections.css once at the template entry point, then render <LeadFlowTemplate content="{pageData}" onFormSubmit="{bmwFormHandler}" sectionConfigs="{layoutState}"/>.
 * Form Submission Boundary:
   DynamicForm validates required fields, email formatting, and phone digit length client-side, then invokes onFormSubmit(values, { formId, submittedAt }). If onFormSubmit is omitted during preview mode, it emits a leadflow:formSubmit CustomEvent on window.
 * Theme Token Overrides:
   Pass themeOverrides={{ primaryAccent, highlightAccent, darkBase, fontDisplay, fontBody }} to <LeadFlowTemplate/> to live-preview brand color/font changes without mutating CSS files.
Integration Summary, Assumptions & Limitations
 * Integration Summary: The package provides 13 fully modular sections, 47 distinct layout variations, a unified JSON Schema (template.schema.json), realistic pre-populated agency copy (default-content.json), scoped CSS with automatic dark/light/tinted surface inheritance, and a zero-dependency React component registry (components/index.js).
 * Assumptions:
   * Bring My Web's host shell loads Google Fonts (Plus Jakarta Sans, Inter, and JetBrains Mono) or falls back gracefully to system geometric sans/monospace stacks defined in tokens.css.
   * Anchor links (#services, #portfolio, #contact, etc.) correspond to the default section id attributes rendered by SectionWrapper.
 * Limitations:
   * Form persistence, email notifications, and CRM webhooks are intentionally excluded per architecture rules and handled via the onFormSubmit prop boundary.
   * Default imagery URLs in default-content.json use standard HTTPS placeholder endpoints and should be mapped to Bring My Web's internal CDN assets during template ingestion.







<!-- END USER SOURCE -->
