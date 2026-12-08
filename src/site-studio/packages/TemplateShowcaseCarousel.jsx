import { buildCatalogueSamplePreview } from "./sample-preview.js";
import React, { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { ChevronLeft, ChevronRight, Pause, Play } from "lucide-react";
import { resolveTemplateShowcase } from "./showcase-resolver.js";
import { buildShowcaseSectionPreviewDocument } from "./showcase-preview-document.js";
import { templatePreviewPreparationQueue } from "./preview-preparation-queue.js";
import "./showcase-carousel.css";

const PREVIEW_STYLE_MODULES = import.meta.glob("./*/*.css", { query: "?inline", import: "default" });

export function TemplateShowcaseCarousel({
  templatePackage,
  document,
  assetUrls = {},
  className = "",
  ariaLabel = "Website section showcase",
  loadOnView = true,
  sampleCatalogue = false
}) {
  const viewportRef = useRef(null);
  const iframeRef = useRef(null);
  const touchStartRef = useRef(null);
  const [shouldMount, setShouldMount] = useState(!loadOnView);
  const [scale, setScale] = useState(0.25);
  const [activeIndex, setActiveIndex] = useState(0);
  const [frameLoaded, setFrameLoaded] = useState(false);
  const [failed, setFailed] = useState(false);
  const [isAutoPlaying, setIsAutoPlaying] = useState(false);
  const [isHovered, setIsHovered] = useState(false);
  const [isFocused, setIsFocused] = useState(false);

  const showcase = useMemo(
    () => resolveTemplateShowcase({ manifest: templatePackage?.manifest, document }),
    [templatePackage, document]
  );

  const preview = templatePackage?.preview || {};
  const stylesheets = Array.isArray(preview.stylesheets) ? preview.stylesheets : [];
  const [renderResult, setRenderResult] = useState({ markup: "", packageStyles: "", error: "", ready: false });

  useEffect(() => {
    if (!shouldMount) return undefined;
    let active = true;
    setRenderResult({ markup: "", packageStyles: "", error: "", ready: false });
    const preparePreview = async () => {
      try {
        if (!templatePackage?.Renderer || !stylesheets.length) throw new Error("Preview styles are not configured.");
        const { renderToStaticMarkup } = await import("react-dom/server");
        const packageStyles = (await Promise.all(stylesheets.map(async (path) => {
          const key = path.replace(/^\.\/packages\//, "./");
          const loadStyles = PREVIEW_STYLE_MODULES[key];
          if (typeof loadStyles !== "function") throw new Error("A registered preview stylesheet is unavailable.");
          const css = await loadStyles();
          if (typeof css !== "string") throw new Error("A registered preview stylesheet is unavailable.");
          return css.replace(/@import\s+[^;]+;/g, "");
        }))).join("\n");
        const display = sampleCatalogue ? buildCatalogueSamplePreview(templatePackage.manifest.packageId, document, assetUrls, true) : null;
        const markup = renderToStaticMarkup(
          display ? <templatePackage.Renderer document={display.document} preview assetUrls={display.assetUrls} /> : <templatePackage.Renderer document={document} preview assetUrls={assetUrls} />
        );
        if (active) setRenderResult({ markup, packageStyles, error: "", ready: true });
      } catch {
        if (active) setRenderResult({ markup: "", packageStyles: "", error: "This website preview is temporarily unavailable.", ready: true });
      }
    };
    const cancelQueuedPreparation = templatePreviewPreparationQueue.schedule(preparePreview);
    return () => {
      active = false;
      cancelQueuedPreparation();
    };
  }, [shouldMount, templatePackage, document, assetUrls, stylesheets, sampleCatalogue]);

  const activeSlide = showcase.slides[activeIndex] || null;
  const srcDoc = useMemo(() => {
    if (!activeSlide || !renderResult.ready || renderResult.error) return "";
    return buildShowcaseSectionPreviewDocument({
      markup: renderResult.markup,
      packageStyles: renderResult.packageStyles,
      fontStylesheet: preview.fontStylesheet,
      sectionType: activeSlide.type
    });
  }, [activeSlide, renderResult, preview.fontStylesheet]);

  useEffect(() => {
    if (typeof window.matchMedia !== "function") return undefined;
    const media = window.matchMedia("(prefers-reduced-motion: reduce)");
    const syncMotionPreference = () => { if (media.matches) setIsAutoPlaying(false); };
    syncMotionPreference();
    media.addEventListener?.("change", syncMotionPreference);
    return () => media.removeEventListener?.("change", syncMotionPreference);
  }, []);

  useEffect(() => {
    if (!shouldMount || !isAutoPlaying || isHovered || isFocused || showcase.slides.length < 2) return undefined;
    const timer = window.setInterval(() => {
      setActiveIndex((current) => (current + 1) % showcase.slides.length);
    }, 5200);
    return () => window.clearInterval(timer);
  }, [shouldMount, isAutoPlaying, isHovered, isFocused, showcase.slides.length]);

  useEffect(() => {
    const node = viewportRef.current;
    if (!node || shouldMount) return undefined;
    if (typeof IntersectionObserver === "undefined") { setShouldMount(true); return undefined; }
    const observer = new IntersectionObserver((entries) => {
      if (entries.some((entry) => entry.isIntersecting)) {
        setShouldMount(true);
        observer.disconnect();
      }
    }, { rootMargin: "120px" });
    observer.observe(node);
    return () => observer.disconnect();
  }, [shouldMount]);

  useEffect(() => {
    const node = viewportRef.current;
    if (!node) return undefined;
    const measure = () => {
      const width = node.clientWidth;
      if (width > 0) setScale(Math.min(0.42, Math.max(0.14, width / 1440)));
    };
    measure();
    if (typeof ResizeObserver === "undefined") {
      window.addEventListener("resize", measure);
      return () => window.removeEventListener("resize", measure);
    }
    const observer = new ResizeObserver(measure);
    observer.observe(node);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    setActiveIndex(0);
    setFrameLoaded(false);
    setFailed(false);
  }, [document, templatePackage]);

  useEffect(() => {
    setFrameLoaded(false);
    setFailed(false);
  }, [activeIndex]);

  useLayoutEffect(() => {
    if (!activeSlide) return undefined;
    const handleShowcaseMessage = (event) => {
      if (event.source !== iframeRef.current?.contentWindow) return;
      const message = event.data;
      if (!message || message.sectionType !== activeSlide.type) return;
      if (message.type === "site-studio-showcase-ready") setFrameLoaded(true);
      if (message.type === "site-studio-showcase-missing") setFailed(true);
    };
    // Subscribe as soon as the iframe is committed, before its srcDoc can
    // finish loading and send the readiness handshake.
    window.addEventListener("message", handleShowcaseMessage);
    return () => window.removeEventListener("message", handleShowcaseMessage);
  }, [activeSlide]);

  const goTo = (index) => {
    if (showcase.slides.length < 2) return;
    const nextIndex = Math.max(0, Math.min(showcase.slides.length - 1, index));
    if (nextIndex === activeIndex) return;
    setFrameLoaded(false);
    setFailed(false);
    setActiveIndex(nextIndex);
  };

  const move = (direction) => {
    if (showcase.slides.length < 2) return;
    goTo((activeIndex + direction + showcase.slides.length) % showcase.slides.length);
  };

  const handleTouchStart = (event) => {
    const touch = event.touches?.[0];
    if (!touch) return;
    touchStartRef.current = { x: touch.clientX, y: touch.clientY };
  };

  const handleTouchEnd = (event) => {
    const start = touchStartRef.current;
    touchStartRef.current = null;
    const touch = event.changedTouches?.[0];
    if (!start || !touch || showcase.slides.length < 2) return;
    const deltaX = touch.clientX - start.x;
    const deltaY = touch.clientY - start.y;
    if (Math.abs(deltaX) < 44 || Math.abs(deltaX) < Math.abs(deltaY) * 1.2) return;
    move(deltaX < 0 ? 1 : -1);
  };

  return <div
    ref={viewportRef}
    className={"studio-smart-showcase " + className + (frameLoaded ? "" : " is-loading")}
    role="group"
    aria-label={ariaLabel}
    onPointerEnter={() => setIsHovered(true)}
    onPointerLeave={() => setIsHovered(false)}
    onFocusCapture={() => setIsFocused(true)}
    onBlurCapture={(event) => { if (!event.currentTarget.contains(event.relatedTarget)) setIsFocused(false); }}
    onTouchStart={handleTouchStart}
    onTouchEnd={handleTouchEnd}
    onTouchCancel={() => { touchStartRef.current = null; }}
  >
    {!shouldMount && <span className="studio-smart-showcase-placeholder is-skeleton" aria-hidden="true"><i/><i/><i/></span>}
    {shouldMount && renderResult.error && <span className="studio-smart-showcase-message" role="status">{renderResult.error}</span>}
    {shouldMount && !renderResult.error && !activeSlide && <span className="studio-smart-showcase-message" role="status">No preview sections are available yet</span>}
    {shouldMount && renderResult.ready && activeSlide && !renderResult.error && !failed && <iframe
      ref={iframeRef}
      key={activeSlide.id || activeSlide.type}
      title={ariaLabel + " — " + activeSlide.label}
      srcDoc={srcDoc}
      sandbox="allow-scripts"
      referrerPolicy="no-referrer"
      tabIndex={-1}
      aria-hidden="true"
      loading="lazy"
      scrolling="no"
      onError={() => setFailed(true)}
      style={{ transform: "scale(" + scale + ")" }}
    />}
    {shouldMount && !renderResult.ready && <span className="studio-smart-showcase-placeholder is-skeleton" aria-hidden="true"><i/><i/><i/></span>}
    {shouldMount && renderResult.ready && activeSlide && !frameLoaded && !failed && <span className="studio-smart-showcase-placeholder is-skeleton" aria-hidden="true"><i/><i/><i/></span>}
    {failed && <span className="studio-smart-showcase-message" role="status">Preview temporarily unavailable</span>}

    {showcase.slides.length > 1 && <div className="studio-smart-showcase-controls" aria-label="Website preview sections">
      <button type="button" className="studio-smart-showcase-autoplay" onClick={() => setIsAutoPlaying((playing) => !playing)} aria-label={isAutoPlaying ? "Pause automatic preview" : "Play automatic preview"} title={isAutoPlaying ? "Pause automatic preview" : "Play automatic preview"}>{isAutoPlaying ? <Pause size={12}/> : <Play size={12}/>}</button>
      <button type="button" className="studio-smart-showcase-arrow" onClick={() => move(-1)} aria-label="Previous website section"><ChevronLeft size={15}/></button>
      <span className="studio-smart-showcase-count" aria-live="polite">{activeIndex + 1} / {showcase.slides.length}</span>
      <span className="studio-smart-showcase-label">{activeSlide?.label}</span>
      <div className="studio-smart-showcase-pagination" role="group" aria-label="Choose website preview section">
        {showcase.slides.map((slide, index) => <button
          key={slide.id || slide.type}
          type="button"
          className={"studio-smart-showcase-dot" + (index === activeIndex ? " is-active" : "")}
          onClick={() => goTo(index)}
          aria-label={"Show " + slide.label + " section"}
          aria-current={index === activeIndex ? "step" : undefined}
          title={slide.label}
        />)}
      </div>
      <button type="button" className="studio-smart-showcase-arrow" onClick={() => move(1)} aria-label="Next website section"><ChevronRight size={15}/></button>
    </div>}
    {showcase.actions.length > 0 && <div className="studio-smart-showcase-actions" aria-label="Configured website actions">
      {showcase.actions.map((action) => <span key={action.type + action.sectionId} title={action.message || action.label} aria-label={action.message ? action.label + " message: " + action.message : action.label + " available"}>{action.label}{action.message ? " · “" + action.message + "”" : " available"}</span>)}
    </div>}
  </div>;
}
