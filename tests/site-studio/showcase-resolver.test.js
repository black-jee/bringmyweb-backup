import test from "node:test";
import assert from "node:assert/strict";
import { resolveTemplateShowcase } from "../../src/site-studio/packages/showcase-resolver.js";

const manifest = {
  showcase: {
    contractVersion: 1,
    slides: [
      { sectionType: "hero", label: "Home" },
      { sectionType: "gallery", label: "Gallery" },
      { sectionType: "contact", label: "Contact" }
    ],
    actions: [
      { type: "whatsapp", sectionType: "contact", numberPath: "props.whatsappNumber", labelPath: "props.whatsappLabel", messagePath: "props.whatsappMessage" }
    ]
  }
};

test("showcase slides resolve only actual enabled sections from the saved document", () => {
  const result = resolveTemplateShowcase({
    manifest,
    document: { sections: [
      { id: "hero_1", type: "hero", enabled: true, props: { headline: "Real home" } },
      { id: "gallery_1", type: "gallery", enabled: false, props: { title: "Hidden gallery" } },
      { id: "contact_1", type: "contact", enabled: true, props: { headline: "Contact us" } }
    ] }
  });
  assert.deepEqual(result.slides.map(({ id, label }) => ({ id, label })), [
    { id: "hero_1", label: "Home" },
    { id: "contact_1", label: "Contact" }
  ]);
});

test("showcase does not invent slides for missing sections or unknown document content", () => {
  const result = resolveTemplateShowcase({
    manifest,
    document: { sections: [{ id: "custom_1", type: "custom", enabled: true, props: {} }] }
  });
  assert.deepEqual(result, { slides: [], actions: [] });
});

test("WhatsApp appears only with a configured valid number and preserves the configured message", () => {
  const result = resolveTemplateShowcase({
    manifest,
    document: { sections: [{
      id: "contact_1", type: "contact", enabled: true,
      props: { whatsappNumber: "+91 98765 43210", whatsappLabel: "Chat with us", whatsappMessage: "Hello, I would like to know more." }
    }] }
  });
  assert.equal(result.actions.length, 1);
  assert.equal(result.actions[0].number, "919876543210");
  assert.equal(result.actions[0].label, "Chat with us");
  assert.equal(result.actions[0].message, "Hello, I would like to know more.");
  assert.equal(result.actions[0].href, "https://wa.me/919876543210?text=Hello%2C%20I%20would%20like%20to%20know%20more.");
});

test("WhatsApp is omitted when the number is missing, malformed, or its section is disabled", () => {
  for (const props of [{ whatsappNumber: "" }, { whatsappNumber: "123" }, { whatsappNumber: "12345678901234567890" }, { whatsappNumber: "abc12345678" }]) {
    const result = resolveTemplateShowcase({ manifest, document: { sections: [{ id: "contact_1", type: "contact", enabled: true, props }] } });
    assert.deepEqual(result.actions, []);
  }
  const disabled = resolveTemplateShowcase({ manifest, document: { sections: [{ id: "contact_1", type: "contact", enabled: false, props: { whatsappNumber: "919876543210" } }] } });
  assert.deepEqual(disabled.actions, []);
});

test("unknown or absent showcase contracts safely resolve to no slides or actions", () => {
  assert.deepEqual(resolveTemplateShowcase({ manifest: {}, document: { sections: [] } }), { slides: [], actions: [] });
});
