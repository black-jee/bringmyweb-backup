import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { ArrowLeft, ArrowUp, ArrowDown, ChevronDown, ChevronRight, Layers3, LayoutGrid, Monitor, Smartphone, Tablet, SlidersHorizontal, Sparkles, Undo2, Redo2, Save, Send, RotateCcw, ZoomIn, ZoomOut, Maximize2, Crosshair } from "lucide-react";
import { applyProfessionalOperation, commitProfessionalSave, createProfessionalEditState, createProfessionalSaveSnapshot, discardProfessionalEdits, markProfessionalRevisionConflict, redoProfessionalEdit, undoProfessionalEdit } from "./editing-contract.js";
import { isDraftRevisionConflict } from "../drafts/draft-service.js";
import ProfessionalFieldControl from "./ProfessionalFieldControl.jsx";
import { CANVAS_ZOOM_MAX, CANVAS_ZOOM_MIN, clampCanvasZoom, getNextCanvasZoom, getRelativeCanvasBounds, getUnionCanvasBounds } from "./canvas-geometry.js";
import { updateCanvasSelection } from "./selection-model.js";
import "./professional-editor.css";
import "../familiar-flow-editors.css";

const VIEWPORTS = Object.freeze({
  desktop: { label: "Desktop", width: "100%", icon: Monitor },
  tablet: { label: "Tablet", width: "820px", icon: Tablet },
  mobile: { label: "Mobile", width: "390px", icon: Smartphone }
});

function readSectionField(section, path) {
  if (!section || typeof path !== "string" || !path.startsWith("props.")) return undefined;
  return path.slice(6).split(".").reduce((value, key) => value?.[key], section.props);
}

function readSectionFieldSchema(definition, path) {
  if (!definition?.propsSchema || typeof path !== "string" || !path.startsWith("props.")) return null;
  return path.slice(6).split(".").reduce((schema, segment) => {
    if (schema?.type === "array") return schema.items;
    if (schema?.type === "object") return schema.properties?.[segment];
    return undefined;
  }, definition.propsSchema);
}

function ProfessionalWorkspaceErrorBoundary({ children, onExit }) {
  const [error, setError] = useState(null);
  if (error) return <main className="professional-workspace"><section className="professional-empty" role="alert"><h2>Professional workspace could not open</h2><p>{error.message || "The template preview encountered an unexpected error."}</p><button type="button" onClick={onExit}>Return to editing options</button></section></main>;
  return <ProfessionalRenderGuard onError={setError}>{children}</ProfessionalRenderGuard>;
}

class ProfessionalRenderGuard extends React.Component {
  constructor(props) { super(props); this.state = { failed: false }; }
  static getDerivedStateFromError() { return { failed: true }; }
  componentDidCatch(error) { this.props.onError(error); }
  render() { return this.state.failed ? null : this.props.children; }
}

