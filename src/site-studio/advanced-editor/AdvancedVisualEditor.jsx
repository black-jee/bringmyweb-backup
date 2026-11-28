import React, { useEffect, useMemo, useRef, useState } from "react";
import { isDraftRevisionConflict } from "../drafts/draft-service.js";
import { ArrowLeft, ArrowUp, ArrowDown, Check, ChevronDown, Eye, EyeOff, Lock, Unlock, GripVertical, Monitor, Smartphone, Tablet, ZoomIn, ZoomOut, ImagePlus, FolderPlus, Trash2 } from "lucide-react";
import { validateSiteDocument } from "../schema/validate-site-document.js";
import { readSchemaPath, resolveCollectionSelectionKey, resolveRenderedCollectionPath } from "./schema-path.js";
import { ensureAdvancedEditorState, moveSection, reorderSection, updateResponsiveSectionStyle, updateSectionEditorState, updateElementEditorState, resolveElementEditorState, reorderElementLayers, createElementGroup, renameElementGroup, deleteElementGroup, resolveElementGroups, updateSectionProperty, updateElementLayout, resolveElementLayout, hasResponsiveElementOverride, resetResponsiveElementLayout, sanitizeElementLayout } from "./document-model.js";
import { calculateAnchoredResizePosition, calculateGroupResizePreview } from "./group-resize.js";
import "./advanced-visual-editor.css";
import "../familiar-flow-editors.css";

const clone = (value) => JSON.parse(JSON.stringify(value));
const readPath = (value, path) => path.split(".").reduce((current, key) => {
  if (Array.isArray(current)) return key.startsWith("@") ? current.find((item) => item?.id === key.slice(1)) : current[Number(key)];
  return current?.[key];
}, value);
const viewportWidths = { desktop: "100%", tablet: "820px", mobile: "390px" };
const sectionDomId = (type) => "sec_" + (type === "enquiry_form" ? "enquiry" : type);
const collectionItemFields = (definition, selectedPath, renderedPaths = null) => {
  const match = /^props\.([A-Za-z][A-Za-z0-9_]*)\.@([A-Za-z0-9_-]{1,40})\.([A-Za-z][A-Za-z0-9_]*)$/.exec(selectedPath || "");
  if (!match) return [];
  const [, collectionName, itemId, selectedKey] = match;
  const collectionSchema = definition?.propsSchema?.properties?.[collectionName];
  if (collectionSchema?.type !== "array" || !collectionSchema.items || collectionSchema.items.type !== "object") return [];
  const properties = collectionSchema.items.properties || {};
  if (!Object.prototype.hasOwnProperty.call(properties, selectedKey)) return [];
  return Object.entries(properties).flatMap(([key, schema]) => {
    // IDs are structural identity; expose only fields the active renderer actually registers.
    if (key === "id" || !schema || !["string", "number", "integer", "boolean"].includes(schema.type)) return [];
    const path = "props." + collectionName + ".@" + itemId + "." + key;
    if (renderedPaths && !renderedPaths.includes(path)) return [];
    const control = schema.type === "boolean" ? "toggle"
      : schema.type === "number" || schema.type === "integer" ? "number"
      : /assetId|image/i.test(key) ? "image-asset"
      : /description|quote|body|caption/i.test(key) ? "textarea" : "text";
    return [{ id: "item_" + key, label: key.replace(/([A-Z])/g, " $1").replace(/_/g, " "), path, control }];
  });
};


const collectionItemDefaults = (schema, id) => {
  const properties = schema?.items?.properties || {};
  return Object.fromEntries(Object.entries(properties).map(([key, definition]) => {
    if (key === "id") return [key, id];
    if (definition?.type === "boolean") return [key, false];
    if (definition?.type === "number" || definition?.type === "integer") return [key, 0];
    if (definition?.type === "array") return [key, []];
    if (definition?.type === "object") return [key, {}];
    return [key, ""];
  }));
};
const makeCollectionItemId = () => {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") return "item_" + crypto.randomUUID().replace(/-/g, "").slice(0, 24);
  return "item_" + Date.now().toString(36) + Math.random().toString(36).slice(2, 10);
};
const selectedCollectionPath = (collectionName, itemId, key) => "props." + collectionName + ".@" + itemId + "." + key;
function collectionControl(field, section, definition, onChange, onSelectItem, disabled = false, assetUrls = {}, renderedPaths = []) {
  const value = readPath(section, field.path);
  const collectionName = field.path.split(".").at(-1);
  const schema = definition?.propsSchema?.properties?.[collectionName];
  if (!Array.isArray(value) || schema?.items?.type !== "object") return null;
  const maxItems = Number.isInteger(schema.maxItems) ? schema.maxItems : 12;
  const minItems = Number.isInteger(schema.minItems) ? schema.minItems : 0;
  const itemProperties = schema.items.properties || {};
  const editableKeys = Object.entries(itemProperties)
    .filter(([key, item]) => key !== "id" && !/assetId|image/i.test(key) && ["string", "number", "integer", "boolean"].includes(item?.type))
    .map(([key]) => key);
  const editableKey = resolveCollectionSelectionKey(editableKeys, null, (key) =>
    value.some((item) => renderedPaths.includes(selectedCollectionPath(collectionName, item.id, key)))
  );
  const assetKey = Object.keys(itemProperties).find((key) => /assetId|image/i.test(key));
  return <div className="av-collection-manager" key={field.id}>
    <div className="av-collection-manager__heading"><strong>{field.label || field.id.replace(/_/g, " ")}</strong><span>{value.length} / {maxItems}</span></div>
    <div className="av-collection-manager__items">
      {value.map((item, index) => {
        const itemEditableKey = resolveCollectionSelectionKey(editableKeys, editableKey, (key) =>
          renderedPaths.includes(selectedCollectionPath(collectionName, item.id, key))
        );
        const selected = itemEditableKey && selectedCollectionPath(collectionName, item.id, itemEditableKey);
        return <div className="av-collection-manager__item" key={item.id || index}>
          <button type="button" className="av-collection-manager__select" disabled={!selected || disabled} onClick={() => onSelectItem(selected)} title="Select item to edit its fields">
            {assetKey && item[assetKey] && assetUrls?.[item[assetKey]] && <img className="av-collection-manager__thumbnail" src={assetUrls[item[assetKey]]} alt="" loading="lazy" decoding="async" />}<span>{item.title || item.name || item.label || item.heading || item.body || item.caption || item.id || "Untitled item"}</span>
            <small>{selected ? "Select to edit fields" : "No editable fields"}</small>
          </button>
          <div className="av-collection-manager__actions">
            <button type="button" aria-label={"Move item " + (index + 1) + " up"} disabled={disabled || index === 0} onClick={() => onChange(field.path, value.map((entry, i) => i === index ? value[index - 1] : i === index - 1 ? value[index] : entry))}>↑</button>
            <button type="button" aria-label={"Move item " + (index + 1) + " down"} disabled={disabled || index === value.length - 1} onClick={() => onChange(field.path, value.map((entry, i) => i === index ? value[index + 1] : i === index + 1 ? value[index] : entry))}>↓</button>
            <button type="button" aria-label={"Remove item " + (index + 1)} disabled={disabled || value.length <= minItems} onClick={() => onChange(field.path, value.filter((_, i) => i !== index))}>×</button>
          </div>
        </div>;
      })}
      {!value.length && <p className="av-collection-manager__empty">No items yet. Add your first item to get started.</p>}
    </div>
    <button type="button" className="av-collection-manager__add" disabled={disabled || value.length >= maxItems} onClick={() => {
      const id = makeCollectionItemId();
      onChange(field.path, [...value, collectionItemDefaults(schema, id)]);
      if (editableKey) onSelectItem(selectedCollectionPath(collectionName, id, editableKey));
    }}>+ Add item</button>
    <small>Choose an item to edit its fields. Reorder or remove items here.</small>
  </div>;
}


function primitiveControl(field, section, onChange, onUpload, uploading, disabled = false, onInvalid = () => {}, assetUrls = {}) {
  const value = readPath(section, field.path);
  if (Array.isArray(value)) return <div className="av-field-note" key={field.id}>Use the collection manager to edit these items.</div>;
  if (value !== null && typeof value === "object") {
    return <div className="av-field-note" key={field.id}>{field.label || field.id}: structured object editing is not available for this field yet.</div>;
  }
  const label = field.label || field.id.replace(/_/g, " ");
  if (field.control === "toggle") return <label className="av-toggle" key={field.id}><span>{label}</span><input type="checkbox" checked={Boolean(value)} disabled={disabled} onChange={(event) => onChange(field.path, event.target.checked)} /></label>;
  if (field.control === "image-asset") return <div className="av-field av-asset-field" key={field.id}><span>{label}</span>{value && assetUrls?.[value] ? <img className="av-asset-preview" src={assetUrls[value]} alt={"Current " + label.toLowerCase()} loading="lazy" decoding="async" /> : <span className="av-asset-empty">{value ? "Current asset is saved; preview URL is not available in this session." : "No image selected yet."}</span>}<label className="av-upload-control"><ImagePlus size={16}/> {uploading ? "Uploading…" : value ? "Replace image" : "Upload image"}<input type="file" accept="image/jpeg,image/png,image/webp,image/avif" disabled={!onUpload || uploading || disabled} onChange={(event) => onUpload(field.path, event)}/></label></div>;
  if (field.control === "textarea") return <label className="av-field" key={field.id}><span>{label}</span><textarea rows="3" maxLength="1200" value={value ?? ""} disabled={disabled} onChange={(event) => onChange(field.path, event.target.value)} /></label>;
  return <label className="av-field" key={field.id}><span>{label}</span><input type={field.control === "number" ? "number" : "text"} value={value ?? ""} maxLength={field.control === "number" ? undefined : 500} disabled={disabled} onChange={(event) => onChange(field.path, field.control === "number" ? Number(event.target.value) : event.target.value)} /></label>;
}

