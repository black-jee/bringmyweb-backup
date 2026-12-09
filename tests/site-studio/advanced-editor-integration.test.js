import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { readSchemaPath } from "../../src/site-studio/advanced-editor/schema-path.js";

const workspace = readFileSync(new URL("../../src/site-studio/SiteStudioWorkspace.jsx", import.meta.url), "utf8");
const advanced = readFileSync(new URL("../../src/site-studio/advanced-editor/AdvancedVisualEditor.jsx", import.meta.url), "utf8");
const simple = readFileSync(new URL("../../src/site-studio/editor/SchemaDrivenTemplateEditor.jsx", import.meta.url), "utf8");
const simpleInspector = readFileSync(new URL("../../src/site-studio/editor/SimpleEditorInspector.jsx", import.meta.url), "utf8");
const professional = readFileSync(new URL("../../src/site-studio/professional-editor/ProfessionalEditorWorkspace.jsx", import.meta.url), "utf8");
const professionalCss = readFileSync(new URL("../../src/site-studio/professional-editor/professional-editor.css", import.meta.url), "utf8");
const professionalFields = readFileSync(new URL("../../src/site-studio/professional-editor/ProfessionalFieldControl.jsx", import.meta.url), "utf8");

test("Site Studio exposes Easy Editing only and preserves paused editor implementations", () => {
  assert.match(workspace, /screen === "editor-mode" && activeDraft/);
  const chooserStart = workspace.indexOf('if (screen === "editor-mode" && activeDraft)');
  const chooserEnd = workspace.indexOf('if (screen === "advanced-editor" && activeDraft)', chooserStart);
  const chooser = workspace.slice(chooserStart, chooserEnd);
  assert.match(chooser, /setScreen\("easy-editor"\)/);
  assert.doesNotMatch(chooser, /setScreen\("editor"\)|setScreen\("advanced-editor"\)|setScreen\("professional-editor"\)/);
  assert.match(chooser, /temporarily paused/);
  assert.match(workspace, /\["editor", "advanced-editor", "professional-editor"\]\.includes\(screen\)/);
  assert.ok(workspace.includes("<EasyEditingTemplateEditor"));
  assert.ok(workspace.includes("manifest={templatePackage.manifest}"));
  assert.ok(workspace.includes("Renderer={templatePackage.Renderer}"));
  assert.match(workspace, /lazy\(\(\) => import\("\.\/advanced-editor\/AdvancedVisualEditor\.jsx"\)\)/);
  assert.match(workspace, /lazy\(\(\) => import\("\.\/professional-editor\/ProfessionalEditorWorkspace\.jsx"\)\)/);
  assert.match(workspace, /<ProfessionalEditorWorkspace/);
  assert.match(workspace, /"professional-editor"/);
  assert.match(workspace, /initialDocument=\{activeDraft\.document\}/);
  assert.match(workspace, /onSave=\{saveDocument\}/);
});


