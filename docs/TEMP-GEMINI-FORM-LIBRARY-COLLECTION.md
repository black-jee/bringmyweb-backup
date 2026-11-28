# DIMW — Temporary Gemini Form Library Collection

**Purpose:** Temporary workspace for collecting Gemini research, form specifications, examples, and generated code for the future Universal Form Library.

**Status:** Research only. Nothing in this file is approved architecture or production-ready code. DIMW must review all proposals against the actual repository before implementation.

---

## 1. Gemini master prompt

Copy everything in the prompt below into Gemini.

---

Act as a Senior UI/UX Designer, Form-System Architect, and React Component Engineer.

We are developing **DIMW — Dude, It's My Web**, a website builder. We want to create a large **Universal Form Library** that can be reused across different website templates.

### A. Form catalogue
Propose a comprehensive catalogue of useful website forms, including:
- Inquiry and contact
- Feedback and reviews
- Registration and membership
- Booking and appointments
- Applications and admissions
- Business and quote requests
- Surveys and research
- Customer support and complaints
- Newsletter and subscriptions
- Orders and event registration
- Education and course forms

Suggest other useful categories. Recommend an initial collection of 50 form types, grouped by category.

### B. Real design variations
For each form type, propose genuinely different layouts, such as minimal, modern, professional, creative, multi-step, card-based, and conversational. Do not count colour changes alone as different layouts.

### C. Form functionality
Specify suitable field types, required/optional fields, validation, conditional fields, multi-step navigation, progress indicators, submission states, success/error states, responsive behaviour, keyboard support, and accessibility.

### D. Universal architecture
Forms must be reusable components, not tied to one website template. Each form definition should include:
- Unique ID, name, category, and description
- Structured field schema
- Layout and design-variation configuration
- Validation rules
- Feature metadata
- Proposed Free/Premium tier
- Compatibility requirements
- Preview configuration

Explain how one shared library can serve multiple templates while allowing each template to apply its own typography, colours, spacing, and visual design language. Identify which capabilities need a common contract and which require template-specific adapters.

### E. Code-generation requirements
Propose a consistent React package structure. Use safe structured configuration rather than arbitrary HTML or executable code supplied through user content. Separate form presentation from submission and data-handling logic. Do not assume access to any database, authentication, payment, or storage system. Do not invent DIMW APIs or existing package contracts.

### F. Deliverables
1. Complete form-category catalogue.
2. Recommended initial collection of 50 form types.
3. Design variations for each form type.
4. Reusable field-schema specification.
5. Universal component architecture.
6. Suggested React package structure.
7. Three complete example form packages using different layouts.
8. Validation, accessibility, and privacy considerations.
9. Compatibility strategy for different website templates.
10. Test strategy and phased implementation roadmap.

### Important restrictions
- Do not build a separate website builder.
- Do not assume you have inspected the DIMW repository.
- Clearly distinguish recommendations from executable code.
- State assumptions, limitations, and unresolved questions.
- Prioritize reusable, maintainable, high-quality components over generating huge amounts of superficial variations.

### Work in stages
First return only the catalogue, proposed universal schema/architecture, and three example forms. Do not generate all 50 implementations yet. Wait for review before expanding the collection.

---

## 2. Gemini response — catalogue and architecture

Paste Gemini's first response here.

[PASTE HERE]

---

## 3. Gemini response — three example forms

Paste the three complete example form specifications/packages here.

[PASTE HERE]

---

## 4. Additional Gemini research and answers

Paste follow-up research, alternative approaches, diagrams, schemas, and answers here.

[PASTE HERE]

---

## 5. Generated code

For every generated file, include its exact suggested path and complete contents.

### File 1
**Suggested path:** `[PASTE PATH]`

```jsx
[PASTE COMPLETE CODE]
```

### File 2
**Suggested path:** `[PASTE PATH]`

```jsx
[PASTE COMPLETE CODE]
```

Add more file sections as needed. Do not omit imports, exports, types, or related configuration.

---

## 6. Questions, assumptions, and concerns

Record anything Gemini could not answer, assumptions it made, and decisions requiring DIMW review.

[PASTE HERE]

---

## 7. DIMW review checklist

- [ ] Catalogue reviewed
- [ ] Architecture compared with current repository
- [ ] Shared form contract confirmed
- [ ] Template compatibility requirements confirmed
- [ ] Example forms reviewed
- [ ] Security, privacy, and data handling reviewed
- [ ] Accessibility and tests reviewed
- [ ] Free/Premium boundaries reviewed
- [ ] Implementation scope explicitly approved

**Important:** This is a temporary collection file only. Adding content here does not authorize code changes, deployments, database changes, or production changes.