export default function AdvancedVisualEditor({
  initialDocument, manifest, Renderer, templateName = "Website", initialAssetUrls = {},
  onUploadImage, onSave, onPublish, onExit, onDirtyChange
}) {
  const [document, setDocument] = useState(() => ensureAdvancedEditorState(initialDocument));
  const [past, setPast] = useState([]);
  const [future, setFuture] = useState([]);
  const [savedSnapshot, setSavedSnapshot] = useState(() => JSON.stringify(ensureAdvancedEditorState(initialDocument)));
  const [assetUrls, setAssetUrls] = useState(() => ({ ...initialAssetUrls }));
  const [selectedSectionId, setSelectedSectionId] = useState(null);
  const [selectedElementPath, setSelectedElementPath] = useState(null);
  const [viewport, setViewport] = useState("desktop");
  const [zoom, setZoom] = useState(100);
  const [moveMode, setMoveMode] = useState(false);
  const [lockAspectRatio, setLockAspectRatio] = useState(true);
  const [transformBox, setTransformBox] = useState(null);
  const [alignmentGuides, setAlignmentGuides] = useState([]);
  const [elementLayers, setElementLayers] = useState([]);
  const [selectedElementPaths, setSelectedElementPaths] = useState([]);
  const [newElementGroupName, setNewElementGroupName] = useState("");
  const transformSessionRef = useRef(null);
  const dragSessionRef = useRef(null);
  const historyTransactionRef = useRef(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [uploading, setUploading] = useState(false);
  const canvasRef = useRef(null);
  const beginHistoryTransaction = () => {
    if (!historyTransactionRef.current) historyTransactionRef.current = { committed: false, initialDocument: document };
  };
  const endHistoryTransaction = () => {
    const transaction = historyTransactionRef.current;
    historyTransactionRef.current = null;
    const finalDocument = transaction?.currentDocument || transaction?.initialDocument;
    if (transaction?.committed && JSON.stringify(transaction.initialDocument) === JSON.stringify(finalDocument)) {
      setPast((items) => JSON.stringify(items[items.length - 1]) === JSON.stringify(transaction.initialDocument) ? items.slice(0, -1) : items);
    }
  };
  const commitDocument = (updater) => {
    if (saving) return;
    const next = typeof updater === "function" ? updater(document) : updater;
    if (JSON.stringify(next) === JSON.stringify(document)) return;
    const transaction = historyTransactionRef.current;
    if (!transaction || !transaction.committed) {
      setPast((items) => [...items.slice(-49), document]);
      if (transaction) transaction.committed = true;
    }
    if (transaction) transaction.currentDocument = next;
    setFuture([]);
    setDocument(next);
    setNotice("");
  };
  const undo = () => {
    if (saving || !past.length) return;
    const previous = past[past.length - 1];
    setPast((items) => items.slice(0, -1));
    setFuture((items) => [document, ...items].slice(0, 50));
    setDocument(previous);
    setNotice("");
  };
  const redo = () => {
    if (saving || !future.length) return;
    const next = future[0];
    setFuture((items) => items.slice(1));
    setPast((items) => [...items.slice(-49), document]);
    setDocument(next);
    setNotice("");
  };
  const dirty = JSON.stringify(document) !== savedSnapshot;
  const issues = useMemo(() => validateSiteDocument(document, manifest), [document, manifest]);
  const selectedSection = document.sections.find((section) => section.id === selectedSectionId) || null;
  const selectedDefinition = selectedSection ? manifest.sections.find((section) => section.type === selectedSection.type) : null;
  const selectedSectionIndex = selectedSection ? document.sections.findIndex((section) => section.id === selectedSection.id) : -1;
  const selectedEditorState = selectedSection ? document.metadata?.advancedEditor?.elements?.[selectedSection.id] : null;
  const selectedElementLayout = selectedElementPath ? sanitizeElementLayout(resolveElementLayout(selectedEditorState, selectedElementPath, viewport)) : {};
  const getElementState = (path) => resolveElementEditorState(selectedEditorState, path);
  const isElementLocked = (path) => selectedEditorState?.locked === true || getElementState(path).locked;
  const isElementVisible = (path) => getElementState(path).visible;
  const elementGroups = resolveElementGroups(selectedEditorState);
  const renderDocument = useMemo(() => ({
    ...document,
    sections: document.sections.filter((section) => document.metadata?.advancedEditor?.elements?.[section.id]?.visible !== false)
  }), [document]);

  const itemFields = selectedDefinition ? collectionItemFields(selectedDefinition, selectedElementPath, elementLayers.map((item) => item.path)) : [];
  const inspectorFields = selectedDefinition ? [
    ...selectedDefinition.editor.filter((field) => {
      const value = readPath(selectedSection, field.path);
      return Array.isArray(value) || value === null || typeof value !== "object";
    }),
    ...itemFields
  ] : [];

  useEffect(() => { onDirtyChange?.(dirty); }, [dirty, onDirtyChange]);
  useEffect(() => {
    const root = canvasRef.current;
    if (!root) return;
    root.querySelectorAll("[data-av-selected], [data-av-multi-selected]").forEach((node) => {
      node.removeAttribute("data-av-selected");
      node.removeAttribute("data-av-multi-selected");
    });
    if (!selectedSection) return;
    const sectionRoot = root.querySelector("#" + CSS.escape(sectionDomId(selectedSection.type)));
    if (!sectionRoot) return;
    const selectedElement = selectedElementPath
      ? sectionRoot.querySelector('[data-av-path="' + CSS.escape(selectedElementPath) + '"]')
      : null;
    (selectedElement || sectionRoot).setAttribute("data-av-selected", "true");
    selectedElementPaths.forEach((path) => {
      const node = sectionRoot.querySelector('[data-av-path="' + CSS.escape(path) + '"]');
      if (node) node.setAttribute("data-av-multi-selected", "true");
    });
  }, [selectedSection, selectedElementPath, selectedElementPaths, document, viewport]);


  useEffect(() => {
    const root = canvasRef.current;
    if (!root) return;
    for (const section of document.sections) {
      const node = root.querySelector("#" + CSS.escape(sectionDomId(section.type)));
      if (!node) continue;
      const responsive = document.metadata?.advancedEditor?.elements?.[section.id]?.responsive?.[viewport] || {};
      const css = node.style;
      const properties = { width: "width", minHeight: "minHeight", padding: "padding", gap: "gap", align: "alignItems", justify: "justifyContent" };
      for (const [key, property] of Object.entries(properties)) {
        if (responsive[key] === undefined || responsive[key] === "") css.removeProperty(property.replace(/[A-Z]/g, (letter) => "-" + letter.toLowerCase()));
        else css[property] = typeof responsive[key] === "number" && ["width", "minHeight", "padding", "gap"].includes(key) ? responsive[key] + "px" : String(responsive[key]);
      }
      const columns = responsive.columns;
      const grids = node.querySelectorAll(".ss-card-grid,.ss-highlights,.ss-gallery-grid,.solstice-menu-grid,.solstice-gallery-grid,.solstice-review-grid,.solstice-stats");
      grids.forEach((grid) => { grid.style.gridTemplateColumns = columns ? "repeat(" + Math.max(1, Math.min(4, Number(columns))) + ", minmax(0, 1fr))" : ""; });
    }
  }, [document, viewport]);


  useEffect(() => {
    const root = canvasRef.current;
    if (!root) return;
    root.querySelectorAll("[data-av-path]").forEach((node) => {
      const sectionNode = node.closest("[id^='sec_']");
      const domType = sectionNode?.id.slice(4);
      const sectionType = domType === "enquiry" ? "enquiry_form" : domType;
      const section = document.sections.find((item) => item.type === sectionType);
      const sectionEditorState = section ? document.metadata?.advancedEditor?.elements?.[section.id] : null;
      const elementPath = node.getAttribute("data-av-path");
      const elementState = resolveElementEditorState(sectionEditorState, elementPath);
      node.toggleAttribute("data-av-hidden-by-editor", !elementState.visible);
      const savedLayerOrder = sectionEditorState?.elementStates?.[elementPath]?.order;
      if (Number.isInteger(savedLayerOrder)) node.style.zIndex = String(savedLayerOrder);
      else node.style.zIndex = "";
      const layout = sanitizeElementLayout(section ? resolveElementLayout(sectionEditorState, elementPath, viewport) : {});
      const hasLayout = Boolean(layout.x || layout.y || layout.rotation || layout.width || layout.height);
      const needsPositioning = Number.isInteger(savedLayerOrder) || hasLayout;
      if (needsPositioning) {
        if (!node.hasAttribute("data-av-base-position")) node.dataset.avBasePosition = node.style.position;
        if (getComputedStyle(node).position === "static") node.style.position = "relative";
      } else if (node.hasAttribute("data-av-base-position")) {
        node.style.position = node.dataset.avBasePosition || "";
        delete node.dataset.avBasePosition;
      }
      node.style.translate = (Number(layout.x) || 0) + "px " + (Number(layout.y) || 0) + "px";
      node.style.rotate = (Number(layout.rotation) || 0) + "deg";
      const inlineSizedTags = ["SPAN","A","STRONG","EM","SMALL","B","I","LABEL","ABBR","CITE","CODE"];
      const needsInlineSizing = inlineSizedTags.includes(node.tagName) && (layout.width > 0 || layout.height > 0);
      if (needsInlineSizing) {
        if (!node.hasAttribute("data-av-base-display")) {
          node.dataset.avBaseDisplay = getComputedStyle(node).display;
          node.dataset.avBaseInlineDisplay = node.style.display;
        }
        node.style.display = "inline-block";
      } else if (node.hasAttribute("data-av-base-display")) {
        node.style.display = node.dataset.avBaseInlineDisplay || "";
        delete node.dataset.avBaseDisplay;
        delete node.dataset.avBaseInlineDisplay;
      }
      node.style.width = layout.width ? layout.width + "px" : "";
      node.style.height = layout.height ? layout.height + "px" : "";

    });
  }, [document, viewport]);

  useEffect(() => {
    const root = canvasRef.current;
    if (!root || !selectedSection || !selectedElementPath) { setTransformBox(null); return; }
    const sectionRoot = root.querySelector("#" + CSS.escape(sectionDomId(selectedSection.type)));
    if (!sectionRoot) { setTransformBox(null); return; }
    const measure = () => {
      const scale = zoom / 100, rootRect = root.getBoundingClientRect();
      const measuredPaths = selectedElementPaths.length > 1 ? selectedElementPaths : [selectedElementPath];
      if (measuredPaths.some((path) => !isElementVisible(path))) { setTransformBox(null); return; }
      if (selectedElementPaths.length > 1) {
        const rects = selectedElementPaths.map((path) => sectionRoot.querySelector('[data-av-path="' + CSS.escape(path) + '"]')?.getBoundingClientRect()).filter(Boolean);
        if (!rects.length) { setTransformBox(null); return; }
        const bounds = rects.reduce((box, rect) => ({left:Math.min(box.left,rect.left),right:Math.max(box.right,rect.right),top:Math.min(box.top,rect.top),bottom:Math.max(box.bottom,rect.bottom)}), {left:Infinity,right:-Infinity,top:Infinity,bottom:-Infinity});
        setTransformBox({left:(bounds.left-rootRect.left)/scale,top:(bounds.top-rootRect.top)/scale,width:(bounds.right-bounds.left)/scale,height:(bounds.bottom-bounds.top)/scale,rotation:0,isGroup:true});
        return;
      }
      const node = sectionRoot.querySelector('[data-av-path="' + CSS.escape(selectedElementPath) + '"]');
      if (!node) { setTransformBox(null); return; }
      const rect = node.getBoundingClientRect();
      const section = document.sections.find((item) => item.type === (sectionRoot.id.slice(4) === "enquiry" ? "enquiry_form" : sectionRoot.id.slice(4)));
      const layout = sanitizeElementLayout(section ? resolveElementLayout(document.metadata?.advancedEditor?.elements?.[section.id], selectedElementPath, viewport) : {});
      const width = node.offsetWidth || rect.width / scale, height = node.offsetHeight || rect.height / scale;
      const centerX = (rect.left + rect.right) / 2, centerY = (rect.top + rect.bottom) / 2;
      setTransformBox({left:(centerX-rootRect.left)/scale-width/2,top:(centerY-rootRect.top)/scale-height/2,width,height,rotation:Number(layout.rotation)||0,isGroup:false});
    };
    measure(); window.addEventListener("resize", measure); root.addEventListener("scroll", measure, true);
    const resizeObserver = typeof ResizeObserver !== "undefined" ? new ResizeObserver(measure) : null;
    resizeObserver?.observe(root);
    resizeObserver?.observe(sectionRoot);
    const observedPaths = selectedElementPaths.length > 1 ? selectedElementPaths : [selectedElementPath];
    observedPaths.forEach((path) => {
      const node = sectionRoot.querySelector('[data-av-path="' + CSS.escape(path) + '"]');
      if (node) resizeObserver?.observe(node);
    });
    return () => { window.removeEventListener("resize", measure); root.removeEventListener("scroll", measure, true); resizeObserver?.disconnect(); };
  }, [selectedSection, selectedElementPath, selectedElementPaths, document, viewport, zoom]);

  useEffect(() => {
    const root=canvasRef.current;
    if(!root||!selectedSection){setElementLayers([]);setSelectedElementPaths([]);setSelectedElementPath(null);return;}
    const sectionRoot=root.querySelector("#"+CSS.escape(sectionDomId(selectedSection.type)));
    if(!sectionRoot){setElementLayers([]);setSelectedElementPaths([]);setSelectedElementPath(null);return;}
    const seen=new Set();
    const rows=Array.from(sectionRoot.querySelectorAll("[data-av-path]")).flatMap((node,domIndex)=>{
      const path=node.getAttribute("data-av-path");if(!path||seen.has(path))return[];seen.add(path);
      const label=(node.getAttribute("aria-label")||node.textContent||node.getAttribute("alt")||path.split(".").slice(-1)[0]).trim().replace(/\s+/g," ").slice(0,64);
      const order=document.metadata?.advancedEditor?.elements?.[selectedSection.id]?.elementStates?.[path]?.order;
      return[{path,label:label||path,tag:node.tagName.toLowerCase(),order:Number.isInteger(order)?order:null,domIndex}];
    });
    if(rows.some((row)=>row.order!==null)) rows.sort((a,b)=>(b.order??-1)-(a.order??-1)||a.domIndex-b.domIndex);
    setElementLayers(rows.map(({path,label,tag})=>({path,label,tag})));
    setSelectedElementPaths((current)=>current.filter((path)=>seen.has(path)));
    setSelectedElementPath((current) => resolveRenderedCollectionPath(current, rows.map((row) => row.path)));
  },[selectedSection,document,viewport]);

  const beginTransform = (event, kind) => {
    if (saving || !selectedElementPath || selectedEditorState?.locked === true || event.button !== 0) return;
    const transformPaths = selectedElementPaths.length > 1 ? selectedElementPaths : [selectedElementPath];
    if (transformPaths.some((path) => isElementLocked(path) || !isElementVisible(path))) return;
    const sectionRoot = canvasRef.current?.querySelector("#" + CSS.escape(sectionDomId(selectedSection.type)));
    if (!sectionRoot) return;
    event.preventDefault(); event.stopPropagation();
    const scale = zoom / 100;
    if (selectedElementPaths.length > 1) {
      if (kind === "rotate") return;
      const entries = selectedElementPaths.map((path) => {
        const element = sectionRoot.querySelector('[data-av-path="' + CSS.escape(path) + '"]');
        if (!element) return null;
        const rect = element.getBoundingClientRect();
        const layout = sanitizeElementLayout(resolveElementLayout(selectedEditorState, path, viewport));
        return {
          path, element, rect,
          baseX: layout.x, baseY: layout.y, baseRotation: layout.rotation,
          baseWidth: element.offsetWidth || rect.width / scale,
          baseHeight: element.offsetHeight || rect.height / scale,
          originalStyle: { width: element.style.width, height: element.style.height, display: element.style.display, translate: element.style.translate, rotate: element.style.rotate, position: element.style.position }, originalBaseDisplay: element.getAttribute("data-av-base-display"), originalBaseInlineDisplay: element.getAttribute("data-av-base-inline-display")
        };
      }).filter(Boolean);
      if (entries.length !== selectedElementPaths.length || entries.length < 2) return;
      const bounds = entries.reduce((box, entry) => ({
        left: Math.min(box.left, entry.rect.left), right: Math.max(box.right, entry.rect.right),
        top: Math.min(box.top, entry.rect.top), bottom: Math.max(box.bottom, entry.rect.bottom)
      }), { left: Infinity, right: -Infinity, top: Infinity, bottom: -Infinity });
      transformSessionRef.current = { pointerId: event.pointerId, kind: "group", handle: kind, entries, bounds, sectionId: selectedSection.id, viewport, startX: event.clientX, startY: event.clientY };
      event.currentTarget.setPointerCapture?.(event.pointerId);
      return;
    }
    const element = sectionRoot.querySelector('[data-av-path="' + CSS.escape(selectedElementPath) + '"]');
    if (!element) return;
    const rect = element.getBoundingClientRect();
    const centerX=rect.left+rect.width/2, centerY=rect.top+rect.height/2;
    const baseWidth=element.offsetWidth||rect.width/scale, baseHeight=element.offsetHeight||rect.height/scale;
    transformSessionRef.current = { pointerId:event.pointerId, kind, element, sectionId:selectedSection.id, path:selectedElementPath, viewport, startX:event.clientX, startY:event.clientY, centerX, centerY, startAngle:Math.atan2(event.clientY-centerY,event.clientX-centerX)*180/Math.PI, baseRotation:Number(selectedElementLayout.rotation)||0, baseWidth, baseHeight, aspectRatio:baseWidth/Math.max(1,baseHeight), lockAspectRatio, baseX:Number(selectedElementLayout.x)||0, baseY:Number(selectedElementLayout.y)||0, originalStyle:{width:element.style.width,height:element.style.height,display:element.style.display,translate:element.style.translate,rotate:element.style.rotate,position:element.style.position},originalBaseDisplay:element.getAttribute("data-av-base-display"),originalBaseInlineDisplay:element.getAttribute("data-av-base-inline-display") };
    event.currentTarget.setPointerCapture?.(event.pointerId);
  };
  const moveTransform = (event) => {
    const drag=transformSessionRef.current; if(!drag||drag.pointerId!==event.pointerId)return;
    const scale=zoom/100;
    if (drag.kind === "group") {
      const result = calculateGroupResizePreview({
        entries: drag.entries,
        bounds: drag.bounds,
        handle: drag.handle,
        startX: drag.startX,
        startY: drag.startY,
        clientX: event.clientX,
        clientY: event.clientY,
        zoomScale: scale
      });
      if (!result) return;
      drag.previewEntries = result.previewEntries;
      drag.entries.forEach((entry, index) => {
        const preview = result.previewEntries[index];
        const inlineTags = ["SPAN","A","STRONG","EM","SMALL","B","I","LABEL","ABBR","CITE","CODE"];
        if (inlineTags.includes(entry.element.tagName)) {
          if (!entry.element.hasAttribute("data-av-base-display")) {
            entry.element.dataset.avBaseDisplay = getComputedStyle(entry.element).display;
            entry.element.dataset.avBaseInlineDisplay = entry.originalStyle.display;
          }
          entry.element.style.display = "inline-block";
        }
        entry.element.style.width = preview.width + "px";
        entry.element.style.height = preview.height + "px";
        entry.element.style.translate = preview.x + "px " + preview.y + "px";
      });
    } else if(drag.kind==="rotate"){const angle=Math.atan2(event.clientY-drag.centerY,event.clientX-drag.centerX)*180/Math.PI;const delta=((angle-drag.startAngle+540)%360)-180;drag.previewRotation=Math.max(-180,Math.min(180,Math.round(drag.baseRotation+delta)));drag.element.style.rotate=drag.previewRotation+"deg";}
    else {const hasHorizontal=drag.kind.includes("e")||drag.kind.includes("w"),hasVertical=drag.kind.includes("n")||drag.kind.includes("s"),directionX=drag.kind.includes("w")?-1:1,directionY=drag.kind.includes("n")?-1:1,screenDeltaX=(event.clientX-drag.startX)/scale,screenDeltaY=(event.clientY-drag.startY)/scale,rotationRadians=drag.baseRotation*Math.PI/180,deltaX=screenDeltaX*Math.cos(rotationRadians)+screenDeltaY*Math.sin(rotationRadians),deltaY=-screenDeltaX*Math.sin(rotationRadians)+screenDeltaY*Math.cos(rotationRadians);const rawWidth=hasHorizontal?drag.baseWidth+deltaX*directionX:drag.baseWidth,rawHeight=hasVertical?drag.baseHeight+deltaY*directionY:drag.baseHeight;let width,height;if(drag.lockAspectRatio&&(hasHorizontal||hasVertical)){const scaleX=rawWidth/Math.max(1,drag.baseWidth),scaleY=rawHeight/Math.max(1,drag.baseHeight);const factor=hasHorizontal&&hasVertical?(Math.abs(scaleX-1)>=Math.abs(scaleY-1)?scaleX:scaleY):hasHorizontal?scaleX:scaleY;const minFactor=Math.max(40/drag.baseWidth,24/drag.baseHeight),maxFactor=Math.min(2000/drag.baseWidth,2000/drag.baseHeight),boundedFactor=Math.max(minFactor,Math.min(maxFactor,factor));width=Math.round(drag.baseWidth*boundedFactor);height=Math.round(drag.baseHeight*boundedFactor);}else{width=Math.max(40,Math.min(2000,Math.round(rawWidth)));height=Math.max(24,Math.min(2000,Math.round(rawHeight)));}drag.previewWidth=width;drag.previewHeight=height;const anchoredPosition=calculateAnchoredResizePosition({baseX:drag.baseX,baseY:drag.baseY,baseWidth:drag.baseWidth,baseHeight:drag.baseHeight,width,height,rotation:drag.baseRotation,handle:drag.kind});drag.previewX=anchoredPosition?.x??drag.baseX;drag.previewY=anchoredPosition?.y??drag.baseY;if(["SPAN","A","STRONG","EM","SMALL","B","I","LABEL","ABBR","CITE","CODE"].includes(drag.element.tagName)){if(!drag.element.hasAttribute("data-av-base-display")){drag.element.dataset.avBaseDisplay=getComputedStyle(drag.element).display;drag.element.dataset.avBaseInlineDisplay=drag.originalStyle.display;}drag.element.style.display="inline-block";}drag.element.style.width=width+"px";drag.element.style.height=height+"px";drag.element.style.translate=drag.previewX+"px "+drag.previewY+"px";}
  };
  const finishTransform = (event) => {
    const drag=transformSessionRef.current;if(!drag||(event?.pointerId!==undefined&&drag.pointerId!==event.pointerId))return;
    transformSessionRef.current=null;
    if (drag.kind === "group") {
      if (drag.previewEntries?.length === drag.entries.length) {
        commitDocument((current) => drag.previewEntries.reduce((next, entry) =>
          updateElementLayout(next, drag.sectionId, entry.path, {
            x: entry.x, y: entry.y, width: entry.width, height: entry.height
          }, drag.viewport), current));
      }
    } else {
      const patch=drag.kind==="rotate"?(Number.isFinite(drag.previewRotation)?{rotation:drag.previewRotation}:null):(Number.isFinite(drag.previewWidth)?{width:drag.previewWidth,height:drag.previewHeight,x:drag.previewX,y:drag.previewY}:null);
      if(patch)commitDocument((current)=>updateElementLayout(current,drag.sectionId,drag.path,patch,drag.viewport));
    }
    setAlignmentGuides([]);
  };
  const cancelTransform = (event) => {
    const drag=transformSessionRef.current;
    if(!drag||(event?.pointerId!==undefined&&drag.pointerId!==event.pointerId))return;
    transformSessionRef.current=null;
    const entries = drag.kind === "group" ? drag.entries : [{ element: drag.element, originalStyle: drag.originalStyle }];
    entries.forEach((entry) => {
      Object.assign(entry.element.style, entry.originalStyle);
      if (entry.originalBaseDisplay === null) delete entry.element.dataset.avBaseDisplay;
      else entry.element.setAttribute("data-av-base-display", entry.originalBaseDisplay);
      if (entry.originalBaseInlineDisplay === null) delete entry.element.dataset.avBaseInlineDisplay;
      else entry.element.setAttribute("data-av-base-inline-display", entry.originalBaseInlineDisplay);
    });
    setAlignmentGuides([]);
  };

  const beginElementMove = (event) => {
    if (saving || !moveMode || !selectedElementPath || selectedEditorState?.locked === true || event.button !== 0) return;
    const movePaths = selectedElementPaths.length > 1 && selectedElementPaths.includes(selectedElementPath) ? selectedElementPaths : [selectedElementPath];
    if (movePaths.some((path) => isElementLocked(path) || !isElementVisible(path))) return;
    const target = event.target.closest("[data-av-path]");
    const targetPath=target?.getAttribute("data-av-path");
    const paths=selectedElementPaths.length>1&&selectedElementPaths.includes(selectedElementPath)?selectedElementPaths:[selectedElementPath];
    if(!target||!paths.includes(targetPath))return;
    event.preventDefault();event.stopPropagation();
    const sectionRoot=canvasRef.current?.querySelector("#"+CSS.escape(sectionDomId(selectedSection.type)));
    const entries=paths.map((path)=>{const node=sectionRoot?.querySelector('[data-av-path="'+CSS.escape(path)+'"]');const layout=resolveElementLayout(selectedEditorState,path,viewport);return node?{target:node,path,baseX:Number(layout.x)||0,baseY:Number(layout.y)||0,rect:node.getBoundingClientRect(),originalTranslate:node.style.translate}:null;}).filter(Boolean);
    if(!entries.length)return;
    const active=entries.find((entry)=>entry.path===selectedElementPath)||entries[0];
    const selectedPaths=new Set(entries.map((entry)=>entry.path));
    const referenceRects=Array.from(sectionRoot.querySelectorAll("[data-av-path]"))
      .filter((node)=>!selectedPaths.has(node.getAttribute("data-av-path")) && node.getAttribute("data-av-hidden-by-editor") !== "true")
      .map((node)=>{const rect=node.getBoundingClientRect();return {left:rect.left,right:rect.right,top:rect.top,bottom:rect.bottom};});
    const groupBounds=entries.reduce((bounds,entry)=>({left:Math.min(bounds.left,entry.rect.left),right:Math.max(bounds.right,entry.rect.right),top:Math.min(bounds.top,entry.rect.top),bottom:Math.max(bounds.bottom,entry.rect.bottom)}),{left:Infinity,right:-Infinity,top:Infinity,bottom:-Infinity});
    const sectionRect=sectionRoot.getBoundingClientRect();
    dragSessionRef.current={entries,pointerId:event.pointerId,sectionId:selectedSection.id,viewport,startX:event.clientX,startY:event.clientY,baseRect:groupBounds,sectionRect:{left:sectionRect.left,right:sectionRect.right,top:sectionRect.top,bottom:sectionRect.bottom},referenceRects};
    event.currentTarget.setPointerCapture?.(event.pointerId);
  };

  const moveSelectedElement = (event) => {
    const drag = dragSessionRef.current;
    if (!drag || drag.pointerId !== event.pointerId) return;
    event.preventDefault();
    const scale = zoom / 100;
    const rawDx=(event.clientX-drag.startX)/scale,rawDy=(event.clientY-drag.startY)/scale;
    const proposed={left:drag.baseRect.left+rawDx*scale,right:drag.baseRect.right+rawDx*scale,top:drag.baseRect.top+rawDy*scale,bottom:drag.baseRect.bottom+rawDy*scale};
    const centerX=(proposed.left+proposed.right)/2,centerY=(proposed.top+proposed.bottom)/2;
    const xFeatures=[proposed.left,centerX,proposed.right],yFeatures=[proposed.top,centerY,proposed.bottom];
    const sectionX=[drag.sectionRect.left,(drag.sectionRect.left+drag.sectionRect.right)/2,drag.sectionRect.right];
    const sectionY=[drag.sectionRect.top,(drag.sectionRect.top+drag.sectionRect.bottom)/2,drag.sectionRect.bottom];
    const peerX=drag.referenceRects.flatMap((rect)=>[rect.left,(rect.left+rect.right)/2,rect.right]);
    const peerY=drag.referenceRects.flatMap((rect)=>[rect.top,(rect.top+rect.bottom)/2,rect.bottom]);
    const nearest=(features,targets)=>{
      let best=null;
      for(const source of features)for(const target of targets){const delta=target-source,distance=Math.abs(delta);if(distance<=8*scale&&(!best||distance<best.distance))best={target,delta,distance};}
      return best;
    };
    const snapX=nearest(xFeatures,[...sectionX,...peerX]);
    const snapY=nearest(yFeatures,[...sectionY,...peerY]);
    const equalGapSnap=(axis)=>{
      const horizontal=axis==="x";
      const start=horizontal?"left":"top",end=horizontal?"right":"bottom";
      const crossStart=horizontal?"top":"left",crossEnd=horizontal?"bottom":"right";
      const movingStart=proposed[start],movingEnd=proposed[end];
      const movingCrossStart=proposed[crossStart],movingCrossEnd=proposed[crossEnd];
      const peers=drag.referenceRects.filter((rect)=>rect[crossEnd]>movingCrossStart&&rect[crossStart]<movingCrossEnd).sort((a,b)=>a[start]-b[start]);
      let best=null;
      for(let index=0;index<peers.length-1;index++){
        const before=peers[index],after=peers[index+1];
        if(before[end]>movingStart||after[start]<movingEnd)continue;
        const gap=after[start]-before[end];
        const desiredDelta=(gap-(movingEnd-movingStart))/2-(movingStart-before[end]);
        const distance=Math.abs(desiredDelta);
        if(distance<=8*scale&&(!best||distance<best.distance))best={delta:desiredDelta,distance};
      }
      return best;
    };
    const equalX=equalGapSnap("x"),equalY=equalGapSnap("y");
    const useEqualX=equalX&&(!snapX||equalX.distance<snapX.distance);
    const useEqualY=equalY&&(!snapY||equalY.distance<snapY.distance);
    const dx=useEqualX?Math.round((rawDx+equalX.delta/scale)*100)/100:snapX?Math.round((rawDx+snapX.delta/scale)*100)/100:Math.round(rawDx);
    const dy=useEqualY?Math.round((rawDy+equalY.delta/scale)*100)/100:snapY?Math.round((rawDy+snapY.delta/scale)*100)/100:Math.round(rawDy);
    drag.entries.forEach((entry)=>{entry.previewX=Math.max(-2000,Math.min(2000,entry.baseX+dx));entry.previewY=Math.max(-2000,Math.min(2000,entry.baseY+dy));entry.target.style.translate=entry.previewX+"px "+entry.previewY+"px";});
    const rootRect=canvasRef.current.getBoundingClientRect();
    const guides=[];
    if(useEqualX)guides.push({axis:"vertical",offset:((proposed.left+proposed.right)/2+equalX.delta-rootRect.left)/scale,kind:"spacing"});
    else if(snapX)guides.push({axis:"vertical",offset:(snapX.target-rootRect.left)/scale});
    if(useEqualY)guides.push({axis:"horizontal",offset:((proposed.top+proposed.bottom)/2+equalY.delta-rootRect.top)/scale,kind:"spacing"});
    else if(snapY)guides.push({axis:"horizontal",offset:(snapY.target-rootRect.top)/scale});
    setAlignmentGuides(guides);
  };


  const alignSelectedElement = (axis, position) => {
    if (!selectedSection || !selectedElementPath || selectedEditorState?.locked === true) return;
    const root = canvasRef.current;
    const sectionRoot = root?.querySelector("#" + CSS.escape(sectionDomId(selectedSection.type)));
    const element = sectionRoot?.querySelector('[data-av-path="' + CSS.escape(selectedElementPath) + '"]');
    if (!element || !sectionRoot) return;
    const elementRect = element.getBoundingClientRect();
    const sectionRect = sectionRoot.getBoundingClientRect();
    const currentX = Number(selectedElementLayout.x) || 0;
    const currentY = Number(selectedElementLayout.y) || 0;
    const scale = zoom / 100;
    let x = currentX, y = currentY;
    if (axis === "horizontal") {
      const delta = position === "left" ? sectionRect.left - elementRect.left
        : position === "right" ? sectionRect.right - elementRect.right
        : (sectionRect.left + sectionRect.right - elementRect.left - elementRect.right) / 2;
      x = Math.round(currentX + delta / scale);
    } else {
      const delta = position === "top" ? sectionRect.top - elementRect.top
        : position === "bottom" ? sectionRect.bottom - elementRect.bottom
        : (sectionRect.top + sectionRect.bottom - elementRect.top - elementRect.bottom) / 2;
      y = Math.round(currentY + delta / scale);
    }
    commitDocument((current) => updateElementLayout(current, selectedSection.id, selectedElementPath, {
      x: Math.max(-2000, Math.min(2000, x)), y: Math.max(-2000, Math.min(2000, y))
    }, viewport));
  };

  const finishElementMove = (event) => {
    const drag = dragSessionRef.current;
    if (!drag || (event?.pointerId !== undefined && drag.pointerId !== event.pointerId)) return;
    dragSessionRef.current = null;
    if(drag.entries?.some((entry)=>Number.isFinite(entry.previewX)&&Number.isFinite(entry.previewY))){
      commitDocument((current)=>drag.entries.reduce((next,entry)=>Number.isFinite(entry.previewX)&&Number.isFinite(entry.previewY)?updateElementLayout(next,drag.sectionId,entry.path,{x:Math.round(entry.previewX),y:Math.round(entry.previewY)},drag.viewport):next,current));
    }
    setAlignmentGuides([]);
    setMoveMode(false);
  };
  const cancelElementMove = (event) => {
    const drag=dragSessionRef.current;
    if(!drag||(event?.pointerId!==undefined&&drag.pointerId!==event.pointerId))return;
    dragSessionRef.current=null;
    drag.entries.forEach((entry)=>{entry.target.style.translate=entry.originalTranslate;});
    setAlignmentGuides([]);
    setMoveMode(false);
  };

  const selectFromCanvas = (event) => {
    const element = event.target.closest("[data-av-path]");
    const target = element?.closest("[id^='sec_']") || event.target.closest("[id^='sec_']");
    if (!target || !canvasRef.current?.contains(target)) return;
    event.preventDefault();
    event.stopPropagation();
    const domType = target.id.slice(4);
    const sectionType = domType === "enquiry" ? "enquiry_form" : domType;
    const section = document.sections.find((item) => item.type === sectionType);
    if (section) {
      setSelectedSectionId(section.id);
      setSelectedElementPath(element?.getAttribute("data-av-path") || null);
      setSelectedElementPaths([]);
    }
  };

  const distributeSelectedElements = (axis) => {
    if (!selectedSection || selectedElementPaths.length < 3 || selectedEditorState?.locked === true || selectedElementPaths.some((path) => isElementLocked(path) || !isElementVisible(path))) return;
    const sectionRoot = canvasRef.current?.querySelector("#" + CSS.escape(sectionDomId(selectedSection.type)));
    if (!sectionRoot) return;
    const horizontal = axis === "horizontal";
    const startKey = horizontal ? "left" : "top";
    const endKey = horizontal ? "right" : "bottom";
    const layoutKey = horizontal ? "x" : "y";
    const scale = zoom / 100;
    const entries = selectedElementPaths.map((path) => {
      const node = sectionRoot.querySelector('[data-av-path="' + CSS.escape(path) + '"]');
      if (!node) return null;
      const rect = node.getBoundingClientRect();
      return { path, start: rect[startKey], end: rect[endKey], size: rect[endKey] - rect[startKey], current: Number(resolveElementLayout(selectedEditorState,path,viewport)[layoutKey]) || 0 };
    }).filter(Boolean).sort((a, b) => a.start - b.start);
    if (entries.length < 3) return;
    const totalSize = entries.reduce((sum, entry) => sum + entry.size, 0);
    const availableGap = (entries[entries.length - 1].end - entries[0].start - totalSize) / (entries.length - 1);
    if (!Number.isFinite(availableGap) || availableGap < 0) return;
    const patches = entries.map((entry, index) => {
      if (index === 0 || index === entries.length - 1) return null;
      const desiredStart = entries[0].start + entries.slice(0, index).reduce((sum, item) => sum + item.size + availableGap, 0);
      const delta = (desiredStart - entry.start) / scale;
      return { path: entry.path, value: Math.max(-2000, Math.min(2000, Math.round(entry.current + delta))) };
    }).filter(Boolean);
    if (!patches.length) return;
    commitDocument((current) => patches.reduce((next, patch) => updateElementLayout(next, selectedSection.id, patch.path, { [layoutKey]: patch.value }, viewport), current));
  };

  const selectCollectionElement = (requestedPath) => {
    const match = /^props\.([A-Za-z][A-Za-z0-9_]*)\.@([A-Za-z0-9_-]{1,40})\.([A-Za-z][A-Za-z0-9_]*)$/.exec(requestedPath || "");
    if (!match || !selectedSection || !selectedDefinition) { setSelectedElementPath(requestedPath); return; }
    const [, collectionName, itemId] = match;
    const collectionSchema = selectedDefinition.propsSchema?.properties?.[collectionName];
    const keys = Object.entries(collectionSchema?.items?.properties || {})
      .filter(([key, schema]) => key !== "id" && ["string", "number", "integer", "boolean"].includes(schema?.type))
      .map(([key]) => key);
    const sectionRoot = canvasRef.current?.querySelector("#" + CSS.escape(sectionDomId(selectedSection.type)));
    const preferredBySection = {
      about: { paragraphs: "body", stats: "value", highlights: "value" },
      menu: { items: "assetId" },
      gallery: { items: "assetId", images: "assetId" },
      services: { items: "title" },
      testimonials: { items: "quote" },
      contact_info: { businessHours: "days" },
      footer: { socialLinks: "title" }
    };
    const preferred = preferredBySection[selectedSection.type]?.[collectionName];
    const selectedKey = resolveCollectionSelectionKey(keys, preferred, (key) => {
      const path = "props." + collectionName + ".@" + itemId + "." + key;
      const node = sectionRoot?.querySelector('[data-av-path="' + CSS.escape(path) + '"]');
      return Boolean(node && !node.hidden && node.getClientRects().length > 0);
    });
    setSelectedElementPath(selectedKey ? "props." + collectionName + ".@" + itemId + "." + selectedKey : requestedPath);
  };

  const createNamedElementGroup = () => {
    if (!selectedSection || selectedEditorState?.locked === true || selectedElementPaths.length < 2) return;
    const name = newElementGroupName.trim();
    if (!name) return;
    const groupId = "group_" + Date.now().toString(36) + "_" + Math.random().toString(36).slice(2, 8);
    try {
      commitDocument((current) => createElementGroup(current, selectedSection.id, groupId, name, selectedElementPaths));
      setNewElementGroupName("");
    } catch (cause) {
      setError(cause.message || "Could not create this element group.");
    }
  };

  const applyNamedElementGroup = (group) => {
    const available = new Set(elementLayers.map((item) => item.path));
    const paths = group.paths.filter((path) => available.has(path));
    if (paths.length < 2) {
      setError("This saved group no longer has two available elements. Update or delete the group.");
      return;
    }
    setSelectedElementPaths(paths);
    setSelectedElementPath(paths[0]);
    setError("");
  };

  const updateProperty = (path, value) => {
    if (!selectedSection || selectedEditorState?.locked === true || isElementLocked(path) || (!selectedDefinition?.editor?.some((field) => field.path === path) && !itemFields.some((field) => field.path === path))) return;
    commitDocument((current) => updateSectionProperty(current, selectedSection.id, path, value));
  };

  const beginInlineEdit = (event) => {
    if (saving) return;
    const target = event.target.closest("[data-av-path]");
    if (!target || target.tagName === "IMG" || target.getAttribute("contenteditable") === "true") return;
    const path = target.getAttribute("data-av-path");
    const sectionNode = target.closest("[id^='sec_']");
    if (!sectionNode) return;
    const domType = sectionNode.id.slice(4);
    const sectionType = domType === "enquiry" ? "enquiry_form" : domType;
    const section = document.sections.find((item) => item.type === sectionType);
    const definition = manifest.sections.find((item) => item.type === sectionType);
    const field = definition?.editor?.find((item) => item.path === path) || collectionItemFields(definition, path).find((item) => item.path === path);
    if (!section || document.metadata?.advancedEditor?.elements?.[section.id]?.locked === true || resolveElementEditorState(document.metadata?.advancedEditor?.elements?.[section.id], path).locked || !field || field.control === "image-asset" || field.control === "toggle" || typeof readPath(section, path) !== "string") return;
    event.preventDefault();
    event.stopPropagation();
    setSelectedSectionId(section.id);
    setSelectedElementPath(path);
    setSelectedElementPaths([]);
    beginHistoryTransaction();
    target.setAttribute("data-av-original-text", target.textContent || "");
    target.setAttribute("data-av-inline-editing", "true");
    target.setAttribute("contenteditable", "true");
    target.setAttribute("spellcheck", "true");
    target.focus();
    const range = target.ownerDocument.createRange();
    range.selectNodeContents(target);
    const selection = target.ownerDocument.getSelection();
    selection?.removeAllRanges();
    selection?.addRange(range);
  };

  const finishInlineEdit = (event) => {
    const target = event.target.closest("[data-av-inline-editing='true']");
    if (!target) return;
    const path = target.getAttribute("data-av-path");
    const sectionNode = target.closest("[id^='sec_']");
    const domType = sectionNode?.id.slice(4);
    const sectionType = domType === "enquiry" ? "enquiry_form" : domType;
    const section = document.sections.find((item) => item.type === sectionType);
    const definition = manifest.sections.find((item) => item.type === sectionType);
    const field = definition?.editor?.find((item) => item.path === path) || collectionItemFields(definition, path).find((item) => item.path === path);
    const original = target.getAttribute("data-av-original-text") || "";
    const schema = path?.startsWith("props.") ? readSchemaPath(definition?.propsSchema, path.slice(6)) : null;
    const maxLength = Number.isInteger(schema?.maxLength) ? schema.maxLength : 1200;
    const value = (target.textContent || "").slice(0, maxLength);
    target.removeAttribute("contenteditable");
    target.removeAttribute("data-av-inline-editing");
    target.removeAttribute("data-av-original-text");
    if (section && field && typeof readPath(section, path) === "string" && value !== original) {
      commitDocument((current) => updateSectionProperty(current, section.id, path, value));
    }
    endHistoryTransaction();
  };

  const handleInlineKeyDown = (event) => {
    const target = event.target.closest("[data-av-inline-editing='true']");
    if (!target) return;
    if (event.key === "Escape") {
      event.preventDefault();
      target.textContent = target.getAttribute("data-av-original-text") || "";
      target.blur();
    } else if (event.key === "Enter" && !event.shiftKey) {
      event.preventDefault();
      target.blur();
    }
  };

  const upload = async (path, event) => {
    if (saving) return;
    const input = event.currentTarget;
    const file = input.files?.[0];
    if (!file) return;
    if (typeof onUploadImage !== "function") { setError("Image upload is unavailable."); input.value = ""; return; }
    setUploading(true); setError("");
    try {
      const result = await onUploadImage(file);
      if (!result?.assetId || !result?.publicUrl) throw new Error("The image service returned an invalid asset.");
      updateProperty(path, result.assetId);
      setAssetUrls((current) => ({ ...current, [result.assetId]: result.publicUrl }));
    } catch (reason) { setError(reason.message || "Image upload failed."); }
    finally { setUploading(false); input.value = ""; }
  };

  const save = async ({ keepLocked = false } = {}) => {
    cancelElementMove();
    cancelTransform();
    setSaving(true); setError(""); setNotice("");
    try {
      const result = await onSave(document);
      setSavedSnapshot(JSON.stringify(document));
      setNotice("All changes saved.");
      return result;
    } catch (reason) {
      setError(isDraftRevisionConflict(reason)
        ? "This draft was saved in another session. Your unsaved changes are still here; do not retry over the newer version. Leave the editor and reopen this website to load the latest saved draft."
        : reason.message || "Could not save changes.");
      return null;
    }
    finally { if (!keepLocked) setSaving(false); }
  };
  const publish = async () => {
    // Keep the editor locked from the save snapshot through the server publish
    // transaction; otherwise users can make edits while publishing and lose them
    // when the workspace navigates away after publication succeeds.
    setSaving(true);
    try {
      const saved = await save({ keepLocked: true });
      if (saved) await onPublish(saved);
    } catch (reason) { setError(reason.message || "Could not publish this website."); }
    finally { setSaving(false); }
  };

  return <div className="av-editor" data-advanced-editor>
    <header className="av-topbar">
      <button className="av-back" type="button" onClick={onExit}><ArrowLeft size={17}/> Site Studio</button>
      <div className="av-title"><strong>{templateName}</strong><span>ADVANCED VISUAL EDITOR</span></div>
      <div className="av-save-state"><span className={dirty ? "is-dirty" : "is-saved"}/>{saving ? "Saving…" : dirty ? "Unsaved changes" : notice || "Saved"}</div>
      <button type="button" className="av-tool-button" onClick={undo} disabled={!past.length || saving} title="Undo last edit">Undo</button>
      <button type="button" className="av-tool-button" onClick={redo} disabled={!future.length || saving} title="Redo last undone edit">Redo</button>
      <button type="button" className="av-primary" onClick={() => save()} disabled={saving || uploading || issues.length > 0}><Check size={16}/> Save</button>
      <button type="button" className="av-publish" onClick={publish} disabled={saving || uploading || issues.length > 0}>Publish</button>
    </header>
    {error && <div className="av-alert" role="alert">{error}</div>}
    <div className="av-workspace">
      <section className="av-canvas-area" aria-label="Website visual canvas">
        <div className="av-canvas-toolbar">
          <div className="av-viewport-switch" role="group" aria-label="Preview viewport">
            <button type="button" className={viewport === "desktop" ? "is-active" : ""} aria-pressed={viewport === "desktop"} onClick={() => setViewport("desktop")}><Monitor size={16}/> Desktop</button>
            <button type="button" className={viewport === "tablet" ? "is-active" : ""} aria-pressed={viewport === "tablet"} onClick={() => setViewport("tablet")}><Tablet size={16}/> Tablet</button>
            <button type="button" className={viewport === "mobile" ? "is-active" : ""} aria-pressed={viewport === "mobile"} onClick={() => setViewport("mobile")}><Smartphone size={16}/> Mobile</button>
          </div>
          <div className="av-zoom"><button type="button" aria-label="Zoom out" disabled={zoom <= 50} onClick={() => setZoom((value) => Math.max(50, value - 10))}><ZoomOut size={16}/></button><span aria-live="polite">{zoom}%</span><button type="button" aria-label="Zoom in" disabled={zoom >= 120} onClick={() => setZoom((value) => Math.min(120, value + 10))}><ZoomIn size={16}/></button></div>
        </div>
        <div className={"av-canvas-scroll is-" + viewport}>
          <div className="av-canvas-frame" style={{ width: viewportWidths[viewport], zoom: zoom / 100 }}>
            <div className={"av-rendered-site" + (moveMode ? " is-element-move-mode" : "")} ref={canvasRef} onClick={selectFromCanvas} onPointerDown={beginElementMove} onPointerMove={(event)=>{moveSelectedElement(event);moveTransform(event);}} onPointerUp={(event)=>{finishElementMove(event);finishTransform(event);}} onPointerCancel={(event)=>{cancelElementMove(event);cancelTransform(event);}} onLostPointerCapture={(event)=>{cancelElementMove(event);cancelTransform(event);}} onDoubleClick={beginInlineEdit} onBlurCapture={finishInlineEdit} onKeyDownCapture={(event)=>{if(event.key==="Escape"&&transformSessionRef.current){event.preventDefault();event.stopPropagation();cancelTransform();return;}handleInlineKeyDown(event);}} onSubmit={(event) => event.preventDefault()}>
              <Renderer document={renderDocument} preview advancedEditor assetUrls={assetUrls}/>
              {alignmentGuides.map((guide,index)=><span key={index} data-kind={guide.kind || "alignment"} className={"av-alignment-guide is-"+guide.axis} style={guide.axis==="vertical"?{left:guide.offset}:{top:guide.offset}} />)}
              {transformBox&&selectedElementPath&&<div className={"av-transform-overlay"+(transformBox.isGroup?" is-group":"")} style={{left:transformBox.left,top:transformBox.top,width:transformBox.width,height:transformBox.height,transform:"rotate("+transformBox.rotation+"deg)",transformOrigin:"center center"}} aria-label={transformBox.isGroup?"Selected group bounds":"Selected element transform handles"}>
                {["n","e","s","w","nw","ne","sw","se"].map((handle)=><button key={handle} type="button" className={"av-resize-handle is-"+handle} aria-label={(transformBox.isGroup?"Resize selected group ":"Resize ")+handle} onPointerDown={(event)=>beginTransform(event,handle)} />)}
                {!transformBox.isGroup&&<button type="button" className="av-rotate-handle" aria-label="Rotate selected element" onPointerDown={(event)=>beginTransform(event,"rotate")}>↻</button>}
              </div>}
            </div>
          </div>
        </div>
        <div className="av-canvas-footnote"><Eye size={14}/> Click an element to select it; double-click supported text to edit it directly. Select an element and enable Move to drag it on the canvas.</div>
      </section>
      <aside className="av-inspector" aria-label="Contextual design controls">
        {selectedSection && selectedDefinition ? <>
          <div className="av-inspector-heading"><span>SELECTED SECTION</span><strong>{selectedDefinition.type.replace(/_/g, " ")}</strong><small>Section {selectedSectionIndex + 1} of {document.sections.length} · {selectedSection.id}</small><div className="av-section-state"><button type="button" onClick={() => commitDocument((current) => updateSectionEditorState(current, selectedSection.id, { visible: selectedEditorState?.visible === false }))} disabled={saving} aria-label={selectedEditorState?.visible === false ? "Show section" : "Hide section"}>{selectedEditorState?.visible === false ? <Eye size={14}/> : <EyeOff size={14}/>} {selectedEditorState?.visible === false ? "Show" : "Hide"}</button><button type="button" onClick={() => commitDocument((current) => updateSectionEditorState(current, selectedSection.id, { locked: selectedEditorState?.locked !== true }))} disabled={saving} aria-label={selectedEditorState?.locked ? "Unlock section" : "Lock section"}>{selectedEditorState?.locked ? <Unlock size={14}/> : <Lock size={14}/>} {selectedEditorState?.locked ? "Unlock" : "Lock"}</button></div><div className="av-section-order"><button type="button" onClick={() => commitDocument((current) => moveSection(current, selectedSection.id, "up"))} disabled={selectedSectionIndex <= 0 || saving || selectedEditorState?.locked === true} aria-label="Move section up"><ArrowUp size={15}/> Move up</button><button type="button" onClick={() => commitDocument((current) => moveSection(current, selectedSection.id, "down"))} disabled={selectedSectionIndex < 0 || selectedSectionIndex >= document.sections.length - 1 || saving || selectedEditorState?.locked === true} aria-label="Move section down"><ArrowDown size={15}/> Move down</button></div></div>
          <div className="av-inspector-fields" onFocusCapture={beginHistoryTransaction} onBlurCapture={endHistoryTransaction}>{selectedElementPath && <div className="av-element-layout-panel"><strong>Selected element</strong><span>{selectedElementPath}</span><div className="av-responsive-element-status"><span>{viewport === "desktop" ? "Desktop base layout" : hasResponsiveElementOverride(selectedEditorState, selectedElementPath, viewport) ? viewport.charAt(0).toUpperCase() + viewport.slice(1) + " override" : "Inherited from Desktop"}</span>{viewport !== "desktop" && hasResponsiveElementOverride(selectedEditorState, selectedElementPath, viewport) && <button type="button" onClick={() => commitDocument((current) => resetResponsiveElementLayout(current, selectedSection.id, selectedElementPath, viewport))} disabled={saving || isElementLocked(selectedElementPath)}>Reset to inherited layout</button>}</div><button type="button" onClick={() => setMoveMode((value) => !value)} disabled={selectedEditorState?.locked === true || isElementLocked(selectedElementPath)} aria-pressed={moveMode} className={moveMode ? "is-active" : ""}>{moveMode ? "Cancel move" : selectedElementPaths.length>1 ? "Move selected elements" : "Move on canvas"}</button><div className="av-align-grid" aria-label="Align selected element"><strong>Align active element in section</strong><button type="button" disabled={selectedEditorState?.locked === true || selectedElementPaths.length > 1 || saving} onClick={() => alignSelectedElement("horizontal", "left")}>Left</button><button type="button" disabled={selectedEditorState?.locked === true || selectedElementPaths.length > 1 || saving} onClick={() => alignSelectedElement("horizontal", "center")}>Center</button><button type="button" disabled={selectedEditorState?.locked === true || selectedElementPaths.length > 1 || saving} onClick={() => alignSelectedElement("horizontal", "right")}>Right</button><button type="button" disabled={selectedEditorState?.locked === true || selectedElementPaths.length > 1 || saving} onClick={() => alignSelectedElement("vertical", "top")}>Top</button><button type="button" disabled={selectedEditorState?.locked === true || selectedElementPaths.length > 1 || saving} onClick={() => alignSelectedElement("vertical", "middle")}>Middle</button><button type="button" disabled={selectedEditorState?.locked === true || selectedElementPaths.length > 1 || saving} onClick={() => alignSelectedElement("vertical", "bottom")}>Bottom</button></div><div className="av-distribute-controls"><strong>Distribute selected (3+)</strong><button type="button" disabled={selectedEditorState?.locked === true || selectedElementPaths.length < 3 || saving} onClick={() => distributeSelectedElements("horizontal")}>Horizontal spacing</button><button type="button" disabled={selectedEditorState?.locked === true || selectedElementPaths.length < 3 || saving} onClick={() => distributeSelectedElements("vertical")}>Vertical spacing</button></div><label className="av-aspect-lock"><input type="checkbox" checked={lockAspectRatio} onChange={(event)=>setLockAspectRatio(event.target.checked)} disabled={selectedEditorState?.locked === true || isElementLocked(selectedElementPath)}/><span>Lock aspect ratio while resizing</span></label><div className="av-element-layout-grid"><label>X<input type="number" min="-2000" max="2000" value={selectedElementLayout.x ?? 0} disabled={selectedEditorState?.locked === true || isElementLocked(selectedElementPath)} onChange={(event) => commitDocument((current) => updateElementLayout(current, selectedSection.id, selectedElementPath, { x: Math.max(-2000, Math.min(2000, Number(event.target.value) || 0)) }, viewport))}/></label><label>Y<input type="number" min="-2000" max="2000" value={selectedElementLayout.y ?? 0} disabled={selectedEditorState?.locked === true || isElementLocked(selectedElementPath)} onChange={(event) => commitDocument((current) => updateElementLayout(current, selectedSection.id, selectedElementPath, { y: Math.max(-2000, Math.min(2000, Number(event.target.value) || 0)) }, viewport))}/></label><label>Rotation<input type="number" min="-180" max="180" value={selectedElementLayout.rotation ?? 0} disabled={selectedEditorState?.locked === true || isElementLocked(selectedElementPath)} onChange={(event) => commitDocument((current) => updateElementLayout(current, selectedSection.id, selectedElementPath, { rotation: Math.max(-180, Math.min(180, Number(event.target.value) || 0)) }, viewport))}/></label><label>Width<input type="number" min="40" max="2000" value={selectedElementLayout.width > 0 ? selectedElementLayout.width : ""} placeholder="Auto" disabled={selectedEditorState?.locked === true || isElementLocked(selectedElementPath)} onChange={(event) => { const value = event.target.value; if (value === "") { commitDocument((current) => updateElementLayout(current, selectedSection.id, selectedElementPath, { width: 0 }, viewport)); } else commitDocument((current) => updateElementLayout(current, selectedSection.id, selectedElementPath, { width: Math.max(40, Math.min(2000, Number(value) || 40)) }, viewport)); }}/></label><label>Height<input type="number" min="24" max="2000" value={selectedElementLayout.height > 0 ? selectedElementLayout.height : ""} placeholder="Auto" disabled={selectedEditorState?.locked === true || isElementLocked(selectedElementPath)} onChange={(event) => { const value = event.target.value; if (value === "") { commitDocument((current) => updateElementLayout(current, selectedSection.id, selectedElementPath, { height: 0 }, viewport)); } else commitDocument((current) => updateElementLayout(current, selectedSection.id, selectedElementPath, { height: Math.max(24, Math.min(2000, Number(value) || 24)) }, viewport)); }}/></label></div></div>}<div className="av-layers-panel"><strong>Layers</strong><span>Drag to reorder sections</span><div className="av-layer-list">{document.sections.map((section, index) => { const state = document.metadata?.advancedEditor?.elements?.[section.id]; return <div className={"av-layer-row" + (section.id === selectedSection.id ? " is-selected" : "") + (state?.locked ? " is-locked" : "")} key={section.id} draggable={state?.locked !== true} onDragStart={(event) => { if (state?.locked) { event.preventDefault(); return; } event.dataTransfer.effectAllowed = "move"; event.dataTransfer.setData("text/plain", section.id); }} onDragOver={(event) => event.preventDefault()} onDrop={(event) => { event.preventDefault(); const sourceId = event.dataTransfer.getData("text/plain"); const source = document.sections.find((item) => item.id === sourceId); if (!source || state?.locked || document.metadata?.advancedEditor?.elements?.[sourceId]?.locked) return; commitDocument((current) => reorderSection(current, sourceId, section.id)); }}><GripVertical size={14}/><button type="button" onClick={() => { setSelectedSectionId(section.id); setSelectedElementPath(null); setSelectedElementPaths([]); }}>{index + 1}. {section.type.replace(/_/g, " ")}</button><span>{state?.visible === false ? "Hidden" : state?.locked ? "Locked" : " "}</span></div>; })}</div><div className="av-element-layers"><div className="av-element-layers__heading"><strong>Elements in section</strong><span>{selectedElementPaths.length} selected / {elementLayers.length}</span></div>{selectedElementPaths.length>1&&<p className="av-multiselect-hint" role="status">Group selected. Resize any handle to scale the selection proportionally; each element keeps its rotation.</p>}<div className="av-named-groups" aria-label="Saved element groups"><div className="av-named-groups__create"><input aria-label="New group name" maxLength={48} value={newElementGroupName} placeholder="Name selected group" onChange={(event)=>setNewElementGroupName(event.target.value)} onKeyDown={(event)=>{if(event.key==="Enter"){event.preventDefault();createNamedElementGroup();}}}/><button type="button" aria-label="Save selected elements as group" title="Save selected elements as group" disabled={saving||selectedEditorState?.locked===true||selectedElementPaths.length<2||!newElementGroupName.trim()} onClick={createNamedElementGroup}><FolderPlus size={14}/> Save group</button></div>{elementGroups.map((group)=><div className="av-named-group" key={group.id+":"+group.name}><button type="button" className="av-named-group__apply" onClick={()=>applyNamedElementGroup(group)} title={"Select "+group.paths.length+" saved elements"}>{group.name} <small>{group.paths.length}</small></button><input aria-label={"Rename group "+group.name} maxLength={48} defaultValue={group.name} onBlur={(event)=>{const nextName=event.target.value.trim();if(nextName&&nextName!==group.name){try{commitDocument((current)=>renameElementGroup(current,selectedSection.id,group.id,nextName));}catch(cause){event.target.value=group.name;setError(cause.message||"Could not rename this group.");}}else if(!nextName)event.target.value=group.name;}} onKeyDown={(event)=>{if(event.key==="Enter"){event.preventDefault();event.currentTarget.blur();}if(event.key==="Escape"){event.currentTarget.value=group.name;event.currentTarget.blur();}}}/><button type="button" className="av-element-layer__action" aria-label={"Delete group "+group.name} title="Delete saved group" disabled={saving||selectedEditorState?.locked===true} onClick={()=>commitDocument((current)=>deleteElementGroup(current,selectedSection.id,group.id))}><Trash2 size={14}/></button></div>)}</div>{elementLayers.map((item,index)=>{const state=getElementState(item.path);const moveLayer=(direction)=>{const target=index+(direction==="up"?-1:1);if(target<0||target>=elementLayers.length||saving||selectedEditorState?.locked===true)return;const ordered=elementLayers.map((entry)=>entry.path);[ordered[index],ordered[target]]=[ordered[target],ordered[index]];commitDocument((current)=>reorderElementLayers(current,selectedSection.id,ordered));};return <div className={"av-element-layer"+(item.path===selectedElementPath?" is-active":"")+(state.visible?"":" is-hidden")+(state.locked?" is-locked":"")} key={item.path}><input type="checkbox" aria-label={"Select "+item.label+" for grouping"} checked={selectedElementPaths.includes(item.path)} onChange={(event)=>{setSelectedElementPaths((current)=>event.target.checked?[...new Set([...current,item.path])]:current.filter((path)=>path!==item.path));if(event.target.checked)setSelectedElementPath(item.path);else if(selectedElementPath===item.path)setSelectedElementPath(selectedElementPaths.find((path)=>path!==item.path)||null);}}/><button type="button" className="av-element-layer__select" onClick={()=>{setSelectedElementPaths([]);setSelectedElementPath(item.path);}} title={item.path}>{item.label}</button><small>{item.tag}</small><button type="button" className="av-element-layer__action" aria-label={"Move "+item.label+" earlier in layer stack"} title="Move earlier in layer stack" disabled={saving||selectedEditorState?.locked===true||index===0} onClick={()=>moveLayer("up")}><ArrowUp size={14}/></button><button type="button" className="av-element-layer__action" aria-label={"Move "+item.label+" later in layer stack"} title="Move later in layer stack" disabled={saving||selectedEditorState?.locked===true||index===elementLayers.length-1} onClick={()=>moveLayer("down")}><ArrowDown size={14}/></button><button type="button" className="av-element-layer__action" aria-label={(state.visible?"Hide ":"Show ")+item.label} title={state.visible?"Hide element":"Show element"} disabled={saving||selectedEditorState?.locked===true} onClick={()=>commitDocument((current)=>updateElementEditorState(current,selectedSection.id,item.path,{visible:!state.visible}))}>{state.visible?<EyeOff size={14}/>:<Eye size={14}/>}</button><button type="button" className="av-element-layer__action" aria-label={(state.locked?"Unlock ":"Lock ")+item.label} title={state.locked?"Unlock element":"Lock element"} disabled={saving||selectedEditorState?.locked===true} onClick={()=>commitDocument((current)=>updateElementEditorState(current,selectedSection.id,item.path,{locked:!state.locked}))}>{state.locked?<Unlock size={14}/>:<Lock size={14}/>}</button></div>;})}{selectedElementPaths.length>1&&<button type="button" className="av-clear-multiselect" onClick={()=>setSelectedElementPaths(selectedElementPath?[selectedElementPath]:[])}>Clear selection</button>}</div></div><div className="av-responsive-panel">
              <strong>{viewport.charAt(0).toUpperCase() + viewport.slice(1)} section layout</strong>
              <label>Width <input type="text" inputMode="text" maxLength="64" value={selectedEditorState?.responsive?.[viewport]?.width ?? ""} disabled={selectedEditorState?.locked === true} placeholder="Default (e.g. 100%, 960px, auto)" onChange={(event) => commitDocument((current) => updateResponsiveSectionStyle(current, selectedSection.id, viewport, { width: event.target.value.trim() }))}/></label>
              <label>Minimum height <input type="text" inputMode="text" maxLength="64" value={selectedEditorState?.responsive?.[viewport]?.minHeight ?? ""} disabled={selectedEditorState?.locked === true} placeholder="Default (e.g. 420px)" onChange={(event) => commitDocument((current) => updateResponsiveSectionStyle(current, selectedSection.id, viewport, { minHeight: event.target.value.trim() }))}/></label>
              <label>Padding <input type="number" min="0" max="2000" value={selectedEditorState?.responsive?.[viewport]?.padding ?? ""} disabled={selectedEditorState?.locked === true} placeholder="Default (px)" onChange={(event) => commitDocument((current) => updateResponsiveSectionStyle(current, selectedSection.id, viewport, { padding: event.target.value === "" ? "" : Number(event.target.value) }))}/></label>
              <label>Gap <input type="number" min="0" max="2000" value={selectedEditorState?.responsive?.[viewport]?.gap ?? ""} disabled={selectedEditorState?.locked === true} placeholder="Default (px)" onChange={(event) => commitDocument((current) => updateResponsiveSectionStyle(current, selectedSection.id, viewport, { gap: event.target.value === "" ? "" : Number(event.target.value) }))}/></label>
              <label>Vertical alignment <select value={selectedEditorState?.responsive?.[viewport]?.align ?? ""} disabled={selectedEditorState?.locked === true} onChange={(event) => commitDocument((current) => updateResponsiveSectionStyle(current, selectedSection.id, viewport, { align: event.target.value }))}><option value="">Default</option><option value="start">Start</option><option value="center">Center</option><option value="end">End</option><option value="stretch">Stretch</option></select></label>
              <label>Horizontal distribution <select value={selectedEditorState?.responsive?.[viewport]?.justify ?? ""} disabled={selectedEditorState?.locked === true} onChange={(event) => commitDocument((current) => updateResponsiveSectionStyle(current, selectedSection.id, viewport, { justify: event.target.value }))}><option value="">Default</option><option value="start">Start</option><option value="center">Center</option><option value="end">End</option><option value="space-between">Space between</option><option value="space-around">Space around</option></select></label>
              <label>Grid columns <input type="number" min="1" max="4" step="1" value={selectedEditorState?.responsive?.[viewport]?.columns ?? ""} disabled={selectedEditorState?.locked === true} placeholder="Default" onChange={(event) => commitDocument((current) => updateResponsiveSectionStyle(current, selectedSection.id, viewport, { columns: event.target.value === "" ? "" : Number(event.target.value) }))}/></label>
            </div>
            {selectedDefinition?.editor?.filter((field) => Array.isArray(readPath(selectedSection, field.path))).map((field) => collectionControl(field, selectedSection, selectedDefinition, updateProperty, selectCollectionElement, selectedEditorState?.locked === true || (selectedElementPath && isElementLocked(selectedElementPath)), assetUrls, elementLayers.map((item) => item.path)))}
            {inspectorFields.filter((field) => !Array.isArray(readPath(selectedSection, field.path))).map((field) => <div className={field.path === selectedElementPath || field.path.startsWith((selectedElementPath || "") + ".") ? "av-selected-field" : ""} key={field.id}>{primitiveControl(field, selectedSection, updateProperty, upload, uploading, selectedEditorState?.locked === true || (field.path === selectedElementPath && isElementLocked(field.path)), setError, assetUrls)}</div>)}
            {!selectedDefinition.editor.length && <p>This section has no directly editable properties declared by its template.</p>}
          </div>
        </> : <div className="av-inspector-empty"><ChevronDown size={22}/><strong>Select something on the canvas</strong><p>Click a website section to reveal its available design controls here.</p></div>}
        <div className="av-inspector-footer"><span>{issues.length ? issues.length + " validation issue(s)" : "Document valid"}</span><button type="button" onClick={() => save()} disabled={saving || uploading || issues.length > 0}>Save changes</button></div>
      </aside>
    </div>
  </div>;
}
