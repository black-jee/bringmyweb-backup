# Gemini Form Library — Raw Responses

Paste all responses from Gemini into this document. You do not need to organize or rewrite them first.

Keep Gemini's output intact, including headings, tables, code blocks, schemas, and explanations. If the response is very long, paste it under a new heading and continue in the next section.

---

## Gemini response 1

[1. Complete Form-Category Catalogue
To serve a multi-template website builder across retail, SaaS, local services, hospitality, education, and creator portfolios, the initial 14 categories are expanded to 18 core categories by adding Real Estate & Property, Healthcare & Wellness, Legal & Compliance, and Hospitality & Dining.
| ID | Category Name | Primary Purpose | Target Website Archetypes |
|---|---|---|---|
| inquiry | Inquiry | Pre-sale discovery, custom quotes, and service feasibility checks. | Agencies, B2B SaaS, freelancers, custom manufacturers. |
| contact | Contact | Direct communication, routing to departments, and callback requests. | All business sites, portfolios, local shops. |
| feedback | Feedback | Post-experience ratings, product reviews, and testimonial capture. | E-commerce, SaaS, restaurants, service providers. |
| registration | Registration | Account onboarding, membership signups, and directory listings. | Communities, SaaS apps, clubs, gyms. |
| booking | Booking | Resource, room, vehicle, or equipment reservation over date/time ranges. | Hotels, rentals, studios, co-working spaces. |
| appointment | Appointment | 1-on-1 time-slot scheduling with specific staff or practitioners. | Salons, consultants, coaches, repair services. |
| application | Application | Vetting candidates for jobs, grants, partnerships, or vendor programs. | Corporate career pages, startups, incubators, marketplaces. |
| business | Business | B2B operations, wholesale onboarding, RFP submissions, and vendor intake. | Distributors, agencies, enterprise portals. |
| survey | Survey | Multi-question structured research, NPS scoring, and market segmentation. | Product teams, researchers, media outlets. |
| support | Support | Issue triage, bug reporting, warranty claims, and return authorizations. | Software companies, hardware brands, e-commerce. |
| subscription | Subscription | Recurring content opt-ins, waitlists, and alert preferences. | Blogs, newsletters, product launches, media. |
| order | Order | Custom product configuration, bulk ordering, and COD/invoice requests. | Bakeries, print shops, wholesale, local delivery. |
| event | Event | Ticket RSVP, speaker proposals, sponsorship inquiries, and booth requests. | Conferences, weddings, workshops, concerts. |
| education | Education | Course enrollment, tutoring intake, scholarship requests, and syllabus downloads. | Academies, coaching centers, online creators. |
| real_estate | Real Estate & Property | Property viewing requests, tenant screening, and home valuation inquiries. | Realtors, property managers, architectural firms. |
| healthcare | Healthcare & Wellness | Patient intake, symptom pre-screening, and fitness/nutrition assessments. | Clinics, therapists, personal trainers, spas. |
| legal_compliance | Legal & Compliance | Case evaluations, GDPR/data deletion requests, and NDA/consent capture. | Law firms, regulated SaaS, corporate portals. |
| hospitality | Hospitality & Dining | Table reservations, private dining/catering quotes, and dietary preference capture. | Restaurants, cafes, event caterers, resorts. |
2. Structural Layout Archetypes (Design Variations)
Instead of superficial color swaps, each form supports a curated subset of 8 structurally distinct layout variants. Templates control the visual skin (tokens), while the layout variant controls DOM hierarchy, spatial flow, and interaction mechanics.
 * minimal (Inline / Single-Column Stream): Zero card chrome, borderless or underline-only inputs, compact vertical spacing, inline labels or floating placeholders. Built for hero sections, footers, and editorial pages.
 * modern (Split-Panel / Asymmetric Grid): Two-column desktop layout pairing a sticky contextual sidebar (value proposition, contact details, trust badges, or live summary) on the left with a clean 12-column CSS Grid form canvas on the right.
 * professional (Structured Fieldset / Enterprise Density): Grouped logical sections with explicit <fieldset> and <legend> headers, top-aligned labels, helper microcopy beneath inputs, clear border enclosures, and multi-column row pairing (e.g., First/Last Name, City/State/ZIP).
 * creative (Asymmetric / Editorial Canvas): Oversized display typography for prompts, staggered input widths, expressive focus transitions, custom radio/checkbox pill cards, and visual option selectors with icons/thumbnails.
 * multi_step (Segmented Wizard): Breaks complex schemas into discrete logical stages (steps[]). Renders a step indicator, per-step validation gating, Back/Next navigation, and an optional final review summary before submission.
 * card_based (Elevated Modular Cards): Each logical field group or question sits inside an isolated elevated surface (surface-elevated) with distinct internal padding, visual separation between sections, and progressive focus highlighting.
 * conversational (One-Question-at-a-Time Flow): Displays a single active field in the viewport center with keyboard-driven progression (Enter to advance), smooth vertical/horizontal slide transitions, dynamic text interpolation (piping previous answers into subsequent labels), and a completion progress bar.
 * compact_bar (Horizontal / Toolbar Strip): Single-row horizontal flex/grid layout on desktop (input + input + submit CTA) that collapses gracefully into a stacked column on mobile viewports.
3. Initial Collection of 50 Reusable Form Types
Each entry defines a canonical form blueprint with its ID, Category, Tier (free | pro), Complexity, Core Fields, and supported Structural Layout Variants.
| # | Form ID | Form Name | Category | Tier | Supported Layout Variants | Key Functional Highlights |
|---|---|---|---|---|---|---|
| 01 | contact-standard | General Contact Form | contact | free | minimal, modern, professional, card_based | Name, email, subject select, message, honeypot spam guard. |
| 02 | contact-callback | Instant Callback Request | contact | free | minimal, compact_bar, card_based | Phone with country dial code, preferred time window radio. |
| 03 | contact-department | Department-Routed Contact | contact | pro | modern, professional, card_based | Conditional fields triggered by department (Sales, Press, Billing). |
| 04 | inquiry-project-quote | Custom Project & Quote Request | inquiry | pro | modern, professional, multi_step, card_based | Scope multi-select, budget range radio, timeline date, brief upload. |
| 05 | inquiry-service-quick | Quick Service Inquiry | inquiry | free | minimal, modern, card_based | Service dropdown, postal code, short description. |
| 06 | inquiry-agency-brief | Creative / Agency Discovery Brief | inquiry | pro | multi_step, conversational, creative | Brand goals, target audience, competitor URLs, reference file upload. |
| 07 | inquiry-manufacturing | Custom Spec & RFQ Inquiry | inquiry | pro | professional, multi_step | Material select, quantity number, tolerance specs, CAD/PDF upload. |
| 08 | feedback-csat | Customer Satisfaction (CSAT) | feedback | free | minimal, card_based, conversational | 1–5 rating scale, conditional follow-up text if score \le 3. |
| 09 | feedback-nps | Net Promoter Score (NPS) Survey | feedback | pro | minimal, card_based, conversational | 0–10 segmented scale, promoter/detractor conditional prompt. |
| 10 | feedback-product-review | Verified Product / Service Review | feedback | free | modern, professional, card_based | Star rating, headline, pros/cons, photo upload, display name. |
| 11 | feedback-testimonial | Video / Text Testimonial Collector | feedback | pro | creative, conversational, card_based | Role/company, impact story, avatar upload, marketing consent checkbox. |
| 12 | reg-account-basic | Standard Account Registration | registration | free | minimal, modern, card_based | Full name, email, password strength meter, terms acceptance. |
| 13 | reg-membership-tier | Club / Community Membership Signup | registration | pro | modern, multi_step, card_based | Tier selection cards, interest tags multi-select, profile bio. |
| 14 | reg-vendor-directory | Marketplace / Directory Listing | registration | pro | professional, multi_step | Business name, category, address, logo upload, operating hours. |
| 15 | book-hotel-stay | Room / Accommodation Reservation | booking | pro | modern, compact_bar, card_based | Check-in/check-out date range, adults/children counters, room type. |
| 16 | book-equipment-rental | Equipment / Vehicle Rental | booking | pro | modern, professional, multi_step | Asset category, pickup/return dates, insurance add-on checkboxes. |
| 17 | book-studio-space | Studio / Co-working Space Booking | booking | free | modern, card_based | Date, duration select, headcount number, AV/equipment multi-select. |
| 18 | appt-consultation | 1-on-1 Discovery Call Booking | appointment | free | minimal, modern, conversational | Topic select, preferred date, time-of-day radio, meeting mode. |
| 19 | appt-salon-wellness | Salon / Spa Service Appointment | appointment | pro | modern, card_based, multi_step | Service multi-select, specialist preference, date/time slot, notes. |
| 20 | appt-home-repair | On-Site Technician / Repair Visit | appointment | pro | professional, multi_step | Issue category, urgency radio, street address, appliance photo upload. |
| 21 | app-job-standard | Job Application Form | application | free | modern, professional, multi_step | Contact info, LinkedIn/portfolio URL, resume PDF upload, cover note. |
| 22 | app-job-executive | Multi-Stage Role Application | application | pro | multi_step, professional | Experience years, work authorization conditional, salary expectation, files. |
| 23 | app-partner-affiliate | Affiliate / Partner Program Intake | application | pro | modern, card_based, conversational | Primary channel select, audience size range, promotional strategy. |
| 24 | app-grant-scholarship | Grant / Fellowship Application | application | pro | multi_step, professional | Applicant background, project abstract, budget breakdown, supporting docs. |
| 25 | biz-wholesale-account | B2B Wholesale / Trade Account | business | pro | professional, multi_step | Company legal name, tax/VAT ID, estimated monthly volume, resale cert upload. |
| 26 | biz-sponsorship | Brand Sponsorship / Media Kit Request | business | free | modern, card_based | Brand name, campaign budget range, target deliverables multi-select. |
| 27 | biz-vendor-onboarding | Supplier / Vendor Compliance Intake | business | pro | professional, multi_step | Entity type, banking/invoicing contact, compliance checkboxes, W-9/tax upload. |
| 28 | survey-market-research | Customer Persona & Market Survey | survey | pro | conversational, multi_step, card_based | Demographic selects, multi-select pain points, matrix/radio rankings. |
| 29 | survey-onboarding-quiz | Product Recommendation Quiz | survey | pro | conversational, creative, multi_step | Branching conditional questions leading to tailored recommendation state. |
| 30 | survey-exit-intent | Churn / Exit Feedback Poll | survey | free | minimal, card_based, conversational | Primary reason radio, conditional "Other" text, optional follow-up email. |
| 31 | support-ticket | Technical Support Ticket | support | free | modern, professional, card_based | Product/plan select, severity radio, steps to reproduce, screenshot upload. |
| 32 | support-rma-return | Return / Exchange Authorization (RMA) | support | pro | multi_step, professional | Order number, item condition radio, resolution preference, defect photo. |
| 33 | support-bug-report | Structured Bug & Issue Report | support | pro | professional, card_based | Environment/OS select, expected vs. actual behavior, log/video upload. |
| 34 | sub-newsletter-minimal | Single-Field Newsletter Opt-In | subscription | free | minimal, compact_bar | Email input, inline submit button, GDPR consent micro-checkbox. |
| 35 | sub-newsletter-segmented | Topic-Segmented Digest Signup | subscription | free | modern, card_based, creative | First name, email, topic interest checkboxes, frequency radio. |
| 36 | sub-waitlist-launch | Product Launch / Beta Waitlist | subscription | free | minimal, compact_bar, creative, conversational | Email, role/use-case select, referral source dropdown. |
| 37 | order-custom-commission | Custom Product / Commission Order | order | pro | multi_step, creative, card_based | Dimensions/options, finish radio, custom engraving text, reference upload. |
| 38 | order-bulk-quote | Wholesale / Bulk Order Sheet | order | pro | professional, modern | SKU/item multi-select, unit quantity number, delivery date, PO number. |
| 39 | order-catering-bakery | Custom Cake / Catering Order | order | pro | multi_step, card_based | Event date, guest count number, flavor/menu checkboxes, allergy notes. |
| 40 | event-rsvp-simple | Event / Wedding RSVP | event | free | minimal, creative, card_based, conversational | Attending radio, conditional guest count + dietary restrictions. |
| 41 | event-conference-reg | Workshop / Conference Registration | event | pro | multi_step, modern, professional | Ticket tier radio, track/session multi-select, badge title, accessibility needs. |
| 42 | event-speaker-cfp | Call for Speakers (CFP) Proposal | event | pro | professional, multi_step | Talk title, format radio, abstract long-text, speaker bio, slide sample upload. |
| 43 | edu-course-enrollment | Course / Cohort Enrollment | education | free | modern, multi_step, card_based | Course select, experience level radio, learning goals, schedule preference. |
| 44 | edu-tutoring-intake | Private Tutoring / Coaching Intake | education | pro | modern, professional, conversational | Subject multi-select, current grade/level, target exam date, parent/student contact. |
| 45 | edu-syllabus-lead | Curriculum / Brochure Download Gate | education | free | minimal, modern, compact_bar | Name, email, intake term select, instant resource unlock on submit. |
| 46 | re-property-viewing | Property Tour / Viewing Request | real_estate | free | modern, card_based, compact_bar | Property ref (prefillable), tour type (In-person/Video) radio, preferred date. |
| 47 | re-home-valuation | Free Property Valuation Inquiry | real_estate | pro | multi_step, conversational, modern | Property address, property type, bedrooms/bathrooms numbers, sell timeline. |
| 48 | health-patient-intake | New Patient / Client Pre-Intake | healthcare | pro | multi_step, professional | DOB date, emergency contact, medical history checkboxes, consent signature text. |
| 49 | legal-case-evaluation | Confidential Case Evaluation | legal_compliance | pro | modern, professional, card_based | Practice area select, incident date, brief summary, confidentiality disclaimer. |
| 50 | hosp-table-reservation | Restaurant Table Reservation | hospitality | free | minimal, compact_bar, modern, card_based | Party size number, date, seating area radio, occasion/allergy notes. |
4. Reusable Field-Schema Specification
Forms are defined purely as declarative, serializable JSON/TypeScript AST objects. No executable functions, raw HTML strings, or eval-able expressions are permitted inside form definitions.
Supported Field Primitives (FieldType)
 * Textual: text, email, tel, url, password, textarea
 * Numeric & Temporal: number, currency, date, time, datetime
 * Selection: select, multi_select, radio, checkbox, checkbox_group, rating_scale
 * Rich & Structural: file, consent_checkbox, hidden, section_divider
Declarative Conditional Logic (ConditionRule)
Conditional visibility and dynamic requirement rules use a deterministic AST predicate structure evaluated safely at runtime:
export type ComparisonOperator =
  | 'equals'
  | 'not_equals'
  | 'in'
  | 'not_in'
  | 'greater_than'
  | 'less_than'
  | 'is_empty'
  | 'is_not_empty';

export interface ConditionLeaf {
  field: string; // Target field name
  operator: ComparisonOperator;
  value?: string | number | boolean | Array<string | number>;
}

export interface ConditionGroup {
  combinator: 'AND' | 'OR';
  rules: Array<ConditionLeaf | ConditionGroup>;
}

Complete Form Definition Contract (FormBlueprint)
export type FormTier = 'free' | 'pro';

export type LayoutVariant =
  | 'minimal'
  | 'modern'
  | 'professional'
  | 'creative'
  | 'multi_step'
  | 'card_based'
  | 'conversational'
  | 'compact_bar';

export interface ValidationRuleSet {
  required?: boolean;
  requiredMessage?: string;
  minLength?: number;
  maxLength?: number;
  min?: number;
  max?: number;
  pattern?: string; // Safe regex source string compiled with bounded flags
  patternMessage?: string;
  fileAccept?: string[]; // MIME types e.g. ['application/pdf', 'image/png']
  maxFileSizeBytes?: number;
  maxFiles?: number;
}

export interface SelectOption {
  value: string;
  label: string;
  description?: string;
  iconName?: string; // Semantic icon key resolved by host icon adapter
  disabled?: boolean;
}

export interface FormFieldSchema {
  id: string;
  name: string;
  type:
    | 'text'
    | 'email'
    | 'tel'
    | 'url'
    | 'password'
    | 'textarea'
    | 'number'
    | 'date'
    | 'time'
    | 'select'
    | 'multi_select'
    | 'radio'
    | 'checkbox'
    | 'checkbox_group'
    | 'rating_scale'
    | 'file'
    | 'consent_checkbox'
    | 'hidden';
  label: string;
  placeholder?: string;
  helpText?: string;
  defaultValue?: unknown;
  options?: SelectOption[];
  validation?: ValidationRuleSet;
  visibilityCondition?: ConditionGroup;
  requiredCondition?: ConditionGroup;
  layoutHints?: {
    colSpan?: 1 | 2 | 3 | 4 | 6 | 12; // 12-column responsive grid hint
    rows?: number; // For textarea
    scaleMin?: number; // For rating_scale
    scaleMax?: number;
    scaleMinLabel?: string;
    scaleMaxLabel?: string;
    autoComplete?: string; // HTML autocomplete attribute token
  };
}

export interface FormStepSchema {
  id: string;
  title: string;
  description?: string;
  fieldNames: string[];
}

export interface FormBlueprint {
  id: string; // e.g., 'inquiry-project-quote'
  version: string; // SemVer e.g., '1.0.0'
  category: string;
  name: string;
  description: string;
  tier: FormTier;
  tags: string[];

  fields: FormFieldSchema[];
  steps?: FormStepSchema[]; // Used when layout is 'multi_step' or 'card_based'

  layoutConfig: {
    defaultVariant: LayoutVariant;
    supportedVariants: LayoutVariant[];
    gridColumns: 12;
    showProgressIndicator?: boolean;
    submitButtonText: string;
    submittingButtonText?: string;
    resetOnSuccess?: boolean;
  };

  states: {
    successTitle: string;
    successMessage: string;
    errorTitle: string;
    errorFallbackMessage: string;
  };

  featureMetadata: {
    hasConditionalLogic: boolean;
    hasFileUpload: boolean;
    hasMultiStep: boolean;
    estimatedCompletionSeconds: number;
    supportedLocales: string[];
  };

  compatibility: {
    minContainerWidthPx: number;
    supportsCompactEmbed: boolean;
    requiresMultipartUpload: boolean;
  };

  previewConfig: {
    samplePrefillData: Record<string, unknown>;
    recommendedAspectRatio: 'portrait' | 'landscape' | 'square';
    sidebarContent?: {
      eyebrow?: string;
      heading: string;
      body: string;
      highlights?: string[];
    };
  };
}

5. Universal Component Architecture & Template Compatibility Strategy
Architectural Separation of Concerns
The form system is split into four decoupled layers so presentation never couples to transport, storage, or specific website templates:
┌─────────────────────────────────────────────────────────────────┐
│ Host Website Template (CSS Variables / Theme Tokens + Layout)    │
└───────────────────────────────┬─────────────────────────────────┘
                                │ Injects CSS Custom Properties
                                ▼
┌─────────────────────────────────────────────────────────────────┐
│ @dimw/forms-ui (Layout Renderers + Accessible Field Primitives) │
│  ├── MinimalRenderer     ├── MultiStepRenderer                  │
│  ├── ModernSplitRenderer ├── ConversationalRenderer             │
│  └── CardBasedRenderer   └── FieldRegistry (Input Components)   │
└───────────────────────────────┬─────────────────────────────────┘
                                │ Consumes Headless State
                                ▼
┌─────────────────────────────────────────────────────────────────┐
│ @dimw/forms-core (Headless State Engine + AST Evaluator)        │
│  ├── useUniversalForm()  ├── ConditionEvaluator                 │
│  ├── ValidationEngine    └── StepController                     │
└───────────────────────────────┬─────────────────────────────────┘
                                │ Emits Normalized Payload
                                ▼
┌─────────────────────────────────────────────────────────────────┐
│ Host Submission Adapter (onSubmit callback / Transport Agnostic)│
│  (Webhook, Email Relay, Mock Preview Handler, or Custom API)    │
└─────────────────────────────────────────────────────────────────┘

Multi-Template Compatibility Strategy (Semantic Design Token Contract)
A single form component renders natively inside a brutalist portfolio, a luxury hotel template, or a corporate SaaS theme without per-template CSS overrides by consuming scoped CSS Custom Properties (--dimw-form-*) with resilient system fallbacks:
 * Zero Hardcoded Visual Tokens: Components reference semantic tokens rather than raw hex codes, pixel font sizes, or fixed radii:
   * Typography: --dimw-form-font-family, --dimw-form-heading-font, --dimw-form-label-size, --dimw-form-input-size, --dimw-form-label-weight
   * Color Surface & Ink: --dimw-form-bg, --dimw-form-surface-elevated, --dimw-form-text-primary, --dimw-form-text-muted, --dimw-form-border, --dimw-form-border-focus
   * Brand & Semantic States: --dimw-form-accent, --dimw-form-accent-contrast, --dimw-form-error, --dimw-form-error-bg, --dimw-form-success, --dimw-form-success-bg
   * Geometry & Density: --dimw-form-radius-input, --dimw-form-radius-card, --dimw-form-radius-button, --dimw-form-space-gap, --dimw-form-input-height, --dimw-form-shadow-card
 * Automatic Template Bridge: Each website template maps its global theme variables to the --dimw-form-* namespace at the section wrapper level ([data-dimw-form-theme]), allowing two forms on the same page (e.g., a dark-mode footer newsletter and a light-mode main contact section) to inherit contrasting palettes simultaneously.
 * Container Queries Over Viewport Media Queries: Form grids use CSS Container Queries (@container (min-width: 540px)) instead of window breakpoints. If a template places a form inside a narrow 400px sidebar, the form automatically stacks to 1 column even on a 1920px desktop monitor.
 * Transport-Agnostic Submission Contract: The UI package accepts an async onSubmit(payload, context) prop. In editor preview mode, the builder passes a simulated delay handler; in production, the host passes whatever endpoint or webhook integration the site uses—requiring zero database, auth, or storage dependencies inside the form package.
6. Standardized React Package Structure
packages/
└── universal-forms/
    ├── package.json
    ├── tsconfig.json
    ├── README.md
    └── src/
        ├── index.ts                         # Public barrel exports
        ├── types/
        │   ├── schema.types.ts              # FormBlueprint, FormFieldSchema, ConditionGroup
        │   ├── runtime.types.ts             # SubmissionPayload, FormStatus, ValidationErrors
        │   └── theme.types.ts               # Semantic token interfaces
        ├── core/
        │   ├── condition-evaluator.ts       # Pure AST visibility & dynamic required evaluator
        │   ├── validation-engine.ts         # Synchronous + file constraint validator
        │   ├── use-universal-form.ts        # Headless React hook managing values, dirty, errors, steps
        │   └── sanitizer.ts                 # Input normalization & honeypot check
        ├── registry/
        │   ├── catalog.ts                   # Master index of all 50 FormBlueprints
        │   ├── categories.ts                # Category metadata & filtering helpers
        │   └── blueprints/
        │       ├── inquiry/
        │       │   └── project-quote.ts     # Example blueprint (provided below)
        │       ├── contact/
        │       ├── feedback/
        │       └── ...                      # Grouped by category
        ├── components/
        │   ├── UniversalForm.tsx            # Top-level orchestrator & layout switcher
        │   ├── layouts/
        │   │   ├── MinimalLayout.tsx
        │   │   ├── ModernSplitLayout.tsx
        │   │   ├── ProfessionalLayout.tsx
        │   │   ├── CreativeLayout.tsx
        │   │   ├── MultiStepLayout.tsx
        │   │   ├── CardBasedLayout.tsx
        │   │   ├── ConversationalLayout.tsx
        │   │   └── CompactBarLayout.tsx
        │   ├── fields/
        │   │   ├── FieldRenderer.tsx        # Maps field.type to accessible primitive
        │   │   ├── TextInputField.tsx
        │   │   ├── TextareaField.tsx
        │   │   ├── SelectField.tsx
        │   │   ├── MultiSelectField.tsx
        │   │   ├── RadioGroupField.tsx
        │   │   ├── CheckboxField.tsx
        │   │   ├── RatingScaleField.tsx
        │   │   └── FileUploadField.tsx
        │   └── feedback/
        │       ├── StepProgressBar.tsx
        │       ├── SubmissionSuccess.tsx
        │       └── SubmissionErrorBanner.tsx
        ├── styles/
        │   ├── tokens.css                   # Default fallback CSS custom properties
        │   └── layouts.css                  # Container-query grid & layout rules
        └── __tests__/
            ├── condition-evaluator.test.ts
            ├── validation-engine.test.ts
            ├── schema-integrity.test.ts     # Validates all 50 blueprints against contract
            └── universal-form.a11y.test.tsx # Jest-axe & keyboard navigation tests

7. Example Complete Form Package (inquiry-project-quote)
Below is a production-ready implementation showing the separation between the declarative blueprint, the headless condition/validation engine, and the accessible React renderer.
A. Declarative Form Blueprint (src/registry/blueprints/inquiry/project-quote.ts)
import { FormBlueprint } from '../../../types/schema.types';

export const inquiryProjectQuoteBlueprint: FormBlueprint = {
  id: 'inquiry-project-quote',
  version: '1.0.0',
  category: 'inquiry',
  name: 'Custom Project & Quote Request',
  description: 'Captures project scope, budget range, timeline, and supporting briefs for service quotes.',
  tier: 'pro',
  tags: ['quote', 'agency', 'freelance', 'b2b', 'lead-gen'],

  fields: [
    {
      id: 'fld_full_name',
      name: 'fullName',
      type: 'text',
      label: 'Full Name',
      placeholder: 'Jordan Taylor',
      validation: { required: true, minLength: 2, maxLength: 80 },
      layoutHints: { colSpan: 6, autoComplete: 'name' },
    },
    {
      id: 'fld_work_email',
      name: 'workEmail',
      type: 'email',
      label: 'Work Email',
      placeholder: 'jordan@company.com',
      validation: { required: true },
      layoutHints: { colSpan: 6, autoComplete: 'email' },
    },
    {
      id: 'fld_company',
      name: 'companyName',
      type: 'text',
      label: 'Company or Organization',
      placeholder: 'Acme Studio',
      validation: { maxLength: 100 },
      layoutHints: { colSpan: 6, autoComplete: 'organization' },
    },
    {
      id: 'fld_phone',
      name: 'phone',
      type: 'tel',
      label: 'Phone Number (Optional)',
      placeholder: '+1 (555) 234-5678',
      validation: {
        pattern: '^[+0-9\\s().-]{7,20}$',
        patternMessage: 'Enter a valid phone number.',
      },
      layoutHints: { colSpan: 6, autoComplete: 'tel' },
    },
    {
      id: 'fld_services',
      name: 'services',
      type: 'checkbox_group',
      label: 'Services Needed',
      helpText: 'Select all areas that apply to this project.',
      options: [
        { value: 'strategy', label: 'Brand & Product Strategy' },
        { value: 'design', label: 'UI/UX & Web Design' },
        { value: 'development', label: 'Full-Stack Web Development' },
        { value: 'ecommerce', label: 'E-Commerce Integration' },
      ],
      validation: { required: true, requiredMessage: 'Select at least one service.' },
      layoutHints: { colSpan: 12 },
    },
    {
      id: 'fld_budget',
      name: 'budgetRange',
      type: 'radio',
      label: 'Estimated Budget',
      options: [
        { value: 'under_5k', label: 'Under $5,000' },
        { value: '5k_15k', label: '$5,000 – $15,000' },
        { value: '15k_50k', label: '$15,000 – $50,000' },
        { value: '50k_plus', label: '$50,000+' },
      ],
      validation: { required: true },
      layoutHints: { colSpan: 6 },
    },
    {
      id: 'fld_target_date',
      name: 'targetLaunchDate',
      type: 'date',
      label: 'Target Launch Date',
      layoutHints: { colSpan: 6 },
    },
    {
      id: 'fld_existing_url',
      name: 'existingWebsiteUrl',
      type: 'url',
      label: 'Current Website URL',
      placeholder: 'https://example.com',
      helpText: 'Required when requesting design or e-commerce upgrades.',
      visibilityCondition: {
        combinator: 'OR',
        rules: [
          { field: 'services', operator: 'in', value: 'design' },
          { field: 'services', operator: 'in', value: 'ecommerce' },
        ],
      },
      layoutHints: { colSpan: 12, autoComplete: 'url' },
    },
    {
      id: 'fld_project_brief',
      name: 'projectBrief',
      type: 'textarea',
      label: 'Project Goals & Key Requirements',
      placeholder: 'Describe your objectives, deliverables, and key milestones...',
      validation: { required: true, minLength: 20, maxLength: 2000 },
      layoutHints: { colSpan: 12, rows: 4 },
    },
    {
      id: 'fld_brief_file',
      name: 'attachment',
      type: 'file',
      label: 'Attach RFP or Project Brief (Optional)',
      helpText: 'Accepted formats: PDF, DOCX, PNG, JPG up to 10 MB.',
      validation: {
        fileAccept: [
          'application/pdf',
          'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
          'image/png',
          'image/jpeg',
        ],
        maxFileSizeBytes: 10 * 1024 * 1024,
        maxFiles: 1,
      },
      layoutHints: { colSpan: 12 },
    },
  ],

  steps: [
    {
      id: 'step_contact',
      title: 'Your Details',
      description: 'Tell us who we will be collaborating with.',
      fieldNames: ['fullName', 'workEmail', 'companyName', 'phone'],
    },
    {
      id: 'step_scope',
      title: 'Scope & Budget',
      description: 'Define deliverables, timeline, and investment range.',
      fieldNames: ['services', 'budgetRange', 'targetLaunchDate', 'existingWebsiteUrl'],
    },
    {
      id: 'step_brief',
      title: 'Project Brief',
      description: 'Share context and optional supporting documents.',
      fieldNames: ['projectBrief', 'attachment'],
    },
  ],

  layoutConfig: {
    defaultVariant: 'modern',
    supportedVariants: ['minimal', 'modern', 'professional', 'multi_step', 'card_based'],
    gridColumns: 12,
    showProgressIndicator: true,
    submitButtonText: 'Request Custom Quote',
    submittingButtonText: 'Sending Request...',
    resetOnSuccess: false,
  },

  states: {
    successTitle: 'Quote Request Received',
    successMessage: 'Thank you. Our team will review your project brief and reply within 1 business day.',
    errorTitle: 'Submission Failed',
    errorFallbackMessage: 'We could not send your request right now. Please check your connection and try again.',
  },

  featureMetadata: {
    hasConditionalLogic: true,
    hasFileUpload: true,
    hasMultiStep: true,
    estimatedCompletionSeconds: 90,
    supportedLocales: ['en'],
  },

  compatibility: {
    minContainerWidthPx: 300,
    supportsCompactEmbed: false,
    requiresMultipartUpload: true,
  },

  previewConfig: {
    samplePrefillData: {
      fullName: 'Jordan Taylor',
      workEmail: 'jordan@acmestudio.co',
      companyName: 'Acme Studio',
      services: ['design', 'development'],
      budgetRange: '15k_50k',
      projectBrief: 'We are replatforming our marketing site and need a modular design system.',
    },
    recommendedAspectRatio: 'landscape',
    sidebarContent: {
      eyebrow: 'Start a Project',
      heading: 'Tell us about what you are building.',
      body: 'Share your goals and timeline. We respond to every qualified inquiry with a structured scope and estimate.',
      highlights: ['Response within 24 hours', 'NDA available on request', 'Fixed-scope or retainer options'],
    },
  },
};

B. Safe Condition & Validation Engine (src/core/condition-evaluator.ts)
import { ConditionGroup, ConditionLeaf } from '../types/schema.types';

function evaluateLeaf(leaf: ConditionLeaf, values: Record<string, unknown>): boolean {
  const actual = values[leaf.field];

  switch (leaf.operator) {
    case 'equals':
      return actual === leaf.value;
    case 'not_equals':
      return actual !== leaf.value;
    case 'in':
      if (Array.isArray(actual)) {
        return actual.includes(leaf.value);
      }
      if (Array.isArray(leaf.value)) {
        return leaf.value.includes(actual as string | number);
      }
      return false;
    case 'not_in':
      if (Array.isArray(actual)) {
        return !actual.includes(leaf.value);
      }
      if (Array.isArray(leaf.value)) {
        return !leaf.value.includes(actual as string | number);
      }
      return true;
    case 'greater_than':
      return typeof actual === 'number' && typeof leaf.value === 'number' && actual > leaf.value;
    case 'less_than':
      return typeof actual === 'number' && typeof leaf.value === 'number' && actual < leaf.value;
    case 'is_empty':
      return (
        actual === undefined ||
        actual === null ||
        actual === '' ||
        (Array.isArray(actual) && actual.length === 0)
      );
    case 'is_not_empty':
      return !(
        actual === undefined ||
        actual === null ||
        actual === '' ||
        (Array.isArray(actual) && actual.length === 0)
      );
    default:
      return false;
  }
}

export function evaluateConditionGroup(
  group: ConditionGroup | undefined,
  values: Record<string, unknown>
): boolean {
  if (!group || group.rules.length === 0) {
    return true;
  }

  if (group.combinator === 'AND') {
    return group.rules.every((rule) =>
      'combinator' in rule ? evaluateConditionGroup(rule, values) : evaluateLeaf(rule, values)
    );
  }

  return group.rules.some((rule) =>
    'combinator' in rule ? evaluateConditionGroup(rule, values) : evaluateLeaf(rule, values)
  );
}

C. Headless Form Hook (src/core/use-universal-form.ts)
import { useCallback, useMemo, useState } from 'react';
import { FormBlueprint, FormFieldSchema } from '../types/schema.types';
import { evaluateConditionGroup } from './condition-evaluator';

export type FormStatus = 'idle' | 'submitting' | 'success' | 'error';

export interface SubmissionContext {
  formId: string;
  formVersion: string;
  variant: string;
  submittedAtIso: string;
}

export interface UseUniversalFormOptions {
  blueprint: FormBlueprint;
  variant?: string;
  initialValues?: Record<string, unknown>;
  onSubmit: (
    values: Record<string, unknown>,
    context: SubmissionContext
  ) => Promise<void> | void;
}

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const URL_REGEX = /^https?:\/\/[^\s/$.?#].[^\s]*$/i;

export function useUniversalForm({
  blueprint,
  variant,
  initialValues,
  onSubmit,
}: UseUniversalFormOptions) {
  const activeVariant = variant ?? blueprint.layoutConfig.defaultVariant;

  const defaultValues = useMemo(() => {
    const base: Record<string, unknown> = {};
    for (const field of blueprint.fields) {
      if (field.defaultValue !== undefined) {
        base[field.name] = field.defaultValue;
      } else if (field.type === 'checkbox_group' || field.type === 'multi_select') {
        base[field.name] = [];
      } else if (field.type === 'checkbox' || field.type === 'consent_checkbox') {
        base[field.name] = false;
      } else {
        base[field.name] = '';
      }
    }
    return { ...base, ...initialValues };
  }, [blueprint, initialValues]);

  const [values, setValues] = useState<Record<string, unknown>>(defaultValues);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [touched, setTouched] = useState<Record<string, boolean>>({});
  const [currentStepIndex, setCurrentStepIndex] = useState(0);
  const [status, setStatus] = useState<FormStatus>('idle');
  const [submissionError, setSubmissionError] = useState<string | null>(null);
  const [honeypot, setHoneypot] = useState('');

  const visibleFields = useMemo(() => {
    return blueprint.fields.filter((field) =>
      evaluateConditionGroup(field.visibilityCondition, values)
    );
  }, [blueprint.fields, values]);

  const validateSingleField = useCallback(
    (field: FormFieldSchema, rawValue: unknown, currentValues: Record<string, unknown>): string | null => {
      const isVisible = evaluateConditionGroup(field.visibilityCondition, currentValues);
      if (!isVisible) return null;

      const rules = field.validation ?? {};
      const isDynamicallyRequired = field.requiredCondition
        ? evaluateConditionGroup(field.requiredCondition, currentValues)
        : false;
      const isRequired = Boolean(rules.required || isDynamicallyRequired);

      const isEmpty =
        rawValue === undefined ||
        rawValue === null ||
        rawValue === '' ||
        rawValue === false ||
        (Array.isArray(rawValue) && rawValue.length === 0);

      if (isRequired && isEmpty) {
        return rules.requiredMessage ?? `${field.label} is required.`;
      }

      if (isEmpty) return null;

      if (typeof rawValue === 'string') {
        if (rules.minLength && rawValue.trim().length < rules.minLength) {
          return `Must be at least ${rules.minLength} characters.`;
        }
        if (rules.maxLength && rawValue.length > rules.maxLength) {
          return `Must be ${rules.maxLength} characters or fewer.`;
        }
        if (field.type === 'email' && !EMAIL_REGEX.test(rawValue.trim())) {
          return 'Enter a valid email address.';
        }
        if (field.type === 'url' && !URL_REGEX.test(rawValue.trim())) {
          return 'Enter a valid URL starting with http:// or https://.';
        }
        if (rules.pattern) {
          const regex = new RegExp(rules.pattern);
          if (!regex.test(rawValue)) {
            return rules.patternMessage ?? 'Invalid format.';
          }
        }
      }

      if (field.type === 'number' && typeof rawValue === 'number') {
        if (rules.min !== undefined && rawValue < rules.min) {
          return `Value must be at least ${rules.min}.`;
        }
        if (rules.max !== undefined && rawValue > rules.max) {
          return `Value must be ${rules.max} or less.`;
        }
      }

      if (field.type === 'file' && Array.isArray(rawValue)) {
        const files = rawValue as File[];
        if (rules.maxFiles && files.length > rules.maxFiles) {
          return `You can upload up to ${rules.maxFiles} file(s).`;
        }
        for (const file of files) {
          if (rules.maxFileSizeBytes && file.size > rules.maxFileSizeBytes) {
            const maxMb = Math.round(rules.maxFileSizeBytes / (1024 * 1024));
            return `"${file.name}" exceeds the ${maxMb} MB size limit.`;
          }
          if (rules.fileAccept && rules.fileAccept.length > 0 && !rules.fileAccept.includes(file.type)) {
            return `"${file.name}" has an unsupported file type.`;
          }
        }
      }

      return null;
    },
    []
  );

  const setFieldValue = useCallback(
    (name: string, value: unknown) => {
      setValues((prev) => {
        const next = { ...prev, [name]: value };
        const fieldSchema = blueprint.fields.find((f) => f.name === name);
        if (fieldSchema && touched[name]) {
          const err = validateSingleField(fieldSchema, value, next);
          setErrors((prevErrs) => {
            const copy = { ...prevErrs };
            if (err) copy[name] = err;
            else delete copy[name];
            return copy;
          });
        }
        return next;
      });
    },
    [blueprint.fields, touched, validateSingleField]
  );

  const markFieldTouched = useCallback(
    (name: string) => {
      setTouched((prev) => ({ ...prev, [name]: true }));
      const fieldSchema = blueprint.fields.find((f) => f.name === name);
      if (fieldSchema) {
        const err = validateSingleField(fieldSchema, values[name], values);
        setErrors((prev) => {
          const copy = { ...prev };
          if (err) copy[name] = err;
          else delete copy[name];
          return copy;
        });
      }
    },
    [blueprint.fields, validateSingleField, values]
  );

  const validateFieldsSubset = useCallback(
    (fieldNames?: string[]): boolean => {
      const targetFields = fieldNames
        ? blueprint.fields.filter((f) => fieldNames.includes(f.name))
        : blueprint.fields;

      const nextErrors: Record<string, string> = {};
      const nextTouched: Record<string, boolean> = {};

      for (const field of targetFields) {
        nextTouched[field.name] = true;
        const err = validateSingleField(field, values[field.name], values);
        if (err) {
          nextErrors[field.name] = err;
        }
      }

      setTouched((prev) => ({ ...prev, ...nextTouched }));
      setErrors((prev) => {
        const merged = { ...prev };
        for (const field of targetFields) {
          delete merged[field.name];
        }
        return { ...merged, ...nextErrors };
      });

      return Object.keys(nextErrors).length === 0;
    },
    [blueprint.fields, validateSingleField, values]
  );

  const goToNextStep = useCallback(() => {
    const steps = blueprint.steps ?? [];
    const currentStep = steps[currentStepIndex];
    if (!currentStep) return;

    if (validateFieldsSubset(currentStep.fieldNames)) {
      setCurrentStepIndex((idx) => Math.min(idx + 1, steps.length - 1));
    }
  }, [blueprint.steps, currentStepIndex, validateFieldsSubset]);

  const goToPrevStep = useCallback(() => {
    setCurrentStepIndex((idx) => Math.max(idx - 1, 0));
  }, []);

  const handleSubmit = useCallback(
    async (e?: React.FormEvent) => {
      if (e) e.preventDefault();

      // Silent bot trap
      if (honeypot.trim().length > 0) {
        setStatus('success');
        return;
      }

      const isValid = validateFieldsSubset();
      if (!isValid) return;

      setStatus('submitting');
      setSubmissionError(null);

      // Strip hidden/inactive conditional fields from emitted payload
      const cleanPayload: Record<string, unknown> = {};
      for (const field of visibleFields) {
        cleanPayload[field.name] = values[field.name];
      }

      try {
        await onSubmit(cleanPayload, {
          formId: blueprint.id,
          formVersion: blueprint.version,
          variant: activeVariant,
          submittedAtIso: new Date().toISOString(),
        });
        setStatus('success');
        if (blueprint.layoutConfig.resetOnSuccess) {
          setValues(defaultValues);
          setTouched({});
          setCurrentStepIndex(0);
        }
      } catch (err) {
        setStatus('error');
        setSubmissionError(
          err instanceof Error ? err.message : blueprint.states.errorFallbackMessage
        );
      }
    },
    [
      activeVariant,
      blueprint,
      defaultValues,
      honeypot,
      onSubmit,
      validateFieldsSubset,
      values,
      visibleFields,
    ]
  );

  const resetForm = useCallback(() => {
    setValues(defaultValues);
    setErrors({});
    setTouched({});
    setCurrentStepIndex(0);
    setStatus('idle');
    setSubmissionError(null);
  }, [defaultValues]);

  return {
    values,
    errors,
    touched,
    visibleFields,
    currentStepIndex,
    status,
    submissionError,
    honeypot,
    setHoneypot,
    setFieldValue,
    markFieldTouched,
    goToNextStep,
    goToPrevStep,
    handleSubmit,
    resetForm,
  };
}

D. Accessible Orchestrator Component (src/components/UniversalForm.tsx)
import React, { useId } from 'react';
import { FormBlueprint, LayoutVariant } from '../types/schema.types';
import { SubmissionContext, useUniversalForm } from '../core/use-universal-form';

export interface UniversalFormProps {
  blueprint: FormBlueprint;
  variant?: LayoutVariant;
  initialValues?: Record<string, unknown>;
  onSubmit: (values: Record<string, unknown>, context: SubmissionContext) => Promise<void> | void;
  className?: string;
}

export const UniversalForm: React.FC<UniversalFormProps> = ({
  blueprint,
  variant,
  initialValues,
  onSubmit,
  className = '',
}) => {
  const instanceId = useId();
  const activeVariant = variant ?? blueprint.layoutConfig.defaultVariant;

  const {
    values,
    errors,
    visibleFields,
    currentStepIndex,
    status,
    submissionError,
    honeypot,
    setHoneypot,
    setFieldValue,
    markFieldTouched,
    goToNextStep,
    goToPrevStep,
    handleSubmit,
    resetForm,
  } = useUniversalForm({
    blueprint,
    variant: activeVariant,
    initialValues,
    onSubmit,
  });

  if (status === 'success') {
    return (
      <div
        role="status"
        aria-live="polite"
        className={`dimw-form dimw-form--${activeVariant} dimw-form--success ${className}`}
      >
        <h3 className="dimw-form__success-title">{blueprint.states.successTitle}</h3>
        <p className="dimw-form__success-message">{blueprint.states.successMessage}</p>
        <button type="button" onClick={resetForm} className="dimw-form__btn dimw-form__btn--secondary">
          Submit Another Response
        </button>
      </div>
    );
  }

  const isMultiStep = activeVariant === 'multi_step' && Array.isArray(blueprint.steps) && blueprint.steps.length > 0;
  const steps = blueprint.steps ?? [];
  const activeStep = isMultiStep ? steps[currentStepIndex] : undefined;

  const renderedFields = isMultiStep && activeStep
    ? visibleFields.filter((f) => activeStep.fieldNames.includes(f.name))
    : visibleFields;

  return (
    <form
      noValidate
      onSubmit={handleSubmit}
      aria-labelledby={`${instanceId}-title`}
      data-dimw-form-id={blueprint.id}
      data-dimw-form-variant={activeVariant}
      className={`dimw-form dimw-form--${activeVariant} ${className}`}
    >
      {/* Hidden Honeypot Anti-Spam Field */}
      <div aria-hidden="true" style={{ position: 'absolute', left: '-9999px', width: '1px', height: '1px', overflow: 'hidden' }}>
        <label htmlFor={`${instanceId}-hp`}>Leave this field blank</label>
        <input
          id={`${instanceId}-hp`}
          type="text"
          tabIndex={-1}
          autoComplete="off"
          value={honeypot}
          onChange={(e) => setHoneypot(e.target.value)}
        />
      </div>

      {isMultiStep && activeStep && (
        <div className="dimw-form__stepper" role="navigation" aria-label="Form progress">
          <p className="dimw-form__step-counter">
            Step {currentStepIndex + 1} of {steps.length}: <strong>{activeStep.title}</strong>
          </p>
          <div
            role="progressbar"
            aria-valuenow={currentStepIndex + 1}
            aria-valuemin={1}
            aria-valuemax={steps.length}
            className="dimw-form__progress-track"
          >
            <div
              className="dimw-form__progress-fill"
              style={{ width: `${((currentStepIndex + 1) / steps.length) * 100}%` }}
            />
          </div>
        </div>
      )}

      {status === 'error' && submissionError && (
        <div role="alert" className="dimw-form__error-banner">
          <strong>{blueprint.states.errorTitle}: </strong>
          <span>{submissionError}</span>
        </div>
      )}

      <div className="dimw-form__grid">
        {renderedFields.map((field) => {
          const inputId = `${instanceId}-${field.id}`;
          const errorId = `${inputId}-error`;
          const helpId = `${inputId}-help`;
          const fieldError = errors[field.name];
          const colSpan = field.layoutHints?.colSpan ?? 12;

          const describedBy = [
            field.helpText ? helpId : null,
            fieldError ? errorId : null,
          ]
            .filter(Boolean)
            .join(' ') || undefined;

          return (
            <div
              key={field.id}
              className={`dimw-form__field dimw-form__col-${colSpan}`}
              data-field-type={field.type}
            >
              <label htmlFor={inputId} className="dimw-form__label">
                {field.label}
                {field.validation?.required && (
                  <span aria-hidden="true" className="dimw-form__required-mark"> *</span>
                )}
              </label>

              {field.type === 'textarea' ? (
                <textarea
                  id={inputId}
                  name={field.name}
                  rows={field.layoutHints?.rows ?? 3}
                  placeholder={field.placeholder}
                  value={String(values[field.name] ?? '')}
                  aria-invalid={Boolean(fieldError)}
                  aria-describedby={describedBy}
                  aria-required={Boolean(field.validation?.required)}
                  onChange={(e) => setFieldValue(field.name, e.target.value)}
                  onBlur={() => markFieldTouched(field.name)}
                  className="dimw-form__control"
                />
              ) : field.type === 'radio' && field.options ? (
                <div role="radiogroup" aria-labelledby={inputId} aria-describedby={describedBy} className="dimw-form__option-group">
                  {field.options.map((opt) => (
                    <label key={opt.value} className="dimw-form__option-item">
                      <input
                        type="radio"
                        name={field.name}
                        value={opt.value}
                        checked={values[field.name] === opt.value}
                        onChange={() => setFieldValue(field.name, opt.value)}
                        onBlur={() => markFieldTouched(field.name)}
                      />
                      <span>{opt.label}</span>
                    </label>
                  ))}
                </div>
              ) : field.type === 'checkbox_group' && field.options ? (
                <div role="group" aria-describedby={describedBy} className="dimw-form__option-group">
                  {field.options.map((opt) => {
                    const currentArr = Array.isArray(values[field.name]) ? (values[field.name] as string[]) : [];
                    const checked = currentArr.includes(opt.value);
                    return (
                      <label key={opt.value} className="dimw-form__option-item">
                        <input
                          type="checkbox"
                          value={opt.value}
                          checked={checked}
                          onChange={(e) => {
                            const next = e.target.checked
                              ? [...currentArr, opt.value]
                              : currentArr.filter((v) => v !== opt.value);
                            setFieldValue(field.name, next);
                          }}
                          onBlur={() => markFieldTouched(field.name)}
                        />
                        <span>{opt.label}</span>
                      </label>
                    );
                  })}
                </div>
              ) : field.type === 'file' ? (
                <input
                  id={inputId}
                  name={field.name}
                  type="file"
                  accept={field.validation?.fileAccept?.join(',')}
                  multiple={(field.validation?.maxFiles ?? 1) > 1}
                  aria-invalid={Boolean(fieldError)}
                  aria-describedby={describedBy}
                  onChange={(e) => setFieldValue(field.name, Array.from(e.target.files ?? []))}
                  onBlur={() => markFieldTouched(field.name)}
                  className="dimw-form__control"
                />
              ) : (
                <input
                  id={inputId}
                  name={field.name}
                  type={field.type}
                  placeholder={field.placeholder}
                  autoComplete={field.layoutHints?.autoComplete}
                  value={String(values[field.name] ?? '')}
                  aria-invalid={Boolean(fieldError)}
                  aria-describedby={describedBy}
                  aria-required={Boolean(field.validation?.required)}
                  onChange={(e) =>
                    setFieldValue(
                      field.name,
                      field.type === 'number' && e.target.value !== ''
                        ? Number(e.target.value)
                        : e.target.value
                    )
                  }
                  onBlur={() => markFieldTouched(field.name)}
                  className="dimw-form__control"
                />
              )}

              {field.helpText && (
                <p id={helpId} className="dimw-form__help-text">
                  {field.helpText}
                </p>
              )}

              {fieldError && (
                <p id={errorId} role="alert" className="dimw-form__error-text">
                  {fieldError}
                </p>
              )}
            </div>
          );
        })}
      </div>

      <div className="dimw-form__actions">
        {isMultiStep && currentStepIndex > 0 && (
          <button
            type="button"
            onClick={goToPrevStep}
            disabled={status === 'submitting'}
            className="dimw-form__btn dimw-form__btn--secondary"
          >
            Back
          </button>
        )}

        {isMultiStep && currentStepIndex < steps.length - 1 ? (
          <button
            type="button"
            onClick={goToNextStep}
            className="dimw-form__btn dimw-form__btn--primary"
          >
            Continue
          </button>
        ) : (
          <button
            type="submit"
            disabled={status === 'submitting'}
            className="dimw-form__btn dimw-form__btn--primary"
          >
            {status === 'submitting'
              ? blueprint.layoutConfig.submittingButtonText ?? 'Submitting...'
              : blueprint.layoutConfig.submitButtonText}
          </button>
        )}
      </div>
    </form>
  );
};

8. Validation, Security & Accessibility Strategy
Validation & Security Rules
 * Progressive Disclosure Validation: Errors never display prematurely on initial render. Validation executes on onBlur (once touched), updates live on onChange after a field has been touched, and validates all visible fields in the current step/form on Continue or Submit.
 * Hidden-Field Pruning: When a conditional field becomes hidden, its validation rules are bypassed and its value is stripped from the emitted payload so stale hidden inputs never block submission or pollute downstream records.
 * Zero Arbitrary Code Execution: Regex patterns in ValidationRuleSet are stored as strings and compiled safely without dynamic function constructors; labels and help text are rendered exclusively through React text nodes (preventing XSS).
 * Built-In Bot Mitigation: Every form includes an off-screen honeypot input (tabIndex={-1}, aria-hidden="true"). If populated by automated scrapers, the hook simulates a clean success state without invoking onSubmit.
WCAG 2.2 AA Accessibility Compliance
 * Programmatic Association: Every input receives a unique useId() linked to its <label htmlFor>, help microcopy (aria-describedby), and error message (aria-describedby + role="alert").
 * Invalid State Signaling: Failing inputs set aria-invalid="true" alongside visual border indicators so screen readers announce validation failures without relying solely on color.
 * Keyboard & Focus Management: Multi-step transitions move focus cleanly to the incoming step heading; conversational mode supports Enter to advance (excluding multiline <textarea>) and Escape or Back controls to return; radio/checkbox option cards remain native <input type="radio|checkbox"> elements styled via :focus-visible.
9. Multi-Tier Test Strategy
| Test Layer | Tooling | Verification Scope |
|---|---|---|
| 1. Schema Contract Suite | Vitest / Jest | Iterates across all 50 FormBlueprint objects to assert unique IDs, valid category keys, non-empty supportedVariants, valid colSpan sums, and no circular visibilityCondition field references. |
| 2. Headless Logic Unit Tests | Vitest | Tests evaluateConditionGroup (nested AND/OR, in, greater_than), useUniversalForm step gating, hidden field stripping, file size/MIME rejection, and honeypot suppression. |
| 3. Layout & Container Responsiveness | Playwright Component Tests | Renders forms inside 320px (mobile/sidebar), 640px (tablet/modal), and 1200px (full section) containers across all 8 layout variants to verify zero horizontal overflow and proper grid wrapping. |
| 4. Automated & Keyboard A11y | axe-core + Testing Library | Verifies zero WCAG AA violations, full keyboard-only completion (Tab, Space, Arrow keys, Enter), and screen-reader aria-describedby / role="alert" announcements. |
10. Recommended Implementation Roadmap
 * Phase 1 — Foundation & Core Engine (Weeks 1–2):
   * Finalize FormBlueprint TypeScript contracts and --dimw-form-* CSS custom property specification.
   * Build @dimw/forms-core (useUniversalForm, AST condition evaluator, validation engine) with 100% unit test coverage.
 * Phase 2 — Accessible Primitives & Core Layouts (Weeks 3–4):
   * Implement the 10 accessible field primitives (TextInputField, SelectField, RadioGroupField, CheckboxField, FileUploadField, RatingScaleField, etc.).
   * Build the primary 4 structural layouts (minimal, modern, professional, card_based) and verify container-query responsiveness.
 * Phase 3 — Interactive Layouts & Initial 25 Free Blueprints (Weeks 5–6):
   * Build multi_step, conversational, creative, and compact_bar layout renderers.
   * Author and schema-test the first 25 core blueprints across contact, inquiry, subscription, registration, feedback, support, and event.
 * Phase 4 — Pro Blueprints & Builder Inspector Bridge (Weeks 7–8):
   * Author the remaining 25 pro blueprints (conditional discovery briefs, multi-step bookings, B2B wholesale, healthcare/legal intake).
   * Expose blueprint metadata (previewConfig, supportedVariants, featureMetadata) to the website builder's template gallery and property inspector.
11. Assumptions & Unresolved Questions
Explicit Assumptions Made
 * Transport Decoupling: Form submission is handled via a host-provided async onSubmit handler; email notifications, webhook delivery, file storage buckets, and rate-limiting live outside the UI library.
 * Styling Mechanism: CSS Custom Properties (--dimw-form-*) + scoped BEM/utility classes are used so the package works identically whether a host template uses Tailwind CSS, CSS Modules, or vanilla stylesheets.
 * Client-Side Validation Only: Validation rules in the blueprint enforce UX and structural constraints in the browser; server-side re-validation is assumed at whatever ingestion endpoint receives the payload.
Unresolved Questions to Clarify Before Coding
 * Rich Input Dependencies: Should complex inputs like date and multi_select rely strictly on native browser controls (<input type="date">) for zero bundle overhead, or integrate a headless accessible primitive library (e.g., Radix UI / React Aria) for custom popover calendars and searchable multi-selects?
 * Localization (i18n) Architecture: Should validation messages and blueprint labels accept an external t(key) translation resolver prop from day one, or ship English-only defaults in v1?
 * Template Token Mapping Format: Does the website builder store template themes as JSON design tokens that compile to CSS variables at runtime, or as static CSS theme classes?
]

---

## Gemini response 2

[DIMW Universal Form Library — Architecture & Technical Blueprint
Executive Architectural Alignment: Verified Baseline vs. Proposed Target State
To ensure zero regressions across existing templates (DIMW Universal Business, LeadFlow Digital Agency), Stack Mode, and Easy Editing, this blueprint explicitly separates verified current capabilities from proposed architectural additions.
| Architectural Domain | Verified Current State (Baseline) | Proposed Target State (Universal Form System) |
|---|---|---|
| Template Packages | Versioned template packages and manifests own schemas and defaultProps. | Template manifests declare supportedCapabilities and CSS token mappings (themeAdapter) without owning form logic. |
| React Renderers | Application-owned React renderers interpret package schemas. | Application-owned UniversalFormRenderer renders any versioned FormBlueprint using host theme tokens. |
| Submission Pipeline | Public enquiry submission invokes submit_site_enquiry supporting { name, email, phone, message }. | Transport-agnostic FormSubmissionAdapter routes legacy-compatible forms to submit_site_enquiry via field mapping, and blocks forms requiring unverified generic/file endpoints until backend adapters exist. |
| Stack Mode Catalogue | Stack Mode uses a limited hardcoded section catalogue and supports Browse (+) insertion. | Browse (+) opens a unified library modal querying a declarative Form Registry filtered by active template & backend capabilities. |
| Easy Editing | Existing Easy Editing inspects section props to expose inline controls. | An EasyEditingFormAdapter translates FormBlueprint metadata and active section overrides into standard Easy Editing property descriptors. |
| Storage & Uploads | Arbitrary JSON payloads and file upload infrastructure are not verified. | V1 restricts live-insertable forms to scalar payloads compatible with verified submission adapters; file and arbitrary multi-entity schemas are gated by capability flags (requiresGenericPayload, requiresFileStorage). |
Deliverable A: Universal Form Contract Specification (FormBlueprint v1.0)
The Universal Form Contract is a pure, deterministic, JSON-serializable specification stored in a shared registry (@dimw/form-registry). Template packages reference a formId and formVersion inside section defaultProps rather than duplicating field trees.
A.1 Schema Property Reference
| Property Path | Type | Required | Purpose & Architectural Rule |
|---|---|---|---|
| schemaVersion | string (SemVer) | Yes | Version of the FormBlueprint contract itself (e.g., "1.0.0"). Enables automated migration if contract fields evolve. |
| formId | string (slug) | Yes | Immutable canonical identifier (e.g., "inquiry-project-quote"). Never changes across visual themes. |
| formVersion | string (SemVer) | Yes | Version of this specific form definition ("1.0.0"). Published sites pin this version so future library edits do not break live pages. |
| category | FormCategoryId | Yes | One of the 18 canonical categories (inquiry, contact, booking, etc.) used for Stack Mode filtering. |
| formType | string | Yes | Sub-classification within category (e.g., "project_quote", "callback_request"). |
| metadata | FormMetadata | Yes | Human-readable title, description, tags[], and estimatedSeconds for library cards. |
| tier | 'free' | 'premium' | Yes | Catalogue classification badge. Used for UI badging only; server/host entitlement service enforces actual access. |
| capabilities | FormCapabilities | Yes | Declares runtime dependencies (submissionMode, requiresFileUpload, requiresMultiStep, fieldTypesUsed[]). Used by the Compatibility Engine to hide or disable unsupported forms. |
| fields | FormFieldDef[] | Yes | Ordered array of declarative field definitions (id, name, type, label, placeholder, helpText, options, validation, visibilityCondition, requiredCondition, gridSpan). |
| steps | FormStepDef[] | No | Optional step groupings (id, title, description, fieldNames[]) activated when multi_step layout is selected. |
| layout | FormLayoutConfig | Yes | Declares defaultLayout, supportedLayouts[], submitLabel, and optional sidebar copy for split layouts. |
| themeContract | ThemeRequirement | Yes | Declares semantic CSS tokens required (surface, accent, border, radius, typography) and fallback behavior. |
| accessibility | A11yMetadata | Yes | ARIA region role, live-region announcement templates, keyboard navigation mode, and WCAG level target ("AA"). |
| preview | FormPreviewConfig | Yes | Deterministic sampleValues and aspectRatio so Stack Mode renders realistic, zero-network previews. |
| lifecycle | LifecycleMetadata | Yes | status ('active' | 'deprecated' | 'beta'), introducedInEngineVersion, and optional supersededByFormId. |
A.2 Complete Example (contact-callback v1.0.0)
This example demonstrates a form specifically engineered to work immediately with the verified submit_site_enquiry contract via declarative payload mapping while supporting multiple visual layouts.
{
  "schemaVersion": "1.0.0",
  "formId": "contact-callback",
  "formVersion": "1.0.0",
  "category": "contact",
  "formType": "callback_request",
  "metadata": {
    "title": "Instant Callback Request",
    "description": "Captures visitor contact details and preferred callback window for rapid sales follow-up.",
    "tags": ["callback", "phone", "lead-capture", "sales"],
    "estimatedSeconds": 30
  },
  "tier": "free",
  "capabilities": {
    "submissionMode": "legacy_enquiry_mapped",
    "legacyFieldMapping": {
      "name": "fullName",
      "email": "emailAddress",
      "phone": "phoneNumber",
      "messageTemplate": "Callback requested ({{preferredWindow}}): {{topicNotes}}"
    },
    "requiresFileUpload": false,
    "requiresMultiStep": false,
    "fieldTypesUsed": ["text", "email", "tel", "radio", "textarea"]
  },
  "fields": [
    {
      "id": "fld_name",
      "name": "fullName",
      "type": "text",
      "label": "Your Name",
      "placeholder": "Alex Rivera",
      "gridSpan": 6,
      "autoComplete": "name",
      "validation": { "required": true, "minLength": 2, "maxLength": 80 }
    },
    {
      "id": "fld_phone",
      "name": "phoneNumber",
      "type": "tel",
      "label": "Phone Number",
      "placeholder": "+1 (555) 019-2834",
      "gridSpan": 6,
      "autoComplete": "tel",
      "validation": {
        "required": true,
        "pattern": "^[+0-9\\s().-]{7,20}$",
        "patternMessage": "Enter a valid telephone number."
      }
    },
    {
      "id": "fld_email",
      "name": "emailAddress",
      "type": "email",
      "label": "Email Address",
      "placeholder": "alex@company.com",
      "gridSpan": 12,
      "autoComplete": "email",
      "validation": { "required": true }
    },
    {
      "id": "fld_window",
      "name": "preferredWindow",
      "type": "radio",
      "label": "Best Time to Call",
      "gridSpan": 12,
      "defaultValue": "morning",
      "options": [
        { "value": "morning", "label": "Morning (9 AM – 12 PM)" },
        { "value": "afternoon", "label": "Afternoon (12 PM – 5 PM)" },
        { "value": "evening", "label": "Evening (5 PM – 8 PM)" }
      ],
      "validation": { "required": true }
    },
    {
      "id": "fld_notes",
      "name": "topicNotes",
      "type": "textarea",
      "label": "What would you like to discuss?",
      "placeholder": "Briefly describe your inquiry...",
      "gridSpan": 12,
      "rows": 3,
      "visibilityCondition": {
        "combinator": "AND",
        "rules": [
          { "field": "preferredWindow", "operator": "is_not_empty" }
        ]
      },
      "validation": { "required": false, "maxLength": 500 }
    }
  ],
  "layout": {
    "defaultLayout": "modern",
    "supportedLayouts": ["minimal", "modern", "professional", "card_based", "compact_bar"],
    "submitLabel": "Request Callback",
    "submittingLabel": "Scheduling...",
    "successTitle": "Callback Scheduled",
    "successMessage": "We have received your request and will call you during your preferred window.",
    "sidebar": {
      "eyebrow": "Direct Line",
      "heading": "Prefer to talk it through?",
      "body": "Leave your number and our specialists will reach out at a time that suits your schedule."
    }
  },
  "themeContract": {
    "requiredTokens": ["surface", "ink", "accent", "border", "radius", "fontBody"],
    "supportsDarkSurface": true
  },
  "accessibility": {
    "wcagLevel": "AA",
    "landmarkRole": "form",
    "announceErrorsOnSubmit": true,
    "focusFirstInvalidField": true
  },
  "preview": {
    "aspectRatio": "landscape",
    "sampleValues": {
      "fullName": "Alex Rivera",
      "phoneNumber": "+1 (555) 019-2834",
      "emailAddress": "alex@company.com",
      "preferredWindow": "morning",
      "topicNotes": "Interested in pricing for a 10-page company website."
    }
  },
  "lifecycle": {
    "status": "active",
    "introducedInEngineVersion": "1.0.0"
  }
}

Deliverable B: Field Compatibility Matrix
Every field primitive is evaluated against five engineering dimensions before being permitted in live published sites. V1 Scope includes only primitives that serialize cleanly into flat JSON/text payloads without external binary storage or third-party calendar/widget infrastructure.
| Field Type | Renderer Requirements | Validation Requirements | Accessibility Requirements | Conditional Logic Compatibility | Backend Requirements | Release Phase |
|---|---|---|---|---|---|---|
| text | Single-line <input type="text"> with autoComplete token support. | required, minLength, maxLength, safe pattern regex. | Explicit <label htmlFor>, aria-invalid, aria-describedby. | Full (equals, not_equals, is_empty, is_not_empty). | Flat string; maps directly to legacy or generic payloads. | V1 |
| email | <input type="email" inputMode="email"> with trim normalization. | RFC-compliant syntax check + required + maxLength. | aria-invalid, descriptive format error in role="alert". | Full (equals, is_empty, is_not_empty). | Flat string; maps directly to submit_site_enquiry.email. | V1 |
| tel | <input type="tel" inputMode="tel">. | Character whitelist regex (+, digits, spaces, hyphens, parens) + length bounds. | autoComplete="tel", aria-describedby for format hints. | Full (is_empty, is_not_empty). | Flat string; maps directly to submit_site_enquiry.phone. | V1 |
| textarea | Auto-expanding or fixed-row <textarea> with optional character counter. | required, minLength, maxLength. | <label htmlFor>, live character count announced politely if capped. | Full (is_empty, is_not_empty). | Flat string; maps directly to submit_site_enquiry.message. | V1 |
| select | Native <select> in V1 for guaranteed mobile OS picker UX and zero bundle cost. | required, value must exist in options[].value allowlist. | Native keyboard navigation + <label htmlFor>. | Full (equals, not_equals, in, not_in). | String option key; serializes cleanly to text or JSON. | V1 |
| radio | Semantic <fieldset> + <legend> wrapping native <input type="radio"> items. | required, value must match options[].value. | Arrow-key group navigation, visible :focus-visible ring on custom cards. | Full (equals, not_equals, in, not_in). | String option key; serializes cleanly to text or JSON. | V1 |
| checkbox | Single boolean <input type="checkbox"> (including consent_checkbox). | required (must be true for legal/GDPR consent gates). | Label click toggles state; aria-required="true" when mandatory. | Full (equals: true/false). | Boolean (true/false); serializes cleanly. | V1 |
| number | <input type="number" inputMode="decimal"> rejecting non-numeric characters. | required, min, max, integer vs. decimal step check. | aria-valuemin/max hints via helpText, aria-invalid. | Full (equals, greater_than, less_than, is_empty). | Numeric scalar; serializes cleanly. | V1 |
| date | Native <input type="date"> in V1 (ISO YYYY-MM-DD output). | required, minDate, maxDate (static ISO or relative today offset). | Native OS date picker accessibility; explicit format hint for fallback browsers. | Full (equals, greater_than, less_than, is_empty). | ISO-8601 date string (YYYY-MM-DD). | V1 |
| multi_select | Accessible checkbox-group listbox or multi-tag selector with keyboard removal. | required, minSelections, maxSelections, option allowlist check. | role="group" or aria-multiselectable="true", clear selection announcements. | Array membership (in, not_in, is_empty). | Array of strings (string[]); requires generic_json or string-joined mapping. | V1.5 |
| rating | Radiogroup of 1–5 or 0–10 buttons with semantic endpoint labels. | required, integer within [scaleMin, scaleMax]. | Implemented as role="radiogroup" so screen readers announce "4 of 5". | Numeric (equals, greater_than, less_than). | Integer scalar; requires generic_json or string-joined mapping. | V1.5 |
| file | Drag-and-drop zone wrapping <input type="file"> with file list preview & remove button. | Client-side MIME type, extension, maxFileSizeBytes, and maxFiles checks. | Keyboard-activatable dropzone, file removal buttons with aria-label="Remove {file}". | Presence check (is_empty, is_not_empty). | Blocked in V1. Requires verified signed-upload / object-storage backend pipeline + virus scanning. | V2 (Gated) |
Deliverable C: Universal Layout Architecture
To prevent an N \times M explosion (50 forms \times 8 layouts \times K templates), the architecture separates Form Behavior, Structural Layout, and Template Visual Tokens into three independent layers.
┌────────────────────────────────────────────────────────────────────────────┐
│  1. FORM BLUEPRINT (Data)                                                  │
│     Defines WHAT fields exist, validation rules, and conditions.           │
│     Example: `inquiry-project-quote`                                       │
└─────────────────────────────────────┬──────────────────────────────────────┘
                                      │
                                      ▼
┌────────────────────────────────────────────────────────────────────────────┐
│  2. APPLICATION-OWNED UNIVERSAL RENDERER                                   │
│     ┌────────────────────────────────────────────────────────────────┐     │
│     │ Headless State Engine (`useUniversalForm`)                     │     │
│     │ Manages values, touched, errors, AST conditions, step index    │     │
│     └───────────────────────────────┬────────────────────────────────┘     │
│                                     │ Injects field props into:            │
│     ┌───────────────────────────────▼────────────────────────────────┐     │
│     │ Structural Layout Shell (Selected via `section.props.layout`)  │     │
│     │ • MinimalShell      • ModernSplitShell   • ProfessionalShell   │     │
│     │ • CardBasedShell    • MultiStepShell     • ConversationalShell │     │
│     │ • CreativeShell     • CompactBarShell                          │     │
│     └───────────────────────────────┬────────────────────────────────┘     │
│                                     │ Renders inputs via:                  │
│     ┌───────────────────────────────▼────────────────────────────────┐     │
│     │ Shared Accessible Field Primitives (`FieldRegistry`)           │     │
│     └────────────────────────────────────────────────────────────────┘     │
└─────────────────────────────────────┬──────────────────────────────────────┘
                                      │ Reads CSS Custom Properties
                                      ▼
┌────────────────────────────────────────────────────────────────────────────┐
│  3. TEMPLATE THEME ADAPTER (Template Package / Page Section Wrapper)       │
│     Maps template design tokens (`--font-display`, `--color-primary`,      │
│     `--radius-md`) to `--dimw-form-*` semantic variables.                  │
└────────────────────────────────────────────────────────────────────────────┘

C.1 How Code Duplication Is Eliminated
 * Single Application-Owned Renderer: Template packages (DIMW Universal Business, LeadFlow Digital Agency) contain zero form JSX or validation logic. A template package only exports a thin section wrapper (or registers a section slot) that renders <UniversalFormSection sectionProps="{props}"/> provided by the host application.
 * Layout Shells Are Blueprint-Agnostic: ModernSplitShell or MultiStepShell knows nothing about "Job Applications" or "Quotes." It simply accepts visibleFields[], layoutMetadata, and renderField(field) from the headless engine and arranges them structurally.
 * Automatic Layout Filtering: When a user selects a form in Stack Mode or Easy Editing, the layout picker computes:
   
   
   Any layout unsupported by the blueprint (e.g., compact_bar on a 12-field application) or unsupported by the active template is filtered out automatically before rendering UI controls.
 * Token-Driven Appearance: Templates control fonts, border radii, input heights, shadows, and color palettes strictly via CSS Custom Properties (--dimw-form-accent, --dimw-form-surface, --dimw-form-radius, --dimw-form-font-body) scoped to the section container [data-dimw-template]. Container queries (@container) handle responsive column collapsing regardless of where the template places the form.
Deliverable D: Submission Adapter Specification
Because the verified backend currently exposes submit_site_enquiry({ name, email, phone, message }) and does not yet support arbitrary JSON payloads or binary file storage, the renderer communicates through an application-owned FormSubmissionAdapter.
[UniversalFormRenderer]
        │
        ├── 1. Client-Side Validation & Honeypot Check
        ├── 2. Strip Hidden Conditional Fields
        │
        ▼
[FormSubmissionAdapter] (Application-Owned)
        │
        ├── Mode A: `legacy_enquiry_mapped` (Verified V1)
        │     Maps blueprint fields → { name, email, phone, message }
        │     Calls existing `submit_site_enquiry`
        │
        └── Mode B: `generic_structured_v2` (Future / Gated)
              Sends { siteId, formId, formVersion, submissionId, fields }
              Requires verified backend ingestion endpoint

D.1 Submission Contract & Lifecycle States
| Concern | Architectural Specification |
|---|---|
| Client-Side Validation | Executed by useUniversalForm on blur (after touch), on change (if errored), and across all visible fields on step advance / submit. Prevents malformed requests from hitting the network. |
| Server-Side Validation | The host adapter/RPC remains the authority for payload sanitization, length limits, and tenant/site ownership verification. Server field errors (Record<fieldName, string>) can be mapped back onto specific inputs via setServerErrors(). |
| Submission Status Machine | Strict finite states: 'idle' → 'validating' → 'submitting' → 'success' | 'error'. Submit buttons disable and expose aria-busy="true" during 'submitting' to prevent duplicate submissions. |
| Success & Failure States | 'success' renders an accessible role="status" confirmation view (or triggers a configured post-submit redirect/reset). 'error' preserves all user-entered field values, displays a role="alert" banner, and allows immediate retry. |
| Spam Protection | Multi-layered: (1) Hidden off-screen honeypot input (tabIndex=-1, aria-hidden="true"), (2) Minimum human interaction timing check (rejecting submissions completed in < 1200ms), and (3) Pluggable challenge token slot (captchaToken?) for future Turnstile/reCAPTCHA integration without changing form blueprints. |
| Rate Limiting | Client-side cooldown debounce (e.g., 5s post-submission) paired with server-side IP/site rate limiting enforced at the existing RPC/edge layer. |
| Data Ownership & Storage | Form submissions belong strictly to the published site's tenant/owner (siteId). The frontend form package persists zero submission PII in localStorage or cookies (optional ephemeral sessionStorage draft recovery is disabled by default for sensitive categories like healthcare and legal_compliance). |
| Legacy Compatibility (legacy_enquiry_mapped) | Any form whose fields can deterministically map to { name, email, phone, message } (via legacyFieldMapping template interpolation) works out-of-the-box on existing sites today. Forms requiring structured multi-record storage or file uploads declare "submissionMode": "generic_structured_v2" and are automatically flagged as incompatible until that backend adapter is enabled. |
Deliverable E: Template Compatibility Specification
E.1 Template Manifest Extension (TemplateFormCapabilities)
Every template package (DIMW Universal Business, LeadFlow Digital Agency, and future templates) declares a lightweight capability block in its manifest:
export interface TemplateFormCapabilities {
  manifestContractVersion: '1.0.0';
  supportsUniversalForms: boolean;
  supportedFormCategories: string[] | '*';
  supportedFormLayouts: LayoutVariant[];
  supportedSubmissionModes: Array<'legacy_enquiry_mapped' | 'generic_structured_v2'>;
  maxRecommendedFields?: number; // e.g., hero-only templates may cap at 5
  themeTokensProvided: string[]; // Semantic tokens mapped by template CSS
}

E.2 Compatibility Engine Evaluation Pipeline
When Stack Mode opens Browse (+) or validates a template switch, evaluateFormCompatibility(blueprint, templateManifest, hostCapabilities) executes six deterministic checks:
Input: (FormBlueprint, TemplateManifest, HostRuntimeCapabilities)
  │
  ├─► Check 1: Template Opt-In (`template.supportsUniversalForms === true`)
  ├─► Check 2: Renderer Support (`blueprint.schemaVersion` supported by App Renderer)
  ├─► Check 3: Submission Mode (`blueprint.capabilities.submissionMode` ∈ `host.supportedSubmissionModes`)
  ├─► Check 4: Storage Capabilities (`!blueprint.capabilities.requiresFileUpload || host.supportsFileUploads`)
  ├─► Check 5: Layout Intersection (`intersection(blueprint.supportedLayouts, template.supportedFormLayouts).length > 0`)
  └─► Check 6: Theme Token Coverage (`blueprint.themeContract.requiredTokens` ⊆ `template.themeTokensProvided`)
  │
  ▼
Output: { compatible: boolean, resolvedLayouts: LayoutVariant[], reasons: CompatibilityReason[] }

E.3 Onboarding Future Templates Without Rewriting Forms
To make any future DIMW template compatible with all 50+ forms:
 * Add the TemplateFormCapabilities block to the template's manifest.
 * Include the standard @dimw/form-theme-bridge.css stylesheet mapping the template's CSS variables to --dimw-form-*.
 * Register the application-owned UniversalFormSection renderer in the template's section map.
   No form blueprints, validation rules, or React form components need to be modified or duplicated.
Deliverable F: Free & Premium Entitlement Architecture
Pricing tiers must remain flexible without hardcoding paywalls inside individual form files or allowing users to unlock Pro forms by toggling client state.
┌───────────────────────────┐      ┌──────────────────────────────────┐
│ FormBlueprint Metadata    │      │ Host Entitlement Service         │
│ • tier: 'free' | 'premium'│      │ (Server-Verified Plan & Feature  │
│ • layoutTiers: {...}      │      │  Flags per Account / Site)       │
└─────────────┬─────────────┘      └────────────────┬─────────────────┘
              │                                     │
              └──────────────────┬──────────────────┘
                                 ▼
              ┌─────────────────────────────────────┐
              │ EntitlementResolver (App Layer)     │
              │ • UI Badge: "Free" vs "Pro"         │
              │ • Insert Gate: Allowed vs Upgrade   │
              │ • Publish Gate: Server-Side Verify  │
              └─────────────────────────────────────┘

F.1 Key Architectural Guarantees
 * Separation of Catalogue Metadata from Enforcement: FormBlueprint.tier ('free' | 'premium') and LayoutTierMap (e.g., conversational or multi_step marked 'premium') act purely as declarative tags. The host application's EntitlementService maps the user's active subscription plan to allowed tiers/features dynamically. If business strategy later moves multi_step from Premium to Free, only the server entitlement policy changes—zero blueprint files or renderers are rewritten.
 * Single Form Engine Across Tiers: Free and Premium forms execute on the exact same UniversalFormRenderer and useUniversalForm engine. Premium forms simply utilize richer blueprint configurations (e.g., multi-step flows, branching conditional rules, specialized layouts).
 * Tamper-Resistant Enforcement:
   * Editor Preview: Users on a Free plan can preview Premium forms in Stack Mode (driving upgrade conversion), but the Insert Section action triggers the host upgrade flow instead of mutating the document tree.
   * Save & Publish Gate: Before persisting or publishing a site document (saveSiteDocument / publishSite), the host backend validates every UniversalFormSection node's formId and layout against the authenticated user's verified entitlement claims. Modifying React state or local JSON in DevTools fails server-side save/publish validation.
Deliverable G: Stack Mode Browse UX & Document State Preservation
This flow integrates directly into the existing Stack Mode Direct Workspace without introducing a separate editor or altering existing section structures.
G.1 End-to-End User Flow
 * Trigger: Inside Stack Mode, the user clicks Browse (+) between existing sections or at the bottom of the page stack.
 * Unified Library Drawer/Modal: The existing Stack Mode section browser opens with a top-level tab/filter for Forms alongside standard content sections.
 * Compatibility-Aware Browsing:
   * Left rail displays the 18 Form Categories with live counts of compatible forms.
   * Incompatible forms (e.g., V2 file-upload forms while file storage is disabled) are either hidden by default or shown under an "Unavailable in current template" toggle with clear explanations.
   * Premium forms display a Pro badge.
 * Live Theme-Matched Preview: Selecting a form card renders a live interactive preview inside the modal using blueprint.preview.sampleValues wrapped in the active website template's CSS tokens. Users can switch between supportedLayouts (e.g., Minimal, Modern, Card-Based) in real time before inserting.
 * Insertion into Document State: Clicking Insert Form dispatches a standard Stack Mode INSERT_SECTION command containing a lightweight, serializable section node:
   {
  "id": "sec_form_9f8a2b",
  "type": "universal-form",
  "version": "1.0.0",
  "props": {
    "formId": "contact-callback",
    "formVersion": "1.0.0",
    "layout": "modern",
    "overrides": {
      "submitLabel": "Book Free Call"
    }
  }
}

 * Preservation of Content, Assets & Undo History:
   * Because insertion uses Stack Mode's existing immutable document command (INSERT_SECTION at target index), all existing sections, uploaded media assets, global styles, and page metadata remain untouched.
   * The entire insertion pushes a single atomic snapshot onto Stack Mode's existing Undo/Redo stack (Cmd/Ctrl + Z cleanly removes the inserted form).
 * Editing, Saving & Publishing:
   * Once inserted, clicking the form section opens Easy Editing controls (detailed in Deliverable H).
   * Saving stores the compact JSON section node in the site draft; publishing renders the pinned formId + formVersion via the application-owned UniversalFormRenderer on the live site.
Deliverable H: Easy Editing Protection & Adapter Strategy
To guarantee that Easy Editing continues working seamlessly without breaking existing sections or published pages:
 * Zero Changes to Existing Section Schemas: Existing form sections (contact-form, enquiry-section, etc.) in DIMW Universal Business and LeadFlow Digital Agency keep their exact package schemas, defaultProps, and renderers. Existing published pages render identically with zero migration required.
 * Standardized EasyEditingFormAdapter: When the user selects a universal-form section in Easy Editing, an adapter dynamically generates standard Easy Editing control descriptors from the resolved FormBlueprint + section.props.overrides:
   * Layout Switcher Control: Populated from CompatibilityEngine.resolvedLayouts (filtered to layouts valid for both the form and template).
   * Form Copy Controls: Exposes submitLabel, successTitle, successMessage, and sidebar heading/body (when modern split layout is active).
   * Field Customization Controls: Allows toggling optional fields on/off (hiddenOverrides[]), editing field labels/placeholders, and reordering fields—writing strictly into section.props.overrides without mutating the shared FormBlueprint.
 * Shared Single Source of Truth: Both Stack Mode and Easy Editing read and mutate the exact same section.props structure (formId, formVersion, layout, overrides). Changes made in Easy Editing immediately reflect on the Stack Mode canvas and participate in the same undo/redo history.
Deliverable I: Testing Strategy & Measurable Acceptance Criteria
| Test Area | Target Templates / Scope | Verification Method | Measurable Acceptance Criteria |
|---|---|---|---|
| 1. Template Rendering & Theme Isolation | DIMW Universal Business, LeadFlow Digital Agency | Playwright visual + DOM inspection across light/dark template sections | 100% of V1 forms inherit host --font-family, primary accent color, and border radius with zero hardcoded color leaks or CSS collisions. |
| 2. Structural Layout Switching | All V1 layouts (minimal, modern, professional, card_based, compact_bar, multi_step) | Automated component matrix test switching props.layout on identical form state | Switching layouts preserves entered field values and error states; zero layout shifts or broken grids. |
| 3. Conditional Field Logic | Forms with visibilityCondition & requiredCondition | Unit + integration tests (AND/OR rules, array in, is_not_empty) | Hidden fields are omitted from DOM, bypassed during validation, and stripped (0 hidden keys) from submitted payloads. |
| 4. Validation & Error Recovery | All V1 field types (text, email, tel, textarea, select, radio, checkbox, number, date) | Automated user-event simulation (blur, invalid submit, server error injection) | 0 premature errors before blur; 100% invalid submissions blocked; server error retains 100% of typed user input. |
| 5. Submission Pipeline | legacy_enquiry_mapped forms (contact-standard, contact-callback, etc.) | End-to-end mock + staging RPC test against submit_site_enquiry | Payload transforms accurately into { name, email, phone, message }; honeypot fill suppresses network call 100% of the time. |
| 6. Compatibility Rejection | Forms requiring file upload or generic_structured_v2 | Compatibility Engine unit + Stack Mode UI tests | Incompatible forms cannot be inserted into V1 templates; UI displays clear, non-crashing incompatibility reason. |
| 7. Save, Reopen & Undo/Redo | Stack Mode + Easy Editing | Full lifecycle persistence test (Insert → Edit label → Undo → Redo → Save → Reload) | 100% state fidelity after reload; Cmd+Z reverts insertion/edits cleanly without corrupting sibling sections. |
| 8. Publish & Public Rendering | Published public site bundle | Build & public route render test (unauthenticated visitor) | Published form loads without editor bundle dependencies, pins formVersion, and submits publicly. |
| 9. Responsive Container Behavior | Viewports: 360px (mobile), 768px (tablet), 1280px (desktop), plus 340px narrow column | Playwright container-query layout assertions | 0 horizontal overflow (scrollWidth <= clientWidth) across all viewports and narrow sidebar containers. |
| 10. Accessibility (WCAG 2.2 AA) | All V1 layouts & field primitives | axe-core audit + keyboard-only navigation script | 0 critical/serious axe-core violations; 100% form completion possible via keyboard alone (Tab, Space, Arrows, Enter). |
| 11. Free / Premium Entitlement | Free user vs. Pro user accounts | UI gating + tampered-payload API rejection test | Free user sees Pro badge and upgrade prompt; direct API save with tampered tier: "premium" form is rejected with 403. |
Deliverable J: Phased Implementation Roadmap
Phase 1: Repository Inspection & Contract Hardening (Week 1)
 * Inspect existing DIMW Universal Business and LeadFlow Digital Agency manifests, Stack Mode section registration, Easy Editing prop schema format, and submit_site_enquiry signature.
 * Finalize TypeScript types for FormBlueprint v1.0 and TemplateFormCapabilities.
Phase 2: Headless Core & Compatibility Engine (Week 2)
 * Build @dimw/form-core: AST condition evaluator, V1 field validator, useUniversalForm state hook, and evaluateFormCompatibility.
 * Build legacy_enquiry_mapped submission adapter bridging V1 forms to submit_site_enquiry.
Phase 3: Application-Owned Renderer & Token Bridge (Weeks 3–4)
 * Implement accessible V1 field primitives (text, email, tel, textarea, select, radio, checkbox, number, date).
 * Implement core structural layouts (minimal, modern, professional, card_based, compact_bar, multi_step) using container queries and --dimw-form-* CSS custom properties.
Phase 4: V1 Form Catalogue Authoring (Week 5)
 * Author and schema-validate the initial 25 V1-compatible forms (all mapped cleanly to legacy_enquiry_mapped so every single form works end-to-end on day one without requiring backend schema migrations).
 * Tag the remaining 25 advanced forms (file uploads, complex multi-entity orders) with requiresGenericPayload / requiresFileStorage so the Compatibility Engine cleanly holds them for V2.
Phase 5: Stack Mode Browse, Easy Editing Adapter & QA (Weeks 6–7)
 * Wire the Form Library tab into Stack Mode Browse (+) with live template-themed previews and entitlement checks.
 * Implement EasyEditingFormAdapter and run the full 11-point Test Matrix across both existing templates.
Deliverable K: Risks, Unresolved Decisions & Recommended Defaults
Key Architectural Risks & Mitigations
 * Risk: Proliferation of forms that cannot actually submit.
   * Mitigation: Enforce strict compatibility gating so only forms with a verified submissionMode (legacy_enquiry_mapped in V1) are insertable into live sites.
 * Risk: Template CSS bleeding into or breaking form layouts.
   * Mitigation: Scope all form structural rules inside a container-query wrapper (.dimw-form-root) using CSS custom properties with explicit fallback values and isolated reset rules on form controls.
 * Risk: Breaking existing published sites when updating form definitions.
   * Mitigation: Pin formVersion in saved site documents and maintain immutable versioned snapshots in @dimw/form-registry.
Items Requiring Repository Inspection Before Implementation
 * Exact TypeScript interface of existing template manifests and section defaultProps in DIMW Universal Business and LeadFlow Digital Agency.
 * Exact command/action shape used by Stack Mode for section insertion and undo/redo history snapshots.
 * Exact property descriptor schema consumed by Easy Editing to render inspector controls.
 * Exact request/response contract, character limits, and rate-limiting behavior of submit_site_enquiry.
Unresolved Product Decisions & Recommended Defaults
| Decision Point | Recommended Default | Rationale |
|---|---|---|
| V1 Scope of 50 Forms | Ship all 50 blueprints in the registry metadata, but mark the ~25 forms requiring file uploads or multi-record relational storage as V2 / Coming Soon via capability flags. | Prevents user frustration from inserting forms that fail on submit while keeping the registry architecture ready for V2 backend expansion. |
| Date & Select Controls | Use native semantic HTML <input type="date"> and <select> in V1. | Guarantees WCAG AA keyboard/screen-reader support and mobile OS native pickers with zero third-party bundle weight. |
| Layout Tiering | Make minimal, modern, professional, and card_based Free; classify multi_step and conversational as Premium layout upgrades. | Allows Free users to build complete, functional websites while creating a clear, non-blocking upgrade path for high-converting interactive flows. |
| Draft Persistence | Do not persist form inputs to localStorage by default. | Avoids PII leakage on shared devices and keeps V1 compliant with privacy-sensitive categories. |
Ready for architectural review. Once you confirm or adjust any of the defaults above, we can proceed to repository inspection and Phase 1 implementation.
]

---

## Gemini response 3

[PASTE HERE]

---

## Additional responses / generated code

[PASTE HERE]

---

**Note for DIMW review:** This file is a raw research collection only. Gemini's suggestions and code are unverified. Do not implement or deploy anything from this file until it has been reviewed against the current DIMW architecture and explicitly approved.