test("browser Back protects unsaved changes in Easy Editing and retained paused routes", () => {
  assert.ok(workspace.includes('const editingScreens = ["editor", "easy-editor", "advanced-editor", "professional-editor", "editor-mode"]'));
  assert.match(workspace, /editingScreens\.includes\(screenRef\.current\) && editorDirtyRef\.current && \(next !== screenRef\.current \|\| currentUrl\.searchParams\.get\("project"\) !== activeImageLeaseRef\.current\?\.projectId\)/);
  assert.match(workspace, /window\.history\.pushState\(\{ siteStudioScreen: screenRef\.current \}/);
});


test("Professional Editing layer rows disclose each section visibility state", () => {
  assert.match(professional, /section\.enabled === false \? "Hidden" : "Visible"/);
  assert.match(professional, /professional-layer-copy/);
});

test("Professional Editing provides bounded section ordering controls through the shared document operation", () => {
  assert.match(professional, /type: "move-section"/);
  assert.match(professional, /professional-section-order-actions/);
  assert.match(professional, /Move section up/);
  assert.match(professional, /Move section down/);
});

test("Professional Editing measures selected element bounds without adding persistence transforms", () => {
  assert.match(professional, /getRelativeCanvasBounds/);
  assert.match(professional, /new ResizeObserver\(measure\)/);
  assert.match(professional, /professional-element-bounds/);
  assert.match(professional, /Read-only canvas measurements/);
});

test("Professional Editing exposes a discard action without replacing the shared draft lifecycle", () => {
  assert.match(professional, /discardProfessionalEdits/);
  assert.match(professional, /professional-discard-button/);
  assert.match(professional, /setFieldResetVersion/);
  assert.match(professional, /restore the last saved draft/);
});

test("Professional Editing is a separate schema-backed workspace using the shared template renderer", () => {
  assert.match(professional, /data-professional-editor/);
  assert.match(professional, /<Renderer document=\{document\} preview assetUrls=\{initialAssetUrls\}\/>/);
  assert.match(professional, /applyProfessionalOperation/);
  assert.match(professional, /createProfessionalEditState/);
  assert.match(professional, /createProfessionalSaveSnapshot/);
  assert.match(professional, /commitProfessionalSave/);
  assert.match(professional, /undoProfessionalEdit/);
  assert.match(professional, /redoProfessionalEdit/);
  assert.match(professional, /onSave\(snapshot\.document\)/);
  assert.match(professional, /onPublish\(\{ draftId, revision: editState\.revision/);
  assert.match(professional, /Page structure/);
  assert.match(professional, /Inspector/);
  assert.match(professional, /VIEWPORTS/);
  assert.match(professionalFields, /prepareDraftDocument|onCommit\(nextValue\)/);
  assert.match(professionalCss, /@media\(max-width:620px\)/);
  assert.match(professionalCss, /professional-left-panel\{left:0\}/);
  assert.match(professionalCss, /professional-right-panel\{right:0\}/);
  assert.doesNotMatch(professional, /AdvancedVisualEditor|SchemaDrivenTemplateEditor/);
});

test("Advanced Editing is one package-agnostic canvas for all six design templates", () => {
  const registry = readFileSync(new URL("../../src/site-studio/packages/registry.js", import.meta.url), "utf8");
  assert.equal((registry.match(/Editor: UniversalSimpleTemplateEditor/g) || []).length, 6);
  assert.match(workspace, /<AdvancedVisualEditor[\s\S]*?manifest=\{templatePackage\.manifest\}[\s\S]*?Renderer=\{templatePackage\.Renderer\}/);
  assert.doesNotMatch(advanced, /tpl_(serene|solstice|bhavishya|maison|lumen|vibe)|SereneStudioEditor|SolsticeRoasteryEditor|VibeCardEditor/);
});

test("Advanced Editor renders the registered package renderer and uses shared save callbacks", () => {
  assert.match(advanced, /<Renderer document={renderDocument} preview advancedEditor assetUrls=\{assetUrls\}/);
  assert.match(advanced, /onSave\(document\)/);
  assert.match(advanced, /onPublish\(saved\)/);
  assert.match(advanced, /data-advanced-editor/);
});

test("Simple Editor source remains separate and is not imported by the Advanced Editor", () => {
  assert.match(workspace, /getSiteStudioTemplate\(activeDraft\.packageId\).*?\.Editor/s);
  assert.doesNotMatch(advanced, /SchemaDrivenTemplateEditor|SereneStudioEditor|SolsticeRoasteryEditor/);
  assert.match(simple, /<SimpleEditorInspector/);
  assert.match(simpleInspector, /Customize your website/);
});


test("Advanced Editor supports renderer element-path selection without replacing the Simple Editor", () => {
  assert.match(advanced, /closest\("\[data-av-path\]"\)/);
  assert.match(advanced, /selectedElementPath/);
  assert.match(advanced, /sectionRoot\.querySelector\(/);
  assert.match(advanced, /selectedElement \|\| sectionRoot/);
  assert.match(advanced, /onDoubleClick=\{beginInlineEdit\}/);
  assert.match(advanced, /onBlurCapture=\{finishInlineEdit\}/);
  assert.match(advanced, /contenteditable", "true"/);
  assert.match(advanced, /field.path === selectedElementPath/);
  const serene = readFileSync(new URL("../../src/site-studio/renderer/SereneStudioRenderer.jsx", import.meta.url), "utf8");
  const solstice = readFileSync(new URL("../../src/site-studio/renderer/SolsticeRoasteryRenderer.jsx", import.meta.url), "utf8");
  assert.match(serene, /data-av-path="props.headline"/);
  assert.match(serene, /data-av-path="props.submitButtonLabel"/);
  assert.match(solstice, /data-av-path="props.headline"/);
  assert.match(solstice, /data-av-path="props.assetId"/);
});


test("Advanced Editor exposes repeated collection fields through manifest item schemas", () => {
  assert.match(advanced, /collectionItemFields\(selectedDefinition, selectedElementPath, elementLayers\.map\(\(item\) => item\.path\)\)/);
  assert.ok(advanced.includes("collectionItemFields(definition, path)"));
  assert.match(advanced, /itemFields\.some\(\(field\) => field\.path === path\)/);
  const serene = readFileSync(new URL("../../src/site-studio/renderer/SereneStudioRenderer.jsx", import.meta.url), "utf8");
  const solstice = readFileSync(new URL("../../src/site-studio/renderer/SolsticeRoasteryRenderer.jsx", import.meta.url), "utf8");
  assert.ok(serene.includes('data-av-path={"props.items.@" + item.id + ".title"}'));
  assert.match(serene, /props\.images\.@" \+ item\.id \+ "\.assetId/);
  assert.match(solstice, /props\.items\.@" \+ item\.id \+ "\.assetId/);
  assert.match(solstice, /props\.paragraphs\.@" \+ p\.id \+ "\.body/);
});


test("Advanced Editor provides bounded undo and redo history controls", () => {
  assert.match(advanced, /const \[past, setPast\] = useState\(\[\]\)/);
  assert.match(advanced, /const \[future, setFuture\] = useState\(\[\]\)/);
  assert.match(advanced, /const undo = \(\) =>/);
  assert.match(advanced, /const redo = \(\) =>/);
  assert.match(advanced, /setPast\(\(items\) => \[\.\.\.items\.slice\(-49\), document\]\)/);
  assert.match(advanced, /onClick=\{undo\} disabled=\{!past\.length \|\| saving\}/);
  assert.match(advanced, /onClick=\{redo\} disabled=\{!future\.length \|\| saving\}/);
  assert.match(advanced, /commitDocument\(\(current\) => updateSectionProperty/);
});


test("Advanced Editor normalizes layer labels and compares equal-gap snap distances in viewport pixels", () => {
  assert.match(advanced, /\.trim\(\)\.replace\(\/\\s\+\/g," "\)/);
  assert.match(advanced, /const distance=Math\.abs\(desiredDelta\);/);
  assert.doesNotMatch(advanced, /const distance=Math\.abs\(desiredDelta\)\*scale;/);
});

test("Advanced Editor invokes save without forwarding click events", () => {
  assert.equal((advanced.match(/onClick=\{\(\) => save\(\)\}/g) || []).length, 2);
  assert.doesNotMatch(advanced, /onClick=\{save\}/);
});

test("Advanced Editor coalesces inspector typing into one undo transaction", () => {
  assert.match(advanced, /const historyTransactionRef = useRef\(null\)/);
  assert.match(advanced, /const beginHistoryTransaction = \(\) => \{/);
  assert.match(advanced, /const endHistoryTransaction = \(\) => \{\s*const transaction = historyTransactionRef\.current;/);
  assert.match(advanced, /if \(!transaction \|\| !transaction\.committed\)/);
  assert.match(advanced, /className="av-inspector-fields" onFocusCapture=\{beginHistoryTransaction\}/);
  assert.match(advanced, /onBlurCapture=\{endHistoryTransaction\}/);
  assert.match(advanced, /beginHistoryTransaction\(\);\s*target\.setAttribute\("data-av-original-text"/);
  assert.match(advanced, /endHistoryTransaction\(\);\s*\};\s*\n\s*const handleInlineKeyDown/);
});


test("group rename relies on the inspector focus transaction without clearing its ref manually", () => {
  const rename = advanced.slice(advanced.indexOf('aria-label={"Rename group "'), advanced.indexOf('aria-label={"Delete group "'));
  assert.doesNotMatch(rename, /onFocus=\{beginHistoryTransaction\}/);
  assert.doesNotMatch(rename, /historyTransactionRef\.current=null/);
  assert.match(rename, /commitDocument\(\(current\)=>renameElementGroup/);
});

test("Advanced Editor removes a no-op undo entry when an inspector edit is reverted", () => {
  assert.match(advanced, /initialDocument: document/);
  assert.match(advanced, /transaction\?\.committed && JSON\.stringify\(transaction\.initialDocument\) === JSON\.stringify\(finalDocument\)/);
  assert.match(advanced, /JSON\.stringify\(items\[items\.length - 1\]\) === JSON\.stringify\(transaction\.initialDocument\) \? items\.slice\(0, -1\) : items/);
});


test("Advanced Editor applies section visibility, lock state and viewport layout controls", () => {
  assert.match(advanced, /sections: document\.sections\.filter/);
  assert.match(advanced, /updateSectionEditorState/);
  assert.match(advanced, /locked === true/);
  assert.match(advanced, /aria-label=\{selectedEditorState\?\.visible === false \? "Show section" : "Hide section"\}/);
  assert.match(advanced, /aria-label=\{selectedEditorState\?\.locked \? "Unlock section" : "Lock section"\}/);
  assert.match(advanced, /updateResponsiveSectionStyle/);
  assert.match(advanced, /responsive\?\.\[viewport\]/);
  assert.match(advanced, /gridTemplateColumns/);
});


test("Advanced Editor exposes draggable layer rows with lock-aware reordering", () => {
  assert.match(advanced, /av-layers-panel/);
  assert.match(advanced, /Drag to reorder sections/);
  assert.match(advanced, /draggable=\{state\?\.locked !== true\}/);
  assert.match(advanced, /reorderSection\(current, sourceId, section\.id\)/);
  assert.match(advanced, /onDrop=\{/);
});


test("Advanced Editor keeps the transform frame available after cancelling a resize", () => {
  assert.match(advanced, /const cancelTransform = \(event\) => \{/);
  const cancelStart = advanced.indexOf("const cancelTransform = (event) => {");
  const cancelEnd = advanced.indexOf("\n  const beginElementMove", cancelStart);
  assert.ok(cancelStart >= 0 && cancelEnd > cancelStart);
  assert.doesNotMatch(advanced.slice(cancelStart, cancelEnd), /setTransformBox\(null\)/);
  assert.match(advanced.slice(cancelStart, cancelEnd), /Object\.assign\(entry\.element\.style, entry\.originalStyle\)/);
});


test("Advanced Editor freezes document interactions during save and cancels active canvas transforms first", () => {
  assert.match(advanced, /const commitDocument = \(updater\) => \{\s*if \(saving\) return;/);
  assert.match(advanced, /const beginTransform = \(event, kind\) => \{\s*if \(saving \|\|/);
  assert.match(advanced, /const beginElementMove = \(event\) => \{\s*if \(saving \|\|/);
  assert.match(advanced, /const beginInlineEdit = \(event\) => \{\s*if \(saving\) return;/);
  assert.match(advanced, /const undo = \(\) => \{\s*if \(saving \|\| !past.length\) return;/);
  assert.match(advanced, /const redo = \(\) => \{\s*if \(saving \|\| !future.length\) return;/);
  assert.match(advanced, /const save = async \(\{ keepLocked = false \} = \{\}\) => \{\s*cancelElementMove\(\);\s*cancelTransform\(\);/);
  assert.match(advanced, /const upload = async \(path, event\) => \{\s*if \(saving\) return;/);
  assert.match(advanced, /className="av-primary" onClick=\{\(\) => save\(\)\} disabled=\{saving \|\| uploading \|\| issues.length > 0\}/);
  assert.match(advanced, /className="av-publish" onClick=\{publish\} disabled=\{saving \|\| uploading \|\| issues.length > 0\}/);
});

test("Advanced Editor remains locked from the save snapshot until publish finishes", () => {
  const saveStart = advanced.indexOf("const save = async ({ keepLocked = false } = {}) => {");
  const publishStart = advanced.indexOf("const publish = async () => {", saveStart);
  const publishEnd = advanced.indexOf("\n\n  return <div className=\"av-editor\"", publishStart);
  assert.ok(saveStart >= 0 && publishStart > saveStart && publishEnd > publishStart);
  const saveHandler = advanced.slice(saveStart, publishStart);
  const publishHandler = advanced.slice(publishStart, publishEnd);
  assert.match(saveHandler, /finally \{ if \(!keepLocked\) setSaving\(false\); \}/);
  assert.match(publishHandler, /setSaving\(true\);/);
  assert.match(publishHandler, /await save\(\{ keepLocked: true \}\)/);
  assert.match(publishHandler, /if \(saved\) await onPublish\(saved\);/);
  assert.match(publishHandler, /finally \{ setSaving\(false\); \}/);
});

test("Advanced Editor explains stale draft conflicts without retrying or overwriting", () => {
  assert.match(advanced, /import \{ isDraftRevisionConflict \} from "\.\.\/drafts\/draft-service\.js";/);
  assert.match(advanced, /isDraftRevisionConflict\(reason\)/);
  assert.match(advanced, /This draft was saved in another session/);
  assert.match(advanced, /do not retry over the newer version/);
  assert.match(advanced, /Leave the editor and reopen this website to load the latest saved draft/);
});

test("Advanced Editor exposes opt-in canvas element movement and transform controls", () => {
  assert.match(advanced, /beginElementMove/);
  assert.match(advanced, /onPointerMove=\{\(event\)=>\{moveSelectedElement\(event\);moveTransform\(event\);\}\}/);
  assert.match(advanced, /onPointerUp=\{\(event\)=>\{finishElementMove\(event\);finishTransform\(event\);\}\}/);
  assert.match(advanced, /Move on canvas/);
  assert.match(advanced, /updateElementLayout/);
  assert.match(advanced, /resolveElementLayout/);
  assert.match(advanced, /Rotation/);
  assert.match(advanced, /Width/);
  assert.match(advanced, /Height<input type="number" min="24" max="2000"/);
});


test("Advanced Editor preserves pixel-precise movement when no alignment guide is active", () => {
  assert.match(advanced, /:Math\.round\(rawDx\);/);
  assert.match(advanced, /:Math\.round\(rawDy\);/);
  assert.doesNotMatch(advanced, /Math\.round\(rawDx\/8\)\*8/);
  assert.doesNotMatch(advanced, /Math\.round\(rawDy\/8\)\*8/);
  const styles = readFileSync(new URL("../../src/site-studio/advanced-editor/advanced-visual-editor.css", import.meta.url), "utf8");
  assert.match(styles, /is-element-move-mode \[data-av-path\]\{touch-action:none/);
});


test("Advanced Editor exposes section-relative alignment controls for selected elements", () => {
  assert.match(advanced, /alignSelectedElement/);
  assert.match(advanced, /Align active element in section/);
  for (const label of ["Left", "Center", "Right", "Top", "Middle", "Bottom"]) assert.ok(advanced.includes(">" + label + "</button>"));
  assert.match(advanced, /sectionRect\.left/);
  assert.match(advanced, /sectionRect\.right/);
  assert.match(advanced, /sectionRect\.top/);
  assert.match(advanced, /sectionRect\.bottom/);
});


test("Advanced Editor initializes both resize dimensions and section-scopes duplicate element paths", () => {
  assert.match(advanced, /baseHeight=element\.offsetHeight\|\|rect\.height\/scale/);
  assert.match(advanced, /baseY:Number\(selectedElementLayout\.y\)\|\|0/);
  assert.match(advanced, /const sectionRoot = canvasRef\.current\?\.querySelector\("#" \+ CSS\.escape\(sectionDomId\(selectedSection\.type\)\)\)/);
  assert.match(advanced, /const sectionRoot = root\.querySelector\("#" \+ CSS\.escape\(sectionDomId\(selectedSection\.type\)\)\)/);
});

test("Advanced Editor exposes interactive resize and rotation handles with bounded dimensions", () => {
  assert.match(advanced, /av-transform-overlay/);
  assert.match(advanced, /av-resize-handle/);
  assert.match(advanced, /\["n","e","s","w","nw","ne","sw","se"\]/);
  assert.match(advanced, /hasHorizontal=drag\.kind\.includes\("e"\)\|\|drag\.kind\.includes\("w"\),hasVertical=drag\.kind\.includes\("n"\)\|\|drag\.kind\.includes\("s"\)/);
  assert.match(advanced, /av-rotate-handle/);
  assert.match(advanced, /beginTransform/);
  assert.match(advanced, /finishTransform/);
  assert.match(advanced, /previewHeight/);
  assert.match(advanced, /updateElementLayout\(current,drag\.sectionId,drag\.path,patch,drag\.viewport\)/);
  const model = readFileSync(new URL("../../src/site-studio/advanced-editor/document-model.js", import.meta.url), "utf8");
  assert.match(model, /"height"/);
});

test("Advanced Editor displays alignment guides and a selectable multi-element layer list", () => {
  assert.match(advanced, /av-alignment-guide/);
  assert.match(advanced, /setAlignmentGuides/);
  assert.match(advanced, /av-element-layers/);
  assert.match(advanced, /selectedElementPaths/);
  assert.match(advanced, /Move selected elements/);
  assert.match(advanced, /drag\.entries\.reduce/);
});

test("Advanced Editor has a recoverable fallback when its render tree fails", () => {
  assert.match(workspace, /AdvancedEditorErrorBoundary/);
  assert.match(workspace, /Advanced Editing could not open/);
  assert.match(workspace, /templatePackage\?\.manifest/);
});

 
test("Both registered renderers expose paths for schema-backed visible content", () => {
  const serene = readFileSync(new URL("../../src/site-studio/renderer/SereneStudioRenderer.jsx", import.meta.url), "utf8");
  const solstice = readFileSync(new URL("../../src/site-studio/renderer/SolsticeRoasteryRenderer.jsx", import.meta.url), "utf8");
  for (const path of ["props.phone", "props.email", "props.highlights.", "props.items.", "props.addressLine"]) assert.ok(serene.includes(path), "Serene renderer missing " + path);
  for (const path of ["props.eyebrow", "props.stamp", "props.intro", "props.address", "props.hours", "props.phone", "props.email", "props.brandName", "props.tagline", "props.copyrightText"]) assert.ok(solstice.includes(path), "Solstice renderer missing " + path);
});


test("repeated renderer targets use stable item IDs rather than array indexes", () => {
  const serene = readFileSync(new URL("../../src/site-studio/renderer/SereneStudioRenderer.jsx", import.meta.url), "utf8");
  const solstice = readFileSync(new URL("../../src/site-studio/renderer/SolsticeRoasteryRenderer.jsx", import.meta.url), "utf8");
  assert.match(serene, /props\.items\.@" \+ item\.id/);
  assert.match(serene, /props\.images\.@" \+ item\.id/);
  assert.match(solstice, /props\.items\.@" \+ item\.id/);
  assert.match(solstice, /props\.paragraphs\.@" \+ p\.id/);
  assert.match(solstice, /props\.socialLinks\.@" \+ link\.id/);
  assert.doesNotMatch(serene, /props\.items\." \+ \(props\.items \|\| \[\]\)\.indexOf/);
  assert.doesNotMatch(solstice, /props\.items\." \+ index/);
});


test("element movement snaps to section and peer edges and centers with bounded guides", () => {
  assert.match(advanced, /referenceRects/);
  assert.match(advanced, /sectionX=\[drag\.sectionRect\.left/);
  assert.match(advanced, /sectionY=\[drag\.sectionRect\.top/);
  assert.match(advanced, /peerX=drag\.referenceRects\.flatMap/);
  assert.match(advanced, /peerY=drag\.referenceRects\.flatMap/);
  assert.match(advanced, /distance<=8\*scale/);
  assert.match(advanced, /if\(snapX\)guides\.push/);
  assert.match(advanced, /if\(snapY\)guides\.push/);
});


test("Advanced Editor clears stale element selection and rolls back cancelled pointer sessions", () => {
  assert.match(advanced, /setSelectedElementPath\(\(current\) => resolveRenderedCollectionPath\(current, rows\.map\(\(row\) => row\.path\)\)\)/);
  assert.match(advanced, /setSelectedElementPaths\(\[\]\);setSelectedElementPath\(null\)/);
  assert.match(advanced, /const cancelTransform = \(event\) =>/);
  assert.match(advanced, /Object\.assign\(entry\.element\.style, entry\.originalStyle\)/);
  assert.match(advanced, /const cancelElementMove = \(event\) =>/);
  assert.match(advanced, /entry\.target\.style\.translate=entry\.originalTranslate/);
  assert.match(advanced, /onPointerCancel=\{\(event\)=>\{cancelElementMove\(event\);cancelTransform\(event\);\}\}/);
  assert.match(advanced, /onLostPointerCapture=\{\(event\)=>\{cancelElementMove\(event\);cancelTransform\(event\);\}\}/);
});


test("Advanced Editor keeps visible resize handles compact with centered touch hit areas", () => {
  const styles = readFileSync(new URL("../../src/site-studio/advanced-editor/advanced-visual-editor.css", import.meta.url), "utf8");
  assert.match(styles, /\.av-resize-handle\{width:13px!important;height:13px!important/);
  assert.match(styles, /\.av-resize-handle::before\{content:"";position:absolute;left:50%;top:50%;width:28px;height:28px;transform:translate\(-50%,-50%\)/);
  assert.match(styles, /\.av-transform-overlay \.is-n\{left:50%;top:-7px/);
  assert.match(styles, /\.av-transform-overlay \.is-e\{right:-7px/);
  assert.match(styles, /\.av-transform-overlay \.is-s\{left:50%;bottom:-7px/);
  assert.match(styles, /\.av-transform-overlay \.is-w\{left:-7px/);
  assert.match(styles, /\.av-transform-overlay \.is-nw\{left:-7px;top:-7px/);
  assert.match(styles, /\.av-transform-overlay \.is-ne\{right:-7px;top:-7px/);
  assert.match(styles, /\.av-transform-overlay \.is-sw\{left:-7px;bottom:-7px/);
  assert.match(styles, /\.av-transform-overlay \.is-se\{right:-7px;bottom:-7px/);
});


test("Advanced Editor resizes rotated elements in their local coordinate system", () => {
  assert.match(advanced, /const baseWidth=element\.offsetWidth\|\|rect\.width\/scale, baseHeight=element\.offsetHeight\|\|rect\.height\/scale/);
  assert.match(advanced, /aspectRatio:baseWidth\/Math\.max\(1,baseHeight\)/);
  assert.match(advanced, /screenDeltaX=\(event\.clientX-drag\.startX\)\/scale,screenDeltaY=\(event\.clientY-drag\.startY\)\/scale,rotationRadians=drag\.baseRotation\*Math\.PI\/180,deltaX=screenDeltaX\*Math\.cos\(rotationRadians\)\+screenDeltaY\*Math\.sin\(rotationRadians\),deltaY=-screenDeltaX\*Math\.sin\(rotationRadians\)\+screenDeltaY\*Math\.cos\(rotationRadians\)/);
  assert.match(advanced, /transform:"rotate\("\+transformBox\.rotation\+"deg\)",transformOrigin:"center center"/);
  assert.match(advanced, /const centerX = \(rect\.left \+ rect\.right\) \/ 2, centerY = \(rect\.top \+ rect\.bottom\) \/ 2/);
});


test("Advanced Editor visibly marks every selected element while retaining an active-element outline", () => {
  assert.match(advanced, /root\.querySelectorAll\("\[data-av-selected\], \[data-av-multi-selected\]"\)/);
  assert.match(advanced, /selectedElementPaths\.forEach\(\(path\) => \{/);
  assert.match(advanced, /node\.setAttribute\("data-av-multi-selected", "true"\)/);
  const styles = readFileSync(new URL("../../src/site-studio/advanced-editor/advanced-visual-editor.css", import.meta.url), "utf8");
  assert.match(styles, /\[data-av-multi-selected="true"\]\{outline:2px dashed/);
  assert.match(styles, /\[data-av-selected="true"\]\[data-av-multi-selected="true"\]\{outline:2px solid/);
});


test("Advanced Editor collapses a multi-selection when a layer name is picked directly", () => {
  assert.match(advanced, /onClick=\{\(\)=>\{setSelectedElementPaths\(\[\]\);setSelectedElementPath\(item\.path\);\}\} title=\{item\.path\}/);
});


test("Advanced Editor explains proportional multi-selection resizing", () => {
  assert.match(advanced, /selectedElementPaths\.length>1&&<p className="av-multiselect-hint" role="status">Group selected\. Resize any handle to scale the selection proportionally; each element keeps its rotation\.<\/p>/);
  const styles = readFileSync(new URL("../../src/site-studio/advanced-editor/advanced-visual-editor.css", import.meta.url), "utf8");
  assert.match(styles, /\.av-multiselect-hint\{margin:8px 0/);
});


test("Advanced Editor remeasures selection bounds when selected elements reflow", () => {
  assert.match(advanced, /new ResizeObserver\(measure\)/);
  assert.match(advanced, /resizeObserver\?\.observe\(root\)/);
  assert.match(advanced, /resizeObserver\?\.observe\(sectionRoot\)/);
  assert.match(advanced, /observedPaths\.forEach\(\(path\) => \{/);
  assert.match(advanced, /resizeObserver\?\.observe\(node\)/);
  assert.match(advanced, /resizeObserver\?\.disconnect\(\)/);
});


test("Advanced Editor displays a visual-only bounding box around multi-selection", () => {
  assert.match(advanced, /selectedElementPaths\.map\(\(path\) => sectionRoot\.querySelector/);
  assert.match(advanced, /const bounds = rects\.reduce\(\(box, rect\) =>/);
  assert.match(advanced, /isGroup:true/);
  assert.match(advanced, /transformBox\.isGroup\?" is-group":""/);
  assert.match(advanced, /av-resize-handle/);
  assert.match(advanced, /!transformBox\.isGroup&&<button type="button" className="av-rotate-handle"/);
  const styles = readFileSync(new URL("../../src/site-studio/advanced-editor/advanced-visual-editor.css", import.meta.url), "utf8");
  assert.match(styles, /\.av-transform-overlay\.is-group\{border:2px dashed/);
});


test("Advanced Editor bases multi-selection movement snapping on the combined group bounds", () => {
  assert.match(advanced, /rect:node\.getBoundingClientRect\(\)/);
  assert.match(advanced, /const groupBounds=entries\.reduce\(\(bounds,entry\)=>\(\{left:Math\.min\(bounds\.left,entry\.rect\.left\),right:Math\.max\(bounds\.right,entry\.rect\.right\),top:Math\.min\(bounds\.top,entry\.rect\.top\),bottom:Math\.max\(bounds\.bottom,entry\.rect\.bottom\)\}\)/);
  assert.match(advanced, /baseRect:groupBounds/);
});


test("Advanced Editor enables proportional group resizing without group rotation or active-element alignment", () => {
  const start = advanced.indexOf("const beginTransform");
  const end = advanced.indexOf("const moveTransform", start);
  assert.ok(start >= 0 && end > start);
  const begin = advanced.slice(start, end);
  assert.match(begin, /selectedElementPaths\.length > 1/);
  assert.match(begin, /if \(kind === "rotate"\) return/);
  assert.match(begin, /kind: "group"/);
  assert.match(advanced, /av-resize-handle/);
  assert.match(advanced, /!transformBox\.isGroup&&<button type="button" className="av-rotate-handle"/);
  assert.match(advanced, /<strong>Align active element in section<\/strong>/);
  const alignStart = advanced.indexOf("<div className=\"av-align-grid\"");
  const alignEnd = advanced.indexOf("</div><div className=\"av-distribute-controls\">", alignStart);
  assert.ok(alignStart >= 0 && alignEnd > alignStart);
  assert.match(advanced.slice(alignStart, alignEnd), /selectedElementPaths\.length > 1 \|\| saving/);
});


test("Advanced Editor can lock the selected element aspect ratio during corner resizing", () => {
  assert.match(advanced, /const \[lockAspectRatio, setLockAspectRatio\] = useState\(true\)/);
  assert.match(advanced, /aspectRatio:baseWidth\/Math\.max\(1,baseHeight\), lockAspectRatio/);
  assert.match(advanced, /if\(drag\.lockAspectRatio&&/);
  assert.ok(advanced.includes("minFactor=Math.max(40/drag.baseWidth,24/drag.baseHeight)"));
  assert.ok(advanced.includes("maxFactor=Math.min(2000/drag.baseWidth,2000/drag.baseHeight)"));
  assert.match(advanced, /Lock aspect ratio while resizing/);
  assert.match(advanced, /setLockAspectRatio\(event\.target\.checked\)/);
});


test("element movement detects equal horizontal and vertical gaps between peer elements", () => {
  assert.match(advanced, /const equalGapSnap=\(axis\)=>/);
  assert.match(advanced, /const peers=drag\.referenceRects\.filter/);
  assert.match(advanced, /const desiredDelta=\(gap-\(movingEnd-movingStart\)\)\/2/);
  assert.match(advanced, /const useEqualX=equalX&&\(!snapX\|\|equalX\.distance<snapX\.distance\)/);
  assert.match(advanced, /const useEqualY=equalY&&\(!snapY\|\|equalY\.distance<snapY\.distance\)/);
  assert.match(advanced, /kind:"spacing"/);
});


test("Serene Studio testimonial heading is registered as a selectable editor target", () => {
  const serene = readFileSync(new URL("../../src/site-studio/renderer/SereneStudioRenderer.jsx", import.meta.url), "utf8");
  assert.match(serene, /function Testimonials\(\{ props \}\).*?titlePath="props\.title"/s);
});


test("Advanced Editor distributes three or more selected elements evenly in either axis", () => {
  assert.match(advanced, /const distributeSelectedElements = \(axis\) =>/);
  assert.match(advanced, /selectedElementPaths\.length < 3/);
  assert.match(advanced, /const availableGap = \(entries\[entries\.length - 1\]\.end - entries\[0\]\.start - totalSize\) \/ \(entries\.length - 1\)/);
  assert.match(advanced, /desiredStart = entries\[0\]\.start/);
  assert.match(advanced, /updateElementLayout\(next, selectedSection\.id, patch\.path, \{ \[layoutKey\]: patch\.value \}, viewport\)/);
  assert.match(advanced, /Horizontal spacing/);
  assert.match(advanced, /Vertical spacing/);
});


test("Advanced Editor stores element geometry against the active viewport and shows inheritance reset", () => {
  assert.match(advanced, /resolveElementLayout\(selectedEditorState, selectedElementPath, viewport\)/);
  assert.match(advanced, /const sectionEditorState = section \? document\.metadata\?\.advancedEditor\?\.elements\?\.\[section\.id\] : null/);
  assert.match(advanced, /resolveElementLayout\(sectionEditorState, elementPath, viewport\)/);
  assert.match(advanced, /updateElementLayout\(current, selectedSection\.id, selectedElementPath, \{ x:/);
  assert.match(advanced, /\}, viewport\)/);
  assert.match(advanced, /hasResponsiveElementOverride/);
  assert.match(advanced, /Reset to inherited layout/);
  assert.match(advanced, /resetResponsiveElementLayout/);
});

test("both registered renderers apply responsive element CSS to non-editor preview and published output", () => {
  const serene = readFileSync(new URL("../../src/site-studio/renderer/SereneStudioRenderer.jsx", import.meta.url), "utf8");
  const solstice = readFileSync(new URL("../../src/site-studio/renderer/SolsticeRoasteryRenderer.jsx", import.meta.url), "utf8");
  for (const renderer of [serene, solstice]) {
    assert.match(renderer, /buildAdvancedElementLayoutCss\(document\)/);
    assert.match(renderer, /!advancedEditor/);
  }
  const helper = readFileSync(new URL("../../src/site-studio/renderer/advanced-element-layout-css.js", import.meta.url), "utf8");
  assert.match(helper, /@media \(min-width:681px\) and \(max-width:1024px\)/);
  assert.match(helper, /@media \(max-width:680px\)/);
  assert.match(helper, /sectionType/);
});


test("editor and published renderer share responsive geometry sanitization", () => {
  assert.match(advanced, /sanitizeElementLayout\(resolveElementLayout\(selectedEditorState, selectedElementPath, viewport\)\)/);
  assert.match(advanced, /sanitizeElementLayout\(section \? resolveElementLayout/);
  const model = readFileSync(new URL("../../src/site-studio/advanced-editor/document-model.js", import.meta.url), "utf8");
  const rendererCss = readFileSync(new URL("../../src/site-studio/renderer/advanced-element-layout-css.js", import.meta.url), "utf8");
  assert.match(model, /export function sanitizeElementLayout/);
  assert.match(rendererCss, /sanitizeElementLayout\(layout\)/);
});

test("Advanced Editor exposes every supported responsive section style in its inspector", () => {
  for (const label of ["Width", "Minimum height", "Padding", "Gap", "Vertical alignment", "Horizontal distribution", "Grid columns"]) {
    assert.ok(advanced.includes(label), "missing responsive section control: " + label);
  }
  for (const key of ["width", "minHeight", "padding", "gap", "align", "justify", "columns"]) {
    assert.ok(advanced.includes("updateResponsiveSectionStyle(current, selectedSection.id, viewport, { " + key), "missing responsive update for " + key);
  }
});

test("Advanced Editor exposes manifest array collections through visual controls", () => {
  assert.ok(advanced.includes('collectionControl(field, selectedSection, selectedDefinition, updateProperty, selectCollectionElement, selectedEditorState?.locked === true || (selectedElementPath && isElementLocked(selectedElementPath)), assetUrls, elementLayers.map((item) => item.path))'));
  assert.match(advanced, /\+ Add item/);
  assert.match(advanced, /Move item .* up/);
  assert.match(advanced, /Move item .* down/);
  assert.match(advanced, /Remove item/);
  assert.match(advanced, /value\.length >= maxItems/);
  assert.match(advanced, /value\.length <= minItems/);
  assert.match(advanced, /collectionControl\(field, selectedSection, selectedDefinition, updateProperty, selectCollectionElement, selectedEditorState\?\.locked === true \|\| \(selectedElementPath && isElementLocked\(selectedElementPath\)\), assetUrls, elementLayers\.map\(\(item\) => item\.path\)\)/);
});


test("Advanced Editor provides visual collection controls with add, reorder, remove and item selection", () => {
  assert.match(advanced, /collectionControl\(field, selectedSection, selectedDefinition, updateProperty, selectCollectionElement, selectedEditorState\?\.locked === true \|\| \(selectedElementPath && isElementLocked\(selectedElementPath\)\), assetUrls, elementLayers\.map\(\(item\) => item\.path\)\)/);
  assert.match(advanced, /\+ Add item/);
  assert.match(advanced, /Move item .* up/);
  assert.match(advanced, /Move item .* down/);
  assert.match(advanced, /Remove item/);
  assert.match(advanced, /collectionItemDefaults\(schema, id\)/);
  assert.match(advanced, /selectedCollectionPath\(collectionName, id, editableKey\)/);
  assert.match(advanced, /value\.length >= maxItems/);
  assert.match(advanced, /value\.length <= minItems/);
  assert.match(advanced, /collectionControl\(field, selectedSection, selectedDefinition, updateProperty, selectCollectionElement, selectedEditorState\?\.locked === true \|\| \(selectedElementPath && isElementLocked\(selectedElementPath\)\), assetUrls, elementLayers\.map\(\(item\) => item\.path\)\)/);
});


test("collection item selection resolves to an actual renderer path or a schema-backed section fallback", () => {
  assert.match(advanced, /const selectCollectionElement = \(requestedPath\) =>/);
  assert.match(advanced, /sectionRoot\?\.querySelector\('\[data-av-path=/);
  assert.match(advanced, /preferredBySection/);
  assert.match(advanced, /about: \{ paragraphs: "body", stats: "value", highlights: "value" \}/);
  assert.match(advanced, /gallery: \{ items: "assetId", images: "assetId" \}/);
  assert.match(advanced, /collectionControl\(field, selectedSection, selectedDefinition, updateProperty, selectCollectionElement, selectedEditorState\?\.locked === true \|\| \(selectedElementPath && isElementLocked\(selectedElementPath\)\), assetUrls, elementLayers\.map\(\(item\) => item\.path\)\)/);
});


test("collection item inspector keeps stable IDs immutable and exposes integer fields as numeric controls", () => {
  assert.match(advanced, /if \(key === "id" \|\| !schema \|\| !\["string", "number", "integer", "boolean"\]\.includes\(schema\.type\)\) return \[\]/);
  assert.match(advanced, /schema\.type === "number" \|\| schema\.type === "integer" \? "number"/);
});


test("Advanced Editor image asset fields preview known uploaded assets and retain safe replacement inputs", () => {
  assert.match(advanced, /assetUrls\?\.\[value\]/);
  assert.match(advanced, /className="av-asset-preview"/);
  assert.match(advanced, /Current asset is saved; preview URL is not available in this session/);
  assert.match(advanced, /accept="image\/jpeg,image\/png,image\/webp,image\/avif"/);
  assert.match(advanced, /setAssetUrls\(\(current\) => \(\{ \.\.\.current, \[result\.assetId\]: result\.publicUrl \}\)\)/);
});


test("collection inspector exposes only fields registered by the active renderer", () => {
  assert.match(advanced, /collectionItemFields = \(definition, selectedPath, renderedPaths = null\)/);
  assert.match(advanced, /if \(renderedPaths && !renderedPaths\.includes\(path\)\) return \[\]/);
  assert.match(advanced, /collectionItemFields\(selectedDefinition, selectedElementPath, elementLayers\.map\(\(item\) => item\.path\)\)/);
  assert.match(advanced, /\["string", "number", "integer", "boolean"\]\.includes\(schema\?\.type\)/);
});


test("both template renderers register collection-backed image alt text, service fallback text and social destinations", () => {
  const serene = readFileSync(new URL("../../src/site-studio/renderer/SereneStudioRenderer.jsx", import.meta.url), "utf8");
  const solstice = readFileSync(new URL("../../src/site-studio/renderer/SolsticeRoasteryRenderer.jsx", import.meta.url), "utf8");
  assert.ok(serene.includes('data-av-path={"props.images.@" + item.id + ".altText"}'));
  assert.ok(serene.includes('data-av-path={"props.items.@" + item.id + ".label"}'));
  assert.ok(solstice.includes('data-av-path={"props.items.@" + item.id + ".imageAlt"}'));
  assert.ok(solstice.includes('data-av-path={"props.socialLinks.@" + link.id + ".url"}'));
});


test("collection field helper supports secondary operations while inspector can enforce renderer registrations", () => {
  assert.match(advanced, /collectionItemFields = \(definition, selectedPath, renderedPaths = null\)/);
  assert.match(advanced, /if \(renderedPaths && !renderedPaths\.includes\(path\)\) return \[\]/);
  assert.match(advanced, /collectionItemFields\(definition, path\)\.find\(\(item\) => item\.path === path\)/);
});


test("visual collection manager previews known item images and supports integer item selectors", () => {
  assert.match(advanced, /const itemProperties = schema\.items\.properties \|\| \{\}/);
  assert.match(advanced, /assetKey = Object\.keys\(itemProperties\)\.find/);
  assert.match(advanced, /av-collection-manager__thumbnail/);
  assert.match(advanced, /\["string", "number", "integer", "boolean"\]\.includes\(item\?\.type\)/);
  assert.match(advanced, /collectionControl\(field, selectedSection, selectedDefinition, updateProperty, selectCollectionElement, selectedEditorState\?\.locked === true \|\| \(selectedElementPath && isElementLocked\(selectedElementPath\)\), assetUrls, elementLayers\.map\(\(item\) => item\.path\)\)/);
});


test("Serene and Solstice navigation labels, destinations and CTA links are schema-backed", () => {
  const serene = JSON.parse(readFileSync(new URL("../../src/site-studio/packages/serene-studio/schema.json", import.meta.url), "utf8"));
  const solstice = JSON.parse(readFileSync(new URL("../../src/site-studio/packages/solstice-roastery/schema.json", import.meta.url), "utf8"));
  const sereneDefaults = readFileSync(new URL("../../src/site-studio/packages/serene-studio/default-document.js", import.meta.url), "utf8");
  const solsticeDefaults = readFileSync(new URL("../../src/site-studio/packages/solstice-roastery/default-document.js", import.meta.url), "utf8");
  const sereneRenderer = readFileSync(new URL("../../src/site-studio/renderer/SereneStudioRenderer.jsx", import.meta.url), "utf8");
  const solsticeRenderer = readFileSync(new URL("../../src/site-studio/renderer/SolsticeRoasteryRenderer.jsx", import.meta.url), "utf8");
  for (const [manifest, ctaPath] of [[serene, "props.primaryCtaHref"], [solstice, "props.primaryCtaHref"]]) {
    const header = manifest.sections.find((section) => section.type === "header");
    assert.equal(header.editor.find((field) => field.path === "props.navItems")?.control, "collection");
    const cta = manifest.sections.flatMap((section) => section.editor).find((field) => field.path === ctaPath);
    assert.equal(cta?.control, "link", "CTA destination must use a safe URL control");
  }
  const secondaryCta = solstice.sections.flatMap((section) => section.editor).find((field) => field.path === "props.secondaryCtaHref");
  assert.equal(secondaryCta?.control, "link");
  assert.match(sereneDefaults, /nav_about/);
  assert.match(solsticeDefaults, /nav_about/);
  assert.match(sereneRenderer, /safeNavigationHref\(item\.url\)/);
  assert.match(solsticeRenderer, /safeNavigationHref\(item\.url\)/);
  assert.match(sereneRenderer, /url\.protocol === "mailto:"/);
  assert.match(sereneRenderer, /url\.protocol === "tel:"/);
  assert.match(solsticeRenderer, /url\.protocol === "mailto:"/);
  assert.match(solsticeRenderer, /url\.protocol === "tel:"/);
  assert.match(sereneRenderer, /props\.primaryCtaHref \|\| "#sec_enquiry"/);
  assert.match(solsticeRenderer, /hero\.secondaryCtaHref \|\| jump\("sec_enquiry"\)/);
});


test("both templates expose schema-backed logo upload, preview rendering and accessible alt text", () => {
  const sereneManifest = JSON.parse(readFileSync(new URL("../../src/site-studio/packages/serene-studio/schema.json", import.meta.url), "utf8"));
  const solsticeManifest = JSON.parse(readFileSync(new URL("../../src/site-studio/packages/solstice-roastery/schema.json", import.meta.url), "utf8"));
  const sereneRenderer = readFileSync(new URL("../../src/site-studio/renderer/SereneStudioRenderer.jsx", import.meta.url), "utf8");
  const solsticeRenderer = readFileSync(new URL("../../src/site-studio/renderer/SolsticeRoasteryRenderer.jsx", import.meta.url), "utf8");
  for (const manifest of [sereneManifest, solsticeManifest]) {
    const header = manifest.sections.find((section) => section.type === "header");
    assert.equal(header.propsSchema.properties.logoAssetId.type, "string");
    assert.equal(header.propsSchema.properties.logoAssetId.maxLength, 68);
    assert.equal(header.editor.find((field) => field.path === "props.logoAssetId")?.control, "image-asset");
  }
  const about = solsticeManifest.sections.find((section) => section.type === "about");
  assert.equal(about.editor.find((field) => field.path === "props.imageAlt")?.control, "text");
  assert.match(sereneRenderer, /className="ss-brand-logo"/);
  assert.match(solsticeRenderer, /className="solstice-brand-logo"/);
  assert.ok(sereneRenderer.includes("props.logoAltText || props.brandName"));
  assert.ok(solsticeRenderer.includes("header.logoAltText || header.brandName"));
});


test("Serene visible hero art and contact-note copy are editable through the schema and renderer", () => {
  const manifest = JSON.parse(readFileSync(new URL("../../src/site-studio/packages/serene-studio/schema.json", import.meta.url), "utf8"));
  const defaults = JSON.parse(readFileSync(new URL("../../src/site-studio/packages/serene-studio/default-data.json", import.meta.url), "utf8"));
  const renderer = readFileSync(new URL("../../src/site-studio/renderer/SereneStudioRenderer.jsx", import.meta.url), "utf8");
  const hero = manifest.sections.find((section) => section.type === "hero");
  const contact = manifest.sections.find((section) => section.type === "contact_info");
  const heroData = defaults.sections.find((section) => section.type === "hero").props;
  const contactData = defaults.sections.find((section) => section.type === "contact_info").props;
  assert.ok(hero.propsSchema.properties.artTitle && hero.propsSchema.properties.artSubtitle);
  assert.ok(contact.propsSchema.properties.noteTitle && contact.propsSchema.properties.noteBody);
  assert.equal(heroData.artTitle, "Space to feel well.");
  assert.equal(contactData.noteTitle, "We would love to hear from you");
  for (const path of ["artTitle", "artSubtitle", "noteTitle", "noteBody"]) assert.ok(renderer.includes('data-av-path="props.' + path + '"'));
  assert.ok(renderer.includes("brandInitial = sections.find"));
});

test("Serene service collection items expose image upload, preview and alt-text paths", () => {
  const manifest = JSON.parse(readFileSync(new URL("../../src/site-studio/packages/serene-studio/schema.json", import.meta.url), "utf8"));
  const renderer = readFileSync(new URL("../../src/site-studio/renderer/SereneStudioRenderer.jsx", import.meta.url), "utf8");
  const services = manifest.sections.find((section) => section.type === "services");
  const items = services.propsSchema.properties.items.items.properties;
  const collection = services.editor.find((field) => field.path === "props.items").collection;
  assert.equal(items.assetId.type, "string");
  assert.equal(items.assetId.maxLength, 68);
  assert.ok(collection.itemFields.some((field) => field.path === "assetId" && field.control === "image-asset"));
  assert.ok(collection.itemFields.some((field) => field.path === "altText"));
  assert.match(renderer, /ss-service-image-placeholder/);
  assert.ok(renderer.includes('props.items.@" + item.id + ".assetId'));
  assert.ok(renderer.includes("assetUrls?.[item.assetId]"));
});

test("Serene footer exposes editable social link labels and safe destinations", () => {
  const manifest = JSON.parse(readFileSync(new URL("../../src/site-studio/packages/serene-studio/schema.json", import.meta.url), "utf8"));
  const defaults = JSON.parse(readFileSync(new URL("../../src/site-studio/packages/serene-studio/default-data.json", import.meta.url), "utf8"));
  const renderer = readFileSync(new URL("../../src/site-studio/renderer/SereneStudioRenderer.jsx", import.meta.url), "utf8");
  const footer = manifest.sections.find((section) => section.type === "footer");
  const socialLinks = footer.propsSchema.properties.socialLinks;
  const data = defaults.sections.find((section) => section.type === "footer").props.socialLinks;
  assert.equal(socialLinks.type, "array");
  assert.deepEqual(data, []);
  assert.ok(footer.editor.find((field) => field.path === "props.socialLinks")?.control === "collection");
  assert.ok(renderer.includes('props.socialLinks.@" + link.id + ".title'));
  assert.ok(renderer.includes('props.socialLinks.@" + link.id + ".url'));
  assert.ok(renderer.includes("safeNavigationHref(link.url)"));
});

test("Solstice hero suffix and contact labels are manifest-backed editable renderer paths", () => {
  const manifest = JSON.parse(readFileSync(new URL("../../src/site-studio/packages/solstice-roastery/schema.json", import.meta.url), "utf8"));
  const defaults = JSON.parse(readFileSync(new URL("../../src/site-studio/packages/solstice-roastery/default-data.json", import.meta.url), "utf8"));
  const renderer = readFileSync(new URL("../../src/site-studio/renderer/SolsticeRoasteryRenderer.jsx", import.meta.url), "utf8");
  const hero = manifest.sections.find((section) => section.type === "hero");
  const contact = manifest.sections.find((section) => section.type === "contact_info");
  const heroData = defaults.sections.find((section) => section.type === "hero").props;
  assert.equal(hero.propsSchema.properties.headlineSuffix.maxLength, 40);
  for (const key of ["addressLabel", "hoursLabel", "directLineLabel"]) assert.ok(contact.propsSchema.properties[key]);
  assert.equal(heroData.headlineSuffix, "coffee.");
  for (const path of ["headlineSuffix", "addressLabel", "hoursLabel", "directLineLabel"]) assert.ok(renderer.includes('data-av-path="props.' + path + '"'));
});

test("Serene enquiry form labels, placeholders and success copy are editable", () => {
  const manifest = JSON.parse(readFileSync(new URL("../../src/site-studio/packages/serene-studio/schema.json", import.meta.url), "utf8"));
  const defaults = JSON.parse(readFileSync(new URL("../../src/site-studio/packages/serene-studio/default-data.json", import.meta.url), "utf8"));
  const renderer = readFileSync(new URL("../../src/site-studio/renderer/SereneStudioRenderer.jsx", import.meta.url), "utf8");
  const form = manifest.sections.find((section) => section.type === "enquiry_form");
  const fields = form.propsSchema.properties;
  const data = defaults.sections.find((section) => section.type === "enquiry_form").props;
  for (const key of ["nameLabel", "phoneLabel", "emailLabel", "messageLabel", "namePlaceholder", "phonePlaceholder", "emailPlaceholder", "messagePlaceholder", "successMessage"]) {
    assert.ok(fields[key], "Serene schema field " + key);
    assert.equal(typeof data[key], "string", "Serene starter field " + key);
  }
  assert.equal(form.editor.find((field) => field.path === "props.successMessage")?.control, "textarea");
  assert.ok(renderer.includes('data-av-path="props.nameLabel"'));
  assert.ok(renderer.includes('data-av-path="props.phoneLabel"'));
  assert.ok(renderer.includes('data-av-path="props.emailLabel"'));
  assert.ok(renderer.includes('data-av-path="props.messageLabel"'));
  assert.ok(renderer.includes('data-av-path="props.successMessage"'));
});

test("Solstice enquiry form labels, placeholders and option values are editable", () => {
  const manifest = JSON.parse(readFileSync(new URL("../../src/site-studio/packages/solstice-roastery/schema.json", import.meta.url), "utf8"));
  const defaults = readFileSync(new URL("../../src/site-studio/packages/solstice-roastery/default-document.js", import.meta.url), "utf8");
  const renderer = readFileSync(new URL("../../src/site-studio/renderer/SolsticeRoasteryRenderer.jsx", import.meta.url), "utf8");
  assert.equal(manifest.sections.find((section) => section.type === "enquiry_form").propsSchema.properties.typeOptions.type, "array");
  assert.equal(manifest.sections.find((section) => section.type === "enquiry_form").editor.find((field) => field.path === "props.successMessage")?.control, "textarea");
  assert.match(defaults, /type_brunch/);
  assert.match(renderer, /data-av-path="props\.nameLabel"/);
  assert.match(renderer, /data-av-path="props\.phoneLabel"/);
  assert.match(renderer, /data-av-path="props\.typeLabel"/);
  assert.match(renderer, /props\.typeOptions\.@" \+ option\.id \+ "\.value"/);
  assert.match(renderer, /data-av-path="props\.successMessage"/);
});


test("Site Studio restores sessions and limits platform-owner access to the provisioned Bhavishya identity", () => {
  const app = readFileSync(new URL("../../src/site-studio/SiteStudioApp.jsx", import.meta.url), "utf8");
  const access = readFileSync(new URL("../../src/site-studio/auth/site-studio-access.js", import.meta.url), "utf8");
  assert.ok(app.includes("supabase.auth.getSession()"));
  assert.ok(app.includes("supabase.auth.onAuthStateChange"));
  assert.ok(app.includes('from("profiles")'));
  assert.ok(app.includes('select("platform_role")'));
  assert.ok(app.includes("canPlatformOwnerEnterSiteStudio(nextUser, profile)"));
  assert.ok(access.includes("bhavishyanamdeo23@gmail.com"));
  assert.ok(access.includes("bhavishya@auth.bhavishyacodz.invalid"));
  assert.ok(access.includes('profile?.platform_role !== "owner" || isPrimaryBhavishyaOwnerIdentity(user)'));
  assert.ok(app.includes("This account does not currently have permission to enter Site Studio"));
  assert.ok(app.includes("authResolutionRef.current"));
  assert.ok(app.includes("SiteStudioAccessBlocked"));
  assert.ok(app.includes('setAuthStatus("allowed")'));
});


test("Advanced Editor resolves nested collection-item schema constraints for inline editing", () => {
  const schema = {
    type: "object",
    properties: {
      items: {
        type: "array",
        items: {
          type: "object",
          properties: {
            title: { type: "string", maxLength: 70 },
            description: { type: "string", maxLength: 500 }
          }
        }
      }
    }
  };
  assert.equal(readSchemaPath(schema, "items.@item_123.title")?.maxLength, 70);
  assert.equal(readSchemaPath(schema, "items.@item_123.description")?.maxLength, 500);
  assert.equal(readSchemaPath(schema, "items.@item_123.missing"), null);
  assert.equal(readSchemaPath(schema, "unknown.@item_123.title"), null);

  const editor = readFileSync(new URL("../../src/site-studio/advanced-editor/AdvancedVisualEditor.jsx", import.meta.url), "utf8");
  assert.match(editor, /readSchemaPath\(definition\?\.propsSchema, path\.slice\(6\)\)/);
});


test("collection selection prefers visible canvas nodes over hidden metadata markers", async () => {
  const { resolveCollectionSelectionKey } = await import("../../src/site-studio/advanced-editor/schema-path.js");
  const keys = ["title", "imageAlt", "assetId", "caption"];
  const visible = new Set(["assetId", "caption"]);
  assert.equal(resolveCollectionSelectionKey(keys, "assetId", (key) => visible.has(key)), "assetId");
  assert.equal(resolveCollectionSelectionKey(keys, "title", (key) => visible.has(key)), "assetId");
  assert.equal(resolveCollectionSelectionKey(keys, "assetId", () => false), "assetId");
  assert.equal(resolveCollectionSelectionKey([], "assetId", () => true), null);
  assert.match(advanced, /resolveCollectionSelectionKey\(keys, preferred, \(key\) =>/);
  assert.match(advanced, /node && !node\.hidden && node\.getClientRects\(\)\.length > 0/);
});


test("collection manager chooses a field actually registered by the active renderer", async () => {
  const { resolveCollectionSelectionKey } = await import("../../src/site-studio/advanced-editor/schema-path.js");
  const keys = ["title", "description", "imageAlt", "body", "value", "label"];
  const renderedPaths = new Set([
    "props.paragraphs.@p_1.body",
    "props.stats.@s_1.value",
    "props.stats.@s_1.label"
  ]);
  const visibleKey = (collection, itemId) => resolveCollectionSelectionKey(keys, null, (key) =>
    renderedPaths.has("props." + collection + ".@" + itemId + "." + key)
  );
  assert.equal(visibleKey("paragraphs", "p_1"), "body");
  assert.equal(visibleKey("stats", "s_1"), "value");
  assert.equal(visibleKey("gallery", "g_1"), "title");
  const editor = readFileSync(new URL("../../src/site-studio/advanced-editor/AdvancedVisualEditor.jsx", import.meta.url), "utf8");
  assert.match(editor, /renderedPaths\.includes\(selectedCollectionPath\(collectionName, item\.id, key\)\)/);
  assert.match(editor, /assetUrls, elementLayers\.map\(\(item\) => item\.path\)/);
});


test("new collection item selection resolves to its first renderer-registered field", async () => {
  const { resolveRenderedCollectionPath } = await import("../../src/site-studio/advanced-editor/schema-path.js");
  const requested = "props.paragraphs.@item_new.title";
  const rendered = [
    "props.paragraphs.@item_new.body",
    "props.paragraphs.@item_new.description",
    "props.stats.@stat_1.value"
  ];
  assert.equal(resolveRenderedCollectionPath(requested, rendered), "props.paragraphs.@item_new.body");
  assert.equal(resolveRenderedCollectionPath(rendered[0], rendered), rendered[0]);
  assert.equal(resolveRenderedCollectionPath("props.paragraphs.@missing.title", rendered), null);
  assert.equal(resolveRenderedCollectionPath("props.title", rendered), null);
  const editor = readFileSync(new URL("../../src/site-studio/advanced-editor/AdvancedVisualEditor.jsx", import.meta.url), "utf8");
  assert.match(editor, /resolveRenderedCollectionPath\(current, rows\.map\(\(row\) => row\.path\)\)/);
});


test("collection canvas selection parses normal dotted property paths", () => {
  const start = advanced.indexOf("const selectCollectionElement");
  const end = advanced.indexOf("const updateProperty", start);
  assert.ok(start >= 0 && end > start, "collection selection handler should exist");
  const handler = advanced.slice(start, end);
  assert.ok(handler.includes(String.raw`const match = /^props\.([A-Za-z][A-Za-z0-9_]*)\.@([A-Za-z0-9_-]{1,40})\.([A-Za-z][A-Za-z0-9_]*)$/`));
  const match = /^props\.([A-Za-z][A-Za-z0-9_]*)\.@([A-Za-z0-9_-]{1,40})\.([A-Za-z][A-Za-z0-9_]*)$/.exec("props.items.@item_123.title");
  assert.deepEqual(match?.slice(1), ["items", "item_123", "title"]);
});


test("Advanced Editor element layers expose persistent hide and lock controls", () => {
  assert.match(advanced, /resolveElementEditorState\(selectedEditorState, path\)/);
  assert.match(advanced, /node\.toggleAttribute\("data-av-hidden-by-editor", !elementState\.visible\)/);
  assert.match(advanced, /updateElementEditorState\(current,selectedSection\.id,item\.path,\{visible:!state\.visible\}\)/);
  assert.match(advanced, /updateElementEditorState\(current,selectedSection\.id,item\.path,\{locked:!state\.locked\}\)/);
  assert.match(advanced, /aria-label=\{\(state\.visible\?"Hide ":"Show "\)\+item\.label\}/);
  assert.match(advanced, /aria-label=\{\(state\.locked\?"Unlock ":"Lock "\)\+item\.label\}/);
  const styles = readFileSync(new URL("../../src/site-studio/advanced-editor/advanced-visual-editor.css", import.meta.url), "utf8");
  assert.match(styles, /\[data-av-hidden-by-editor="true"\]\{display:none!important\}/);
  assert.match(styles, /\.av-element-layer__action/);
});


test("locked or hidden element layers cannot enter transform, movement or distribution sessions", () => {
  assert.match(advanced, /transformPaths\.some\(\(path\) => isElementLocked\(path\) \|\| !isElementVisible\(path\)\)/);
  assert.match(advanced, /movePaths\.some\(\(path\) => isElementLocked\(path\) \|\| !isElementVisible\(path\)\)/);
  assert.match(advanced, /selectedElementPaths\.some\(\(path\) => isElementLocked\(path\) \|\| !isElementVisible\(path\)\)/);
  assert.match(advanced, /resolveElementEditorState\(document\.metadata\?\.advancedEditor\?\.elements\?\.\[section\.id\], path\)\.locked/);
  assert.match(advanced, /isElementLocked\(path\)/);
});


test("Advanced Editor element layer order is persistent and applied to canvas stacking", () => {
  assert.match(advanced, /reorderElementLayers/);
  assert.match(advanced, /updateSectionProperty/);
  assert.match(advanced, /node\.style\.zIndex = String\(savedLayerOrder\)/);
  assert.match(advanced, /if\(rows\.some\(\(row\)=>row\.order!==null\)\) rows\.sort\(\(a,b\)=>\(b\.order\?\?-1\)-\(a\.order\?\?-1\)\|\|a\.domIndex-b\.domIndex\)/);
  assert.match(advanced, /reorderElementLayers\(current,selectedSection\.id,ordered\)/);
  assert.match(advanced, /Move .* earlier in layer stack/);
  assert.match(advanced, /Move .* later in layer stack/);
  assert.match(advanced, /ArrowUp size=\{14\}/);
  assert.match(advanced, /ArrowDown size=\{14\}/);
});


test("Advanced Editor exposes persistent named element groups with restore, rename and delete actions", () => {
  assert.match(advanced, /createElementGroup, renameElementGroup, deleteElementGroup, resolveElementGroups/);
  assert.match(advanced, /const elementGroups = resolveElementGroups\(selectedEditorState\)/);
  assert.match(advanced, /createNamedElementGroup/);
  assert.match(advanced, /applyNamedElementGroup/);
  assert.match(advanced, /Save selected elements as group/);
  assert.match(advanced, /Rename group /);
  assert.match(advanced, /Delete group /);
  assert.match(advanced, /setSelectedElementPaths\(paths\)/);
  assert.match(advanced, /setSelectedElementPath\(paths\[0\]\)/);
  assert.match(advanced, /aria-label="Saved element groups"/);
  assert.ok(advanced.includes('key={group.id+":"+group.name}'));
  assert.match(advanced, /historyTransactionRef\.current\s*=\s*null/);
  assert.equal(advanced.includes(String.raw`\n  const [newElementGroupName`), false);
});


test("Advanced Editor exposes accessible state for viewport and move toggles and guards boundary actions", () => {
  assert.match(advanced, /aria-pressed=\{viewport === "desktop"\}/);
  assert.match(advanced, /aria-pressed=\{viewport === "tablet"\}/);
  assert.match(advanced, /aria-pressed=\{viewport === "mobile"\}/);
  assert.match(advanced, /aria-pressed=\{moveMode\}/);
  assert.match(advanced, /aria-live="polite">\{zoom\}%/);
  assert.match(advanced, /aria-label="Zoom out" disabled=\{zoom <= 50\}/);
  assert.match(advanced, /aria-label="Zoom in" disabled=\{zoom >= 120\}/);
  assert.match(advanced, /onClick=\{\(\) => save\(\)\} disabled=\{saving \|\| uploading \|\| issues\.length > 0\}>Save changes/);
});


test("switching sections clears multi-selection before selecting a new section or inline-edit target", () => {
  const sectionButton = 'onClick={() => { setSelectedSectionId(section.id); setSelectedElementPath(null); setSelectedElementPaths([]); }}';
  assert.ok(advanced.includes(sectionButton), "section-list selection should clear the previous section multi-selection");

  const inlineStart = advanced.indexOf("const beginInlineEdit");
  const inlineEnd = advanced.indexOf("const finishInlineEdit", inlineStart + 10);
  assert.ok(inlineStart >= 0 && inlineEnd > inlineStart, "inline text edit handler should exist");
  const inlineHandler = advanced.slice(inlineStart, inlineEnd);
  assert.match(inlineHandler, /setSelectedSectionId\(section\.id\);\s*setSelectedElementPath\(path\);\s*setSelectedElementPaths\(\[\]\);/);
});



test("Site Studio routes the exact saved draft snapshot into the plan-selection gate", () => {
  const publishStart = workspace.indexOf("const publish = async (savedDraft) =>");
  const publishEnd = workspace.indexOf("const startTrialActivation =", publishStart);
  assert.ok(publishStart >= 0 && publishEnd > publishStart);
  const handler = workspace.slice(publishStart, publishEnd);
  assert.ok(handler.includes("const draftToPublish = publicationDraft(activeDraft, savedDraft ?? activeDraft);"));
  assert.ok(handler.indexOf("assertRenderedDraft();") >= 0 && handler.indexOf("assertRenderedDraft();") < handler.indexOf("publicationDraft(activeDraft"));
  assert.ok(handler.indexOf("publicationDraft(activeDraft") < handler.indexOf("setActiveDraft(draftToPublish)"));
  assert.ok(!handler.includes("...savedDraft"), "untrusted save receipt must not overwrite project identity");
  assert.ok(handler.includes("setActiveDraft(draftToPublish)"));
  assert.ok(handler.includes('setScreen("publish-plans")'));
  assert.ok(!handler.includes("publish_site_version"), "editor callback must not publish before entitlement verification");
});


test("layer z-index and element transforms share positioning without clearing each other", () => {
  const start = advanced.indexOf('const savedLayerOrder = sectionEditorState?.elementStates?.[elementPath]?.order;');
  const end = advanced.indexOf('node.style.rotate = (Number(layout.rotation) || 0) + "deg";', start);
  assert.ok(start >= 0 && end > start, "element layout application should coordinate layer and transform positioning");
  const positioning = advanced.slice(start, end);
  assert.match(positioning, /const needsPositioning = Number\.isInteger\(savedLayerOrder\) \|\| hasLayout/);
  assert.match(positioning, /if \(needsPositioning\)/);
  assert.match(positioning, /node\.style\.position = node\.dataset\.avBasePosition \|\| ""/);
  assert.match(positioning, /delete node\.dataset\.avBasePosition/);
  assert.doesNotMatch(positioning, /removeProperty\("position"\)/);
  assert.doesNotMatch(advanced.slice(end, end + 300), /node\.style\.position = "relative"/);
});


test("history transaction compares its committed document, not a stale render closure", () => {
  const endStart = advanced.indexOf("const endHistoryTransaction = () =>");
  const endEnd = advanced.indexOf("const commitDocument =", endStart);
  const endBlock = advanced.slice(endStart, endEnd);
  assert.match(endBlock, /const finalDocument = transaction\?\.currentDocument \|\| transaction\?\.initialDocument/);
  assert.match(endBlock, /JSON\.stringify\(transaction\.initialDocument\) === JSON\.stringify\(finalDocument\)/);
  const commitStart = advanced.indexOf("const commitDocument =");
  const commitEnd = advanced.indexOf("const undo =", commitStart);
  assert.match(advanced.slice(commitStart, commitEnd), /if \(transaction\) transaction\.currentDocument = next/);
});


test("rotation drag normalizes angle deltas across the -180/180 degree boundary", () => {
  assert.match(advanced, /const delta=\(\(angle-drag\.startAngle\+540\)%360\)-180/);
  assert.match(advanced, /drag\.baseRotation\+delta/);
});


test("Advanced Editor applies rotated local-axis anchoring when resizing one element", () => {
  assert.match(advanced, /import \{ calculateAnchoredResizePosition, calculateGroupResizePreview \} from "\.\/group-resize\.js"/);
  assert.match(advanced, /calculateAnchoredResizePosition\(\{baseX:drag\.baseX,baseY:drag\.baseY,baseWidth:drag\.baseWidth,baseHeight:drag\.baseHeight,width,height,rotation:drag\.baseRotation,handle:drag\.kind\}\)/);
  assert.match(advanced, /drag\.previewX=anchoredPosition\?\.x\?\?drag\.baseX/);
  assert.match(advanced, /drag\.previewY=anchoredPosition\?\.y\?\?drag\.baseY/);
});


test("group resize receives each element rotation for center-preserving geometry", () => {
  assert.match(advanced, /baseX: layout\.x, baseY: layout\.y, baseRotation: layout\.rotation/);
  assert.match(advanced, /calculateGroupResizePreview\(\{/);
  assert.match(advanced, /baseRotation/);
});


test("cancelled element transforms restore pre-existing inline-display baseline markers", () => {
  const beginStart = advanced.indexOf("const beginTransform =");
  const beginEnd = advanced.indexOf("const moveTransform =", beginStart);
  const begin = advanced.slice(beginStart, beginEnd);
  assert.match(begin, /originalBaseDisplay: element\.getAttribute\("data-av-base-display"\)/);
  assert.match(begin, /originalBaseInlineDisplay: element\.getAttribute\("data-av-base-inline-display"\)/);

  const cancelStart = advanced.indexOf("const cancelTransform =");
  const cancelEnd = advanced.indexOf("const beginElementMove =", cancelStart);
  const cancel = advanced.slice(cancelStart, cancelEnd);
  assert.match(cancel, /entry\.originalBaseDisplay === null/);
  assert.match(cancel, /setAttribute\("data-av-base-display", entry\.originalBaseDisplay\)/);
  assert.match(cancel, /entry\.originalBaseInlineDisplay === null/);
  assert.match(cancel, /setAttribute\("data-av-base-inline-display", entry\.originalBaseInlineDisplay\)/);
  assert.doesNotMatch(cancel, /delete entry\.element\.dataset\.avBaseDisplay;\s*delete entry\.element\.dataset\.avBaseInlineDisplay;/);
});


test("Professional Editing exposes accessible names and selected states for workspace controls", () => {
  assert.match(professional, /aria-label="Return to editing options"/);
  assert.match(professional, /role="group" aria-label="Canvas viewport"/);
  assert.match(professional, /aria-label=\{"Preview " \+ item\.label\}/);
  assert.match(professional, /aria-pressed=\{activePanel === "layers"\}/);
  assert.match(professional, /aria-pressed=\{activePanel === "design"\}/);
  assert.match(professional, /aria-pressed=\{selectedSectionId === section\.id\}/);
  assert.match(professional, /aria-controls="professional-right-panel"/);
  assert.match(professionalCss, /button:focus-visible/);
});


test("editing mode chooser keeps Easy Editing as the only active experience on the same draft", () => {
  assert.match(workspace, /Easy Editing is the active editor/);
  assert.match(workspace, /setScreen\("easy-editor"\)/);
  assert.match(workspace, /Simple, Advanced and Professional Editing are temporarily paused/);
});


test("Professional Editing does not advertise design-system controls in the wrong phase", () => {
  assert.match(professional, /Planned for a later phase/);
  assert.doesNotMatch(professional, /Coming in Phase 2/);
});


test("Professional Editing receives the active draft revision and shared persistence callbacks", () => {
  assert.match(workspace, /initialRevision=\{activeDraft\.revision\}/);
  assert.match(workspace, /draftId=\{activeDraft\.draftId\}/);
  assert.match(workspace, /onSave=\{saveDocument\}/);
  assert.match(workspace, /onPublish=\{publish\}/);
  assert.match(workspace, /onDirtyChange=\{setEditorDirty\}/);
  assert.match(workspace, /onExit=\{\(\) => requestEditorExit\("editor-mode"\)\}/);
  assert.match(workspace, /if \(editorDirty\) \{ setDiscardTarget/);
  assert.match(workspace, /approved === true && pending\?\.screen === screen/);
  assert.match(workspace, /Discard unsaved changes\?/);
});

test("Professional inspector only renders manifest-registered controls and validates structured fields", () => {
  assert.ok(professional.includes("selectedDefinition?.editor"));
  assert.ok(professional.includes("field.path"));
  assert.ok(professionalFields.includes("JSON.parse(draftValue)"));
  assert.ok(professionalFields.includes('field.control === "theme-token"'));
  assert.ok(professionalFields.includes("disabled={disabled || lockedControl"));
});


test("Professional Editing blocks save and publish while a field has uncommitted input", () => {
  assert.match(professional, /const hasPendingFields = Object\.keys\(pendingFields\)\.length > 0/);
  assert.match(professional, /editingLocked \|\| hasPendingFields/);
  assert.match(professional, /onPendingChange=\{updatePendingField\}/);
  assert.ok(professionalFields.includes('onPendingChange?.(field.id + ":" + field.path, true)'));
});


test("Professional save and publish feedback remains visible through the Site Studio host", () => {
  const start = workspace.indexOf('if (screen === "professional-editor" && activeDraft)');
  const end = workspace.indexOf('if (screen === "editor" && activeDraft)', start);
  assert.ok(start >= 0 && end > start);
  const route = workspace.slice(start, end);
  assert.match(route, /<div className="studio-app">/);
  assert.match(route, /studio-toast--error/);
  assert.match(route, /role="status"/);
});

test("Professional field validation errors are announced accessibly", () => {
  assert.ok(professionalFields.includes("aria-invalid={Boolean(error)}"));
  assert.ok(professionalFields.includes('role="alert"'));
  assert.ok(professionalFields.includes("const valueSignature = formatFieldValue(value)"));
  assert.ok(professionalFields.includes("[valueSignature, onPendingChange]"));
  assert.ok(professional.includes("readSectionFieldSchema(selectedDefinition, field.path)"));
  assert.ok(professionalFields.includes("structured = false"));
});

test("Professional publishing requires a clean saved document", () => {
  assert.ok(professional.includes("if (!onPublish || !draftId || !editState || editState.dirty || editState.conflict"));
  assert.ok(professional.includes("disabled={editState.dirty || editingLocked || hasPendingFields || !onPublish"));
});


test("Professional Editing locks document controls until save and publish requests finish", () => {
  assert.ok(professional.includes("const requestInFlight = saving || publishing"));
  assert.ok(professional.includes("disabled={editingLocked}"));
  assert.ok(professional.includes("onClick={onExit} disabled={requestInFlight}"));
  assert.ok(professional.includes("const editingLocked = requestInFlight || Boolean(editState?.conflict)"));
});


test("Professional canvas selection follows registered section roots and prevents preview link navigation", () => {
  assert.match(professional, /const handleCanvasClick = \(event\) =>/);
  assert.ok(professional.includes("target?.closest?.('[id^=\"sec_\"]')"));
  assert.match(professional, /sections\.some\(\(section\) => section\.id === sectionId\)/);
  assert.match(professional, /onClickCapture=\{handleCanvasClick\}/);
  assert.match(professional, /data-professional-selected/);
  // Section selection remains functional without a decorative section outline.
  assert.doesNotMatch(professionalCss, /\[data-professional-selected="true"\]\s*\{[^}]*outline:/);
  assert.match(professionalCss, /\.professional-selection-frame\s*\{[^}]*outline:/);
  assert.match(professionalCss, /\.professional-selection-frame span\s*\{/);
});
