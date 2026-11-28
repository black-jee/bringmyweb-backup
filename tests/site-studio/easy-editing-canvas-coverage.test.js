import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const packageRoot = new URL("../../src/site-studio/packages/", import.meta.url);
const readTemplate = (name) => readFile(new URL(name + "/Template.jsx", packageRoot), "utf8");

test("form inputs and placeholders are directly selectable in Easy Editing", async () => {
  const [serene, solstice, residences, maison] = await Promise.all([
    readTemplate("serene-studio"),
    readTemplate("solstice-roastery"),
    readTemplate("bhavishya-residences"),
    readTemplate("maison-velour")
  ]);

  for (const [source, paths] of [
    [serene, ["namePlaceholder", "phonePlaceholder", "emailPlaceholder", "messagePlaceholder"]],
    [solstice, ["namePlaceholder", "phonePlaceholder", "datePlaceholder", "notesPlaceholder"]],
  ]) {
    for (const path of paths) assert.ok(source.includes('data-av-path="props.' + path + '"'), path);
  }

  for (const path of ["nameLabel", "phoneLabel", "emailLabel", "configurationLabel", "messageLabel"]) {
    assert.ok(residences.includes('data-av-path="props.' + path + '"'), "Bhavishya form field " + path);
  }
  assert.ok(residences.includes('data-av-path="props.configurationOptions"'));

  for (const path of ["namePlaceholder", "phonePlaceholder", "emailPlaceholder", "notesPlaceholder"]) {
    assert.ok(maison.includes('data-av-path="props.' + path + '"'), "Maison placeholder " + path);
    assert.ok(maison.includes("placeholder={props." + path + "}"), "Maison bound placeholder " + path);
  }
});

test("customer-content images expose their exact image asset field to canvas selection", async () => {
  const [residences, lumen, vibe, serene, solstice, maison] = await Promise.all([
    readTemplate("bhavishya-residences"),
    readTemplate("lumen-folio"),
    readTemplate("vibe-card"),
    readTemplate("serene-studio"),
    readTemplate("solstice-roastery"),
    readTemplate("maison-velour")
  ]);

  assert.ok(residences.includes('data-av-path="props.logoAssetId"'));
  assert.ok(residences.includes('data-av-path={"props.items.@" + x.id + ".altText"}'));
  assert.ok(residences.includes('data-av-path={"props.navItems.@"+x.id+".caption"}'));
  assert.ok((residences.match(/data-av-path=\{"props\.items\.@" \+ x\.id \+ "\.assetId"\}/g) || []).length >= 2);
  assert.ok(lumen.includes('data-av-path={"props.items.@" + item.id + ".assetId"}'));
  assert.ok(vibe.includes('data-av-path="props.avatarAssetId"'));
  assert.ok(vibe.includes('data-av-path="props.imageAssetId"'));

  assert.ok(serene.includes('data-av-path="props.logoAssetId"'));
  assert.ok(solstice.includes('data-av-path="props.assetId"'));
  assert.ok(maison.includes('data-av-path={"props.items.@" + item.id + ".assetId"}'));
  assert.ok(maison.includes('data-av-path={"props.navItems.@" + item.id + ".href"}'));
  assert.ok(maison.includes('data-av-path={"props.items.@" + item.id + ".imageAlt"}'));
  assert.ok(maison.includes('data-av-path={"props.items.@" + item.id + ".imagePosition"}'));
  assert.ok(maison.includes('data-av-path={"props.items.@" + item.id + ".ctaHref"}'));
  assert.ok(maison.includes('data-av-path={"props.items.@" + item.id + ".occasion"}'));
  assert.ok(lumen.includes('data-av-path={"props.items.@" + item.id + ".imageAlt"}'));
  assert.ok(lumen.includes('data-av-path={"props.items.@" + item.id + ".imagePosition"}'));
  assert.ok(vibe.includes('data-av-path={"props.items.@" + item.id + ".label"}'));
  assert.ok(vibe.includes('data-av-path={"props.items.@" + item.id + ".description"}'));
  assert.ok(vibe.includes('data-av-path={"props.items.@" + item.id + ".url"}'));
});