export default function ProfessionalEditorWorkspace({
  initialDocument,
  initialRevision = 1,
  draftId,
  manifest,
  Renderer,
  templateName = "Website",
  initialAssetUrls = {},
  onSave,
  onPublish,
  onDirtyChange,
  onExit
}) {
  const [initialization] = useState(() => {
    try {
      return { state: createProfessionalEditState(initialDocument, manifest, initialRevision), error: null };
    } catch (error) {
      return { state: null, error };
    }
  });
  const [editState, setEditState] = useState(initialization.state);
  const [viewport, setViewport] = useState("desktop");
  const [canvasZoom, setCanvasZoom] = useState(100);
  const [showGrid, setShowGrid] = useState(false);
  const [showCenterGuides, setShowCenterGuides] = useState(false);
  const [isPanning, setIsPanning] = useState(false);
  const [activePanel, setActivePanel] = useState("layers");
  const [selectedSectionId, setSelectedSectionId] = useState(() => initialDocument?.sections?.[0]?.id || "");
  const [selectedElement, setSelectedElement] = useState(null);
  const [selectedElements, setSelectedElements] = useState([]);
  const [selectedBounds, setSelectedBounds] = useState(null);
  const [elementLayers, setElementLayers] = useState([]);
  const [leftCollapsed, setLeftCollapsed] = useState(false);
  const [rightCollapsed, setRightCollapsed] = useState(false);
  const [saving, setSaving] = useState(false);
  const [publishing, setPublishing] = useState(false);
  const [actionError, setActionError] = useState(initialization.error?.message || "");
  const [pendingFields, setPendingFields] = useState({});
  const [fieldResetVersion, setFieldResetVersion] = useState(0);
  const canvasFrameRef = useRef(null);
  const canvasScrollRef = useRef(null);
  const spacePressedRef = useRef(false);
  const panSessionRef = useRef(null);
  const document = editState?.document || initialDocument;
  const sections = useMemo(() => Array.isArray(document?.sections) ? document.sections : [], [document]);
  const selectedSection = sections.find((section) => section.id === selectedSectionId) || null;
  const selectedDefinition = selectedSection ? manifest?.sections?.find((item) => item.type === selectedSection.type) : null;
  const ViewportIcon = VIEWPORTS[viewport].icon;
  const hasPendingFields = Object.keys(pendingFields).length > 0;
  const requestInFlight = saving || publishing;
  const editingLocked = requestInFlight || Boolean(editState?.conflict);

  const updatePendingField = useCallback((key, pending) => {
    setPendingFields((current) => {
      if (Boolean(current[key]) === pending) return current;
      const next = { ...current };
      if (pending) next[key] = true;
      else delete next[key];
      return next;
    });
  }, []);

  useEffect(() => {
    onDirtyChange?.(Boolean(editState?.dirty || hasPendingFields));
  }, [editState?.dirty, hasPendingFields, onDirtyChange]);

  useEffect(() => {
    const canvas = canvasFrameRef.current;
    if (!canvas) return;
    canvas.querySelectorAll('[id^="sec_"]').forEach((node) => {
      if (node.id === selectedSectionId) node.setAttribute("data-professional-selected", "true");
      else node.removeAttribute("data-professional-selected");
    });
    canvas.querySelectorAll("[data-av-path]").forEach((node) => {
      const sectionRoot = node.closest('[id^="sec_"]');
      const path = node.getAttribute("data-av-path");
      const selected = selectedElements.some((item) => sectionRoot?.id === item.sectionId && path === item.path);
      if (selected) node.setAttribute("data-professional-element-selected", "true");
      else node.removeAttribute("data-professional-element-selected");
    });
  }, [document, selectedSectionId, selectedElements]);

  useEffect(() => {
    const canvas = canvasFrameRef.current;
    if (!canvas) return;
    const seen = new Set();
    const next = [];
    canvas.querySelectorAll('[data-av-path^="props."]').forEach((node) => {
      if (node.closest('[hidden], [aria-hidden="true"]')) return;
      if (typeof node.getClientRects === "function" && node.getClientRects().length === 0) return;
      const sectionId = node.closest('[id^="sec_"]')?.id;
      const path = node.getAttribute("data-av-path");
      if (!sectionId || !sections.some((section) => section.id === sectionId) || !path) return;
      const key = sectionId + "::" + path;
      if (seen.has(key)) return;
      seen.add(key);
      const segment = path.split(".").pop() || "Element";
      const fallback = segment.replace(/^@/, "").replace(/([a-z])([A-Z])/g, "$1 $2").replace(/_/g, " ");
      const label = String(node.getAttribute("aria-label") || node.getAttribute("alt") || node.textContent || fallback).replace(/\s+/g, " ").trim().slice(0, 56) || fallback;
      next.push({ sectionId, path, label });
    });
    setElementLayers(next);
  }, [document, selectedSectionId, viewport]);

  useEffect(() => {
    const canvas = canvasFrameRef.current;
    if (!canvas || !selectedElements.length) {
      setSelectedBounds(null);
      return undefined;
    }
    const findSelectedNode = (selection) => [...canvas.querySelectorAll("[data-av-path]")].find((node) =>
      node.getAttribute("data-av-path") === selection.path &&
      node.closest('[id^="sec_"]')?.id === selection.sectionId
    ) || null;
    const measure = () => {
      const bounds = selectedElements.map((selection) => {
        const node = findSelectedNode(selection);
        return node ? getRelativeCanvasBounds(canvas.getBoundingClientRect(), node.getBoundingClientRect(), canvasZoom / 100) : null;
      }).filter(Boolean);
      setSelectedBounds(getUnionCanvasBounds(bounds));
    };
    const nodes = selectedElements.map(findSelectedNode).filter(Boolean);
    if (!nodes.length) {
      setSelectedBounds(null);
      return undefined;
    }
    measure();
    let observer;
    if (typeof ResizeObserver !== "undefined") {
      observer = new ResizeObserver(measure);
      observer.observe(canvas);
      nodes.forEach((node) => observer.observe(node));
    }
    window.addEventListener("resize", measure);
    return () => {
      observer?.disconnect();
      window.removeEventListener("resize", measure);
    };
  }, [document, selectedElements, viewport, canvasZoom]);

  const fitCanvasToWidth = useCallback(() => {
    const scroll = canvasScrollRef.current;
    const canvas = canvasFrameRef.current;
    if (!scroll || !canvas) return;
    const scale = canvasZoom / 100;
    const unscaledWidth = canvas.getBoundingClientRect().width / scale;
    if (!Number.isFinite(unscaledWidth) || unscaledWidth <= 0) return;
    const availableWidth = Math.max(160, scroll.clientWidth - 32);
    setCanvasZoom(clampCanvasZoom(Math.min(100, (availableWidth / unscaledWidth) * 100)));
  }, [canvasZoom]);

  const beginCanvasPan = (event) => {
    if (event.button !== 1 && !spacePressedRef.current) return;
    const scroll = event.currentTarget;
    event.preventDefault();
    panSessionRef.current = {
      pointerId: event.pointerId,
      startX: event.clientX,
      startY: event.clientY,
      scrollLeft: scroll.scrollLeft,
      scrollTop: scroll.scrollTop
    };
    scroll.setPointerCapture?.(event.pointerId);
    setIsPanning(true);
  };

  const moveCanvasPan = (event) => {
    const session = panSessionRef.current;
    if (!session || session.pointerId !== event.pointerId) return;
    const scroll = event.currentTarget;
    scroll.scrollLeft = session.scrollLeft - (event.clientX - session.startX);
    scroll.scrollTop = session.scrollTop - (event.clientY - session.startY);
  };

  const endCanvasPan = (event) => {
    if (!panSessionRef.current || (event?.pointerId != null && panSessionRef.current.pointerId !== event.pointerId)) return;
    panSessionRef.current = null;
    setIsPanning(false);
  };

  const handleCanvasNavigationKeyDown = (event) => {
    const target = event.target;
    const isEditable = target?.closest?.("input, textarea, select, button, [contenteditable='true']");
    if (event.code === "Space" && !isEditable) {
      spacePressedRef.current = true;
      event.preventDefault();
      return;
    }
    if (event.key === "Escape" && !isEditable) {
      setSelectedElement(null);
      setSelectedElements([]);
      return;
    }
    if (!(event.ctrlKey || event.metaKey) || isEditable) return;
    if (event.key === "+" || event.key === "=") {
      event.preventDefault();
      setCanvasZoom((value) => getNextCanvasZoom(value, 1));
    } else if (event.key === "-") {
      event.preventDefault();
      setCanvasZoom((value) => getNextCanvasZoom(value, -1));
    } else if (event.key === "0") {
      event.preventDefault();
      fitCanvasToWidth();
    }
  };

  const handleCanvasNavigationKeyUp = (event) => {
    if (event.code === "Space") spacePressedRef.current = false;
  };

  useEffect(() => {
    const resetPanKey = () => {
      spacePressedRef.current = false;
      if (panSessionRef.current) {
        panSessionRef.current = null;
        setIsPanning(false);
      }
    };
    window.addEventListener("blur", resetPanKey);
    return () => window.removeEventListener("blur", resetPanKey);
  }, []);

  const applyOperation = (operation) => {
    if (editingLocked) return;
    try {
      const next = applyProfessionalOperation(editState, manifest, operation);
      setEditState(next);
      setActionError("");
    } catch (reason) {
      setActionError(reason.message || "This change is not valid for the selected template.");
      throw reason;
    }
  };

  const selectSection = (sectionId) => {
    if (sectionId === selectedSectionId) return true;
    if (hasPendingFields && !window.confirm("Discard uncommitted field input and select another section?")) return false;
    setSelectedSectionId(sectionId);
    setSelectedElement(null);
    setSelectedElements([]);
    return true;
  };

  const moveSelectedSection = (direction) => {
    if (!selectedSection || editingLocked || hasPendingFields) return;
    applyOperation({ type: "move-section", sectionId: selectedSection.id, direction });
    setSelectedElement(null);
    setSelectedElements([]);
  };

  const selectCanvasElement = (sectionId, path, event) => {
    if (!selectSection(sectionId)) return;
    const candidate = { sectionId, path };
    const toggle = Boolean(event?.shiftKey || event?.ctrlKey || event?.metaKey);
    const nextSelection = updateCanvasSelection(selectedElements, candidate, toggle);
    setSelectedElements(nextSelection);
    setSelectedElement(nextSelection[0] || null);
    const canvas = canvasFrameRef.current;
    const node = [...(canvas?.querySelectorAll("[data-av-path]") || [])].find((item) =>
      item.getAttribute("data-av-path") === path && item.closest('[id^="sec_"]')?.id === sectionId
    );
    node?.scrollIntoView?.({ block: "center", inline: "center", behavior: "smooth" });
  };

  const handleCanvasClick = (event) => {
    const target = event.target;
    const link = target?.closest?.("a");
    if (link) event.preventDefault();
    const sectionNode = target?.closest?.('[id^="sec_"]');
    const sectionId = sectionNode?.id;
    if (!sectionId || !sections.some((section) => section.id === sectionId)) return;
    const elementNode = target?.closest?.("[data-av-path]");
    const path = elementNode?.getAttribute?.("data-av-path");
    if (typeof path === "string" && path.startsWith("props.")) {
      selectCanvasElement(sectionId, path, event);
    } else if (selectSection(sectionId)) {
      setSelectedElement(null);
      setSelectedElements([]);
    }
  };

  const save = async () => {
    if (!onSave || saving || !editState) return;
    let snapshot;
    try {
      snapshot = createProfessionalSaveSnapshot(editState);
      if (!snapshot) return;
    } catch (reason) {
      setActionError(reason.message || "The current draft cannot be saved.");
      return;
    }
    setSaving(true);
    setActionError("");
    try {
      const result = await onSave(snapshot.document);
      const committed = commitProfessionalSave(editState, manifest, snapshot, result);
      setEditState(committed);
    } catch (reason) {
      if (isDraftRevisionConflict(reason)) {
        setEditState((current) => markProfessionalRevisionConflict(current, reason));
      }
      setActionError(reason.message || "Could not save this website draft.");
    } finally {
      setSaving(false);
    }
  };

  const discardChanges = () => {
    if (requestInFlight || (!editState?.dirty && !hasPendingFields)) return;
    if (!window.confirm("Discard all unsaved Professional Editing changes and restore the last saved draft?")) return;
    setEditState(discardProfessionalEdits(editState));
    setPendingFields({});
    setFieldResetVersion((version) => version + 1);
    setSelectedElement(null);
    setSelectedElements([]);
    setActionError("");
  };

  const publish = async () => {
    if (!onPublish || !draftId || !editState || editState.dirty || editState.conflict || publishing || saving) return;
    setPublishing(true);
    setActionError("");
    try {
      await onPublish({ draftId, revision: editState.revision, document: editState.savedDocument });
    } catch (reason) {
      setActionError(reason.message || "Could not publish this saved draft.");
    } finally {
      setPublishing(false);
    }
  };

  if (initialization.error) {
    return <main className="professional-workspace"><section className="professional-empty" role="alert"><h2>Professional workspace could not validate this draft</h2><p>{initialization.error.message || "The selected document does not match its registered template schema."}</p><button type="button" onClick={onExit}>Return to editing options</button></section></main>;
  }

  return (
    <ProfessionalWorkspaceErrorBoundary onExit={onExit}>
      <main className="professional-workspace" data-professional-editor>
        <header className="professional-topbar">
          <button className="professional-back" type="button" aria-label="Return to editing options" onClick={onExit} disabled={requestInFlight}><ArrowLeft size={17}/> Editing modes</button>
          <div className="professional-brand"><span><Sparkles size={16}/></span><div><strong>PROFESSIONAL</strong><small>{templateName}</small></div></div>
          <div className="professional-topbar-actions">
            <span className={"professional-topbar-status" + (editState.dirty ? " is-dirty" : "")} role="status" aria-live="polite"><span className="professional-status-dot"/> {editState.conflict ? "Revision conflict" : hasPendingFields ? "Uncommitted input" : editState.dirty ? "Unsaved changes" : "All changes saved"}</span>
            <button type="button" className="professional-discard-button" onClick={discardChanges} disabled={requestInFlight || (!editState.dirty && !hasPendingFields)} title="Discard unsaved changes"><RotateCcw size={14}/>Discard</button>
            <button type="button" className="professional-save-button" onClick={save} disabled={!editState.dirty || editingLocked || hasPendingFields || !onSave}><Save size={15}/>{saving ? "Saving…" : "Save"}</button>
            <button type="button" className="professional-publish-button" onClick={publish} disabled={editState.dirty || editingLocked || hasPendingFields || !onPublish}><Send size={14}/>{publishing ? "Publishing…" : "Publish"}</button>
          </div>
        </header>

        <nav className="professional-toolbar" aria-label="Professional workspace toolbar">
          <div className="professional-toolbar-group">
            <button type="button" aria-pressed={activePanel === "layers"} aria-controls="professional-left-panel" className={activePanel === "layers" ? "is-active" : ""} onClick={() => { setActivePanel("layers"); setRightCollapsed(true); setLeftCollapsed(false); }}><Layers3 size={16}/> Layers</button>
            <button type="button" aria-pressed={activePanel === "design"} aria-controls="professional-left-panel" className={activePanel === "design" ? "is-active" : ""} onClick={() => { setActivePanel("design"); setRightCollapsed(true); setLeftCollapsed(false); }}><SlidersHorizontal size={16}/> Design</button>
          </div>
          <div className="professional-toolbar-group professional-history-controls" aria-label="Document history">
            <button type="button" aria-label="Undo" onClick={() => { setEditState(undoProfessionalEdit(editState)); setActionError(""); }} disabled={!editState.past.length || editingLocked}><Undo2 size={16}/></button>
            <button type="button" aria-label="Redo" onClick={() => { setEditState(redoProfessionalEdit(editState)); setActionError(""); }} disabled={!editState.future.length || editingLocked}><Redo2 size={16}/></button>
          </div>
          <div className="professional-viewport-switch" role="group" aria-label="Canvas viewport">
            {Object.entries(VIEWPORTS).map(([key, item]) => {
              const Icon = item.icon;
              return <button key={key} type="button" className={viewport === key ? "is-active" : ""} aria-label={"Preview " + item.label} aria-pressed={viewport === key} onClick={() => setViewport(key)} title={item.label}><Icon size={16}/><span>{item.label}</span></button>;
            })}
          </div>
          <button className="professional-panel-toggle" type="button" aria-label="Toggle inspector panel" aria-controls="professional-right-panel" onClick={() => { setLeftCollapsed(true); setRightCollapsed((value) => !value); }} aria-expanded={!rightCollapsed}><LayoutGrid size={16}/> Inspector</button>
        </nav>

        {actionError && <div className="professional-action-error" role="alert">{actionError}</div>}
        {editState.conflict && <div className="professional-conflict-note" role="alert">A newer saved revision exists. Your local work is preserved, but saving is paused. Return to My Sites, then reopen this website to load the latest saved revision.</div>}

        <div className={"professional-workspace-grid" + (leftCollapsed ? " is-left-collapsed" : "") + (rightCollapsed ? " is-right-collapsed" : "")}>
          <aside id="professional-left-panel" className="professional-panel professional-left-panel" aria-label="Workspace navigation">
            <div className="professional-panel-heading"><strong>{activePanel === "layers" ? "Page structure" : "Design system"}</strong><button type="button" onClick={() => setLeftCollapsed(true)} aria-label="Collapse left panel"><ChevronDown size={16}/></button></div>
            {activePanel === "layers" ? (
              <div className="professional-layer-list">
                {selectedSection && <div className="professional-section-order-actions" aria-label="Reorder selected section">
                  <span>Move section</span>
                  <button type="button" aria-label="Move section up" onClick={() => moveSelectedSection("up")} disabled={editingLocked || hasPendingFields || sections.findIndex((item) => item.id === selectedSection.id) === 0}><ArrowUp size={14}/></button>
                  <button type="button" aria-label="Move section down" onClick={() => moveSelectedSection("down")} disabled={editingLocked || hasPendingFields || sections.findIndex((item) => item.id === selectedSection.id) === sections.length - 1}><ArrowDown size={14}/></button>
                </div>}
                {sections.map((section, index) => <button key={section.id || index} type="button" aria-pressed={selectedSectionId === section.id} className={selectedSectionId === section.id ? "is-selected" : ""} onClick={() => { if (selectSection(section.id)) { setSelectedElement(null); setSelectedElements([]); } }}><span className="professional-layer-index">{String(index + 1).padStart(2, "0")}</span><span className="professional-layer-copy"><span>{section.label || section.name || section.type || "Section"}</span><small>{section.enabled === false ? "Hidden" : "Visible"}</small></span><ChevronRight size={14}/></button>)}
                {!sections.length && <p className="professional-panel-note">This template has no registered sections to show.</p>}
                {selectedSection && <div className="professional-element-layer-group"><div className="professional-element-layer-heading">Elements in {selectedSection.label || selectedSection.name || selectedSection.type}</div>
                  {elementLayers.filter((item) => item.sectionId === selectedSection.id).map((item) => <button key={item.sectionId + "::" + item.path} type="button" className={selectedElements.some((selected) => selected.sectionId === item.sectionId && selected.path === item.path) ? "is-selected" : ""} aria-pressed={selectedElements.some((selected) => selected.sectionId === item.sectionId && selected.path === item.path)} onClick={(event) => selectCanvasElement(item.sectionId, item.path, event)}><span className="professional-element-layer-icon">T</span><span>{item.label}</span></button>)}
                  {!elementLayers.some((item) => item.sectionId === selectedSection.id) && <p className="professional-panel-note">This section has no visible registered canvas elements.</p>}
                </div>}
              </div>
            ) : (
              <div className="professional-coming-soon"><strong>Design foundations</strong><p>Global colors, typography, spacing tokens and reusable styles will be added here after a versioned document schema is approved.</p><span>Planned for a later phase</span></div>
            )}
          </aside>

          <section className="professional-canvas-area" aria-label="Website canvas">
            <div className="professional-canvas-caption">
              <span>{VIEWPORTS[viewport].label} canvas</span>
              <div className="professional-canvas-navigation" aria-label="Canvas zoom controls">
                <button type="button" aria-label="Zoom out" title="Zoom out" onClick={() => setCanvasZoom((value) => getNextCanvasZoom(value, -1))} disabled={canvasZoom <= CANVAS_ZOOM_MIN}><ZoomOut size={14}/></button>
                <output aria-live="polite">{Math.round(canvasZoom)}%</output>
                <button type="button" aria-label="Zoom in" title="Zoom in" onClick={() => setCanvasZoom((value) => getNextCanvasZoom(value, 1))} disabled={canvasZoom >= CANVAS_ZOOM_MAX}><ZoomIn size={14}/></button>
                <button type="button" aria-label="Fit canvas to width" title="Fit canvas to width" onClick={fitCanvasToWidth}><Maximize2 size={14}/></button>
                <button type="button" className={showGrid ? "is-active" : ""} aria-label="Toggle canvas grid" aria-pressed={showGrid} title="Toggle canvas grid" onClick={() => setShowGrid((value) => !value)}><LayoutGrid size={14}/></button>
                <button type="button" className={showCenterGuides ? "is-active" : ""} aria-label="Toggle center alignment guides" aria-pressed={showCenterGuides} title="Toggle center alignment guides" onClick={() => setShowCenterGuides((value) => !value)}><Crosshair size={14}/></button>
              </div>
              <span className="professional-canvas-caption-size">{viewport === "desktop" ? "Fluid width" : VIEWPORTS[viewport].width}</span>
            </div>
            <div
                ref={canvasScrollRef}
                className={"professional-canvas-scroll is-" + viewport + (isPanning ? " is-panning" : "")}
                tabIndex={0}
                aria-label="Canvas workspace. Use Space and drag to pan, Control or Command plus plus/minus to zoom, and Escape to clear the current element selection."
                onKeyDown={handleCanvasNavigationKeyDown}
                onKeyUp={handleCanvasNavigationKeyUp}
                onBlur={() => {
                  spacePressedRef.current = false;
                  endCanvasPan();
                }}
                onPointerDown={beginCanvasPan}
                onPointerMove={moveCanvasPan}
                onPointerUp={endCanvasPan}
                onPointerCancel={endCanvasPan}
                onLostPointerCapture={endCanvasPan}
              >
                <div
                  ref={canvasFrameRef}
                  className="professional-canvas-frame"
                  style={{ width: VIEWPORTS[viewport].width, zoom: canvasZoom / 100 }}
                  onClickCapture={handleCanvasClick}
                >
                  <Renderer document={document} preview assetUrls={initialAssetUrls}/>
                  {showGrid && <div className="professional-canvas-grid-overlay" aria-hidden="true"/>}
                  {showCenterGuides && <div className="professional-canvas-center-guides" aria-hidden="true"><span/><span/></div>}
                  {selectedBounds && selectedElement && (
                    <div
                      className={"professional-selection-frame" + (selectedElements.length > 1 ? " is-multi" : "")}
                      aria-hidden="true"
                      style={{
                        left: selectedBounds.x,
                        top: selectedBounds.y,
                        width: selectedBounds.width,
                        height: selectedBounds.height
                      }}
                    >
                      <span/><span/><span/><span/><span/><span/><span/><span/>
                    </div>
                  )}
                </div>
            </div>
          </section>

          <aside id="professional-right-panel" className="professional-panel professional-right-panel" aria-label="Properties inspector">
            <div className="professional-panel-heading"><strong>Inspector</strong><button type="button" onClick={() => setRightCollapsed(true)} aria-label="Collapse inspector"><ChevronDown size={16}/></button></div>
            {selectedSection ? (
              <div className="professional-inspector-content">
                <span className="professional-inspector-kicker">SELECTED SECTION</span>
                <h2>{selectedSection.label || selectedSection.name || selectedSection.type || "Section"}</h2>
                <dl><dt>Section ID</dt><dd>{selectedSection.id || "Not assigned"}</dd><dt>Section type</dt><dd>{selectedSection.type || "Template section"}</dd></dl>
                {selectedElement?.sectionId === selectedSection.id && <div className="professional-selected-element"><span>{selectedElements.length > 1 ? selectedElements.length + " SELECTED ELEMENTS" : "SELECTED CANVAS ELEMENT"}</span><strong>{elementLayers.find((item) => item.sectionId === selectedElement.sectionId && item.path === selectedElement.path)?.label || "Registered element"}</strong><code>{selectedElement.path}</code>{selectedBounds ? <dl className="professional-element-bounds" aria-label="Measured element bounds"><dt>X</dt><dd>{selectedBounds.x}px</dd><dt>Y</dt><dd>{selectedBounds.y}px</dd><dt>W</dt><dd>{selectedBounds.width}px</dd><dt>H</dt><dd>{selectedBounds.height}px</dd></dl> : <small>Measuring the selected element…</small>}<small>{selectedElements.length > 1 ? "Combined selection bounds. Multi-selection is currently for navigation only." : "Read-only canvas measurements. These values are not saved to your website."}</small></div>}
                {selectedDefinition?.required === false && <label className="professional-field professional-field-toggle"><span>Show this section</span><input type="checkbox" checked={selectedSection.enabled !== false} disabled={editingLocked} onChange={(event) => applyOperation({ type: "set-section-enabled", sectionId: selectedSection.id, enabled: event.target.checked })}/></label>}
                <div className="professional-field-list">
                  {(selectedDefinition?.editor || []).map((field) => <ProfessionalFieldControl key={field.id + ":" + field.path + ":" + fieldResetVersion} field={field} value={readSectionField(selectedSection, field.path)} structured={["array", "object"].includes(readSectionFieldSchema(selectedDefinition, field.path)?.type)} disabled={editingLocked} onPendingChange={updatePendingField} onCommit={(value) => applyOperation({ type: "set-section-property", sectionId: selectedSection.id, path: field.path, value })}/>)}
                  {!selectedDefinition?.editor?.length && <p className="professional-panel-note">This section has no registered editable fields.</p>}
                </div>
              </div>
            ) : (
              <div className="professional-inspector-empty"><SlidersHorizontal size={22}/><strong>Nothing selected</strong><p>Choose a section from Page structure to inspect its details.</p></div>
            )}
          </aside>
        </div>
        {(leftCollapsed || rightCollapsed) && <div className="professional-reopen-controls">{leftCollapsed && <button type="button" onClick={() => setLeftCollapsed(false)}><Layers3 size={15}/> Show layers</button>}{rightCollapsed && <button type="button" onClick={() => setRightCollapsed(false)}><SlidersHorizontal size={15}/> Show inspector</button>}</div>}
        <footer className="professional-statusbar"><span><ViewportIcon size={14}/> {VIEWPORTS[viewport].label} preview</span><span>{hasPendingFields ? "Uncommitted field input" : editState.dirty ? "Unsaved document changes" : "Saved draft"} · Revision {editState.revision}</span></footer>
      </main>
    </ProfessionalWorkspaceErrorBoundary>
  );
}