test("Maison enquiry placeholder copy is stored in the site document and schema", async () => {
  const [schemaText, dataText] = await Promise.all([
    readFile(new URL("maison-velour/schema.json", packageRoot), "utf8"),
    readFile(new URL("maison-velour/default-data.json", packageRoot), "utf8")
  ]);
  const schema = JSON.parse(schemaText);
  const data = JSON.parse(dataText);
  const formSchema = schema.sections.find((section) => section.type === "enquiry_form");
  const formData = data.sections.find((section) => section.type === "enquiry_form").props;
  for (const path of ["namePlaceholder", "phonePlaceholder", "emailPlaceholder", "notesPlaceholder"]) {
    assert.ok(formSchema.propsSchema.properties[path], "schema field " + path);
    assert.equal(typeof formData[path], "string", "starter field " + path);
  }
});

const collectionContracts = {
  "serene-studio": {
    "header.navItems": ["title", "url"],
    "about.highlights": ["value", "label"],
    "services.items": ["title", "description", "label", "assetId", "altText", "priceOrMeta"],
    "gallery.images": ["caption", "assetId", "altText"],
    "testimonials.items": ["quote", "authorName", "authorRole"],
    "contact_info.businessHours": ["days", "hours"],
    "footer.socialLinks": ["title", "url"]
  },
  "solstice-roastery": {
    "header.navItems": ["title", "url"],
    "about.paragraphs": ["body"],
    "about.stats": ["value", "label"],
    "menu.items": ["title", "price", "description", "tag", "assetId", "imageAlt"],
    "gallery.items": ["caption", "assetId", "imageAlt", "imagePosition"],
    "testimonials.items": ["quote", "author", "role"],
    "enquiry_form.typeOptions": ["title", "value"],
    "footer.socialLinks": ["title", "url", "tag"]
  },
  "bhavishya-residences": {
    "header.navItems": ["title", "caption"],
    "highlights.items": ["value", "label"],
    "residences.items": ["title", "description", "label", "assetId", "altText"],
    "gallery.items": ["caption", "assetId", "altText"],
    "faq.items": ["question", "answer"],
    "enquiry_form.configurationOptions": ["title"]
  },
  "maison-velour": {
    "header.navItems": ["title", "href"],
    "about.stats": ["value", "label"],
    "creations.items": ["title", "description", "price", "assetId", "imageAlt", "imagePosition", "ctaLabel", "ctaHref"],
    "gallery.items": ["caption", "assetId", "imageAlt", "imagePosition"],
    "testimonials.items": ["quote", "author", "occasion"],
    "enquiry_form.typeOptions": ["title"]
  },
  "lumen-folio": {
    "projects.items": ["category", "title", "description", "url", "assetId", "imageAlt", "imagePosition", "artworkVariant"],
    "services.items": ["title", "pointOne", "pointTwo", "pointThree"],
    "stats.items": ["value", "label"]
  },
  "vibe-card": {
    "links.items": ["title", "description", "url", "label"],
    "gallery.items": ["title", "description", "url"]
  }
};

test("all six templates expose focused typed fields for every object collection", async () => {
  for (const [template, collections] of Object.entries(collectionContracts)) {
    const source = await readFile(new URL(template + "/schema.json", packageRoot), "utf8");
    const schema = JSON.parse(source);
    for (const [collectionPath, expectedFields] of Object.entries(collections)) {
      const [sectionType, prop] = collectionPath.split(".");
      const section = schema.sections.find((item) => item.type === sectionType);
      const arraySchema = section?.propsSchema?.properties?.[prop];
      assert.equal(arraySchema?.type, "array", template + " " + collectionPath);
      assert.equal(arraySchema.items?.properties?.id?.type, "string", template + " stable item ID");
      assert.deepEqual(
        Object.keys(arraySchema.items.properties).filter((key) => key !== "id").sort(),
        [...expectedFields].sort(),
        template + " " + collectionPath + " fields"
      );
      assert.equal(section.editor.find((field) => field.path === "props." + prop)?.control, "collection");
    }
  }
});
