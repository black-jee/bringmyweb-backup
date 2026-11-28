export const ADVANCED_EDITOR_SCHEMA_VERSION = 1;
export const ADVANCED_VIEWPORTS = Object.freeze(["desktop", "tablet", "mobile"]);

const clone = (value) => JSON.parse(JSON.stringify(value));

export function ensureAdvancedEditorState(document) {
  if (!document || typeof document !== "object" || Array.isArray(document)) {
    throw new TypeError("A site document is required.");
  }
  const next = clone(document);
  const metadata = next.metadata && typeof next.metadata === "object" && !Array.isArray(next.metadata)
    ? next.metadata
    : {};
  const existing = metadata.advancedEditor && typeof metadata.advancedEditor === "object"
    ? metadata.advancedEditor
    : {};
  const elements = existing.elements && typeof existing.elements === "object" && !Array.isArray(existing.elements)
    ? existing.elements
    : {};
  for (const section of Array.isArray(next.sections) ? next.sections : []) {
    if (!section?.id) continue;
    const previous = elements[section.id] && typeof elements[section.id] === "object" ? elements[section.id] : {};
    const responsive = previous.responsive && typeof previous.responsive === "object" ? previous.responsive : {};
    elements[section.id] = {
      ...previous,
      visible: previous.visible !== false,
      locked: previous.locked === true,
      order: Number.isInteger(previous.order) ? previous.order : next.sections.indexOf(section),
      responsive: {
        desktop: responsive.desktop && typeof responsive.desktop === "object" ? responsive.desktop : {},
        tablet: responsive.tablet && typeof responsive.tablet === "object" ? responsive.tablet : {},
        mobile: responsive.mobile && typeof responsive.mobile === "object" ? responsive.mobile : {}
      },
      responsiveElementLayouts: previous.responsiveElementLayouts && typeof previous.responsiveElementLayouts === "object"
        ? previous.responsiveElementLayouts
        : { desktop: {}, tablet: {}, mobile: {} }
    };
  }
  return {
    ...next,
    metadata: {
      ...metadata,
      advancedEditor: {
        ...existing,
        schemaVersion: ADVANCED_EDITOR_SCHEMA_VERSION,
        elements
      }
    }
  };
}

const parsePropertyPath = (path) => {
  if (typeof path !== "string" || !path.startsWith("props.")) {
    throw new TypeError("Only manifest-declared section properties can be edited.");
  }
  const segments = path.slice(6).split(".");
  if (!segments.length || segments.some((segment) =>
    !/^(?:[A-Za-z][A-Za-z0-9_]*|0|[1-9][0-9]*|@[A-Za-z0-9_-]{1,40})$/.test(segment)
  )) throw new TypeError("The property path is invalid.");
  return segments;
};

export function isValidElementPropertyPath(path) {
  try {
    parsePropertyPath(path);
    return true;
  } catch {
    return false;
  }
}

export function updateSectionProperty(document, sectionId, path, value) {
  const keys = parsePropertyPath(path);
  const next = clone(document);
  const index = next.sections.findIndex((section) => section.id === sectionId);
  if (index < 0) throw new Error("The selected section no longer exists.");
  const update = (current, depth) => {
    const key = keys[depth];
    if (Array.isArray(current)) {
      let itemIndex;
      if (key.startsWith("@")) {
        const id = key.slice(1);
        const matches = current.reduce((found, item, position) => item?.id === id ? [...found, position] : found, []);
        if (matches.length !== 1) throw new TypeError(matches.length ? "The collection item ID is ambiguous." : "The collection item no longer exists.");
        [itemIndex] = matches;
      } else if (/^(?:0|[1-9][0-9]*)$/.test(key) && Number(key) < current.length) {
        itemIndex = Number(key);
      } else throw new TypeError("The collection item path is invalid.");
      const result = current.slice();
      result[itemIndex] = depth === keys.length - 1 ? value : update(current[itemIndex], depth + 1);
      return result;
    }
    if (!current || typeof current !== "object" || !/^[A-Za-z][A-Za-z0-9_]*$/.test(key)) {
      throw new TypeError("The property path does not match the document structure.");
    }
    if (depth === keys.length - 1) return { ...current, [key]: value };
    if (!Object.prototype.hasOwnProperty.call(current, key)) throw new TypeError("The property path does not exist.");
    return { ...current, [key]: update(current[key], depth + 1) };
  };
  next.sections[index] = { ...next.sections[index], props: update(next.sections[index].props || {}, 0) };
  return next;
}

export function moveSection(document, sectionId, direction) {
  if (direction !== "up" && direction !== "down") throw new TypeError("Section movement must be up or down.");
  const index = document.sections.findIndex((section) => section.id === sectionId);
  if (index < 0) throw new Error("The selected section no longer exists.");
  const nextIndex = index + (direction === "up" ? -1 : 1);
  if (nextIndex < 0 || nextIndex >= document.sections.length) return document;
  const sections = document.sections.slice();
  [sections[index], sections[nextIndex]] = [sections[nextIndex], sections[index]];
  return { ...document, sections };
}


export function updateSectionEditorState(document, sectionId, patch) {
  if (!patch || typeof patch !== "object" || Array.isArray(patch)) throw new TypeError("An editor state patch is required.");
  const allowed = new Set(["visible", "locked"]);
  for (const [key, value] of Object.entries(patch)) {
    if (!allowed.has(key)) throw new TypeError("Unsupported section editor state property.");
    if (typeof value !== "boolean") throw new TypeError("Section editor state values must be boolean.");
  }
  const next = ensureAdvancedEditorState(document);
  const current = next.metadata.advancedEditor.elements[sectionId];
  if (!current) throw new Error("The selected section no longer exists.");
  next.metadata.advancedEditor.elements[sectionId] = { ...current, ...patch };
  return next;
}


export function reorderSection(document, sourceId, targetId) {
  if (sourceId === targetId) return document;
  const sourceIndex = document.sections.findIndex((section) => section.id === sourceId);
  const targetIndex = document.sections.findIndex((section) => section.id === targetId);
  if (sourceIndex < 0 || targetIndex < 0) throw new Error("A dragged section no longer exists.");
  const sections = document.sections.slice();
  const [moved] = sections.splice(sourceIndex, 1);
  sections.splice(targetIndex, 0, moved);
  return { ...document, sections };
}


export function resolveElementEditorState(sectionEditorState, elementPath) {
  const state = sectionEditorState?.elementStates?.[elementPath];
  return {
    visible: state?.visible !== false,
    locked: state?.locked === true
  };
}

export function updateElementEditorState(document, sectionId, elementPath, patch) {
  try { parsePropertyPath(elementPath); } catch { throw new TypeError("A valid template element path is required."); }
  if (!patch || typeof patch !== "object" || Array.isArray(patch)) throw new TypeError("An element editor state patch is required.");
  const allowed = new Set(["visible", "locked"]);
  for (const [key, value] of Object.entries(patch)) {
    if (!allowed.has(key)) throw new TypeError("Unsupported element editor state property.");
    if (typeof value !== "boolean") throw new TypeError("Element editor state values must be boolean.");
  }
  const next = ensureAdvancedEditorState(document);
  const section = next.sections.find((item) => item.id === sectionId);
  if (!section) throw new Error("The selected section no longer exists.");
  const state = next.metadata.advancedEditor.elements[sectionId];
  const current = resolveElementEditorState(state, elementPath);
  state.elementStates = {
    ...(state.elementStates || {}),
    [elementPath]: { ...(state.elementStates?.[elementPath] || {}), ...current, ...patch }
  };
  return next;
}



const elementPathExists = (root, path) => {
  let current = root;
  for (const segment of parsePropertyPath(path)) {
    if (Array.isArray(current)) {
      if (segment.startsWith("@")) {
        const matches = current.filter((item) => item?.id === segment.slice(1));
        if (matches.length !== 1) return false;
        current = matches[0];
      } else if (/^(?:0|[1-9][0-9]*)$/.test(segment) && Number(segment) < current.length) {
        current = current[Number(segment)];
      } else return false;
    } else if (current && typeof current === "object" && Object.prototype.hasOwnProperty.call(current, segment)) {
      current = current[segment];
    } else return false;
  }
  return true;
};

export function resolveElementGroups(sectionEditorState) {
  return Array.isArray(sectionEditorState?.namedGroups)
    ? sectionEditorState.namedGroups.filter((group) => group && typeof group.id === "string" && typeof group.name === "string" && Array.isArray(group.paths))
    : [];
}

export function createElementGroup(document, sectionId, groupId, name, paths) {
  if (typeof groupId !== "string" || !/^group_[A-Za-z0-9_-]{1,64}$/.test(groupId)) throw new TypeError("A valid element group ID is required.");
  const normalizedName = typeof name === "string" ? name.trim() : "";
  if (!normalizedName || normalizedName.length > 48) throw new TypeError("Group names must contain 1 to 48 characters.");
  if (!Array.isArray(paths) || paths.length < 2 || paths.length > 100) throw new TypeError("Select between 2 and 100 elements to create a group.");
  if (new Set(paths).size !== paths.length) throw new TypeError("Group element paths must be unique.");
  const next = ensureAdvancedEditorState(document);
  const section = next.sections.find((item) => item.id === sectionId);
  if (!section) throw new Error("The selected section no longer exists.");
  if (paths.some((path) => !elementPathExists(section.props || {}, path))) throw new TypeError("Every group member must exist in the selected section.");
  const state = next.metadata.advancedEditor.elements[sectionId];
  const groups = resolveElementGroups(state);
  if (groups.some((group) => group.id === groupId)) throw new TypeError("An element group with this ID already exists.");
  if (groups.some((group) => group.name.toLocaleLowerCase() === normalizedName.toLocaleLowerCase())) throw new TypeError("A group with this name already exists in this section.");
  state.namedGroups = [...groups, { id: groupId, name: normalizedName, paths: [...paths] }];
  return next;
}

export function renameElementGroup(document, sectionId, groupId, name) {
  const normalizedName = typeof name === "string" ? name.trim() : "";
  if (!normalizedName || normalizedName.length > 48) throw new TypeError("Group names must contain 1 to 48 characters.");
  const next = ensureAdvancedEditorState(document);
  const state = next.metadata.advancedEditor.elements[sectionId];
  if (!state) throw new Error("The selected section no longer exists.");
  const groups = resolveElementGroups(state);
  if (!groups.some((group) => group.id === groupId)) throw new Error("The selected element group no longer exists.");
  if (groups.some((group) => group.id !== groupId && group.name.toLocaleLowerCase() === normalizedName.toLocaleLowerCase())) throw new TypeError("A group with this name already exists in this section.");
  state.namedGroups = groups.map((group) => group.id === groupId ? { ...group, name: normalizedName } : group);
  return next;
}

export function deleteElementGroup(document, sectionId, groupId) {
  const next = ensureAdvancedEditorState(document);
  const state = next.metadata.advancedEditor.elements[sectionId];
  if (!state) throw new Error("The selected section no longer exists.");
  const groups = resolveElementGroups(state);
  if (!groups.some((group) => group.id === groupId)) throw new Error("The selected element group no longer exists.");
  state.namedGroups = groups.filter((group) => group.id !== groupId);
  return next;
}


export function reorderElementLayers(document, sectionId, orderedPaths) {
  if (!Array.isArray(orderedPaths) || orderedPaths.length > 500) throw new TypeError("A valid ordered element path list is required.");
  const unique = new Set();
  for (const path of orderedPaths) {
    try { parsePropertyPath(path); } catch { throw new TypeError("Every layer must use a valid template element path."); }
    if (unique.has(path)) throw new TypeError("Element layer paths must be unique.");
    unique.add(path);
  }
  const next = ensureAdvancedEditorState(document);
  const section = next.sections.find((item) => item.id === sectionId);
  if (!section) throw new Error("The selected section no longer exists.");
  if (orderedPaths.some((path) => !elementPathExists(section.props || {}, path))) {
    throw new TypeError("Every layer path must exist in the selected section.");
  }
  const state = next.metadata.advancedEditor.elements[sectionId];
  const elementStates = { ...(state.elementStates || {}) };
  orderedPaths.forEach((path, index) => {
    const current = resolveElementEditorState(state, path);
    elementStates[path] = { ...current, order: orderedPaths.length - index };
  });
  state.elementStates = elementStates;
  return next;
}


export function sanitizeElementLayout(layout) {
  const source = layout && typeof layout === "object" && !Array.isArray(layout) ? layout : {};
  const finite = (value, min, max) => {
    const number = Number(value);
    return Number.isFinite(number) ? Math.max(min, Math.min(max, number)) : 0;
  };
  return {
    x: finite(source.x, -2000, 2000),
    y: finite(source.y, -2000, 2000),
    rotation: finite(source.rotation, -180, 180),
    width: finite(source.width, 0, 2000),
    height: finite(source.height, 0, 2000)
  };
}

export function resolveElementLayout(sectionEditorState, elementPath, viewport = "desktop") {
  if (!ADVANCED_VIEWPORTS.includes(viewport)) throw new TypeError("Unsupported viewport.");
  const base = sectionEditorState?.elementLayouts?.[elementPath] || {};
  if (viewport === "desktop") return base;
  const override = sectionEditorState?.responsiveElementLayouts?.[viewport]?.[elementPath] || {};
  return { ...base, ...override };
}

export function hasResponsiveElementOverride(sectionEditorState, elementPath, viewport) {
  if (!["tablet", "mobile"].includes(viewport)) return false;
  const override = sectionEditorState?.responsiveElementLayouts?.[viewport]?.[elementPath];
  return Boolean(override && typeof override === "object" && Object.keys(override).length);
}

export function resetResponsiveElementLayout(document, sectionId, elementPath, viewport) {
  if (!["tablet", "mobile"].includes(viewport)) throw new TypeError("Only tablet and mobile overrides can be reset.");
  try { parsePropertyPath(elementPath); } catch { throw new TypeError("A valid template element path is required."); }
  const next = ensureAdvancedEditorState(document);
  const state = next.metadata.advancedEditor.elements[sectionId];
  if (!state) throw new Error("The selected section no longer exists.");
  const layouts = { ...(state.responsiveElementLayouts?.[viewport] || {}) };
  delete layouts[elementPath];
  next.metadata.advancedEditor.elements[sectionId] = {
    ...state,
    responsiveElementLayouts: { ...(state.responsiveElementLayouts || {}), [viewport]: layouts }
  };
  return next;
}

export function updateElementLayout(document, sectionId, elementPath, patch, viewport = "desktop") {
  try { parsePropertyPath(elementPath); } catch { throw new TypeError("A valid template element path is required."); }
  if (!ADVANCED_VIEWPORTS.includes(viewport)) throw new TypeError("Unsupported viewport.");
  if (!patch || typeof patch !== "object" || Array.isArray(patch)) throw new TypeError("An element layout patch is required.");
  const allowed = new Set(["x", "y", "rotation", "width", "height"]);
  for (const [key, value] of Object.entries(patch)) {
    if (!allowed.has(key) || typeof value !== "number" || !Number.isFinite(value)) throw new TypeError("Unsupported element layout value.");
    if (key === "x" || key === "y") {
      if (Math.abs(value) > 2000) throw new RangeError("Element movement must stay within 2000 pixels.");
    } else if (key === "rotation") {
      if (value < -180 || value > 180) throw new RangeError("Rotation must be between -180 and 180 degrees.");
    } else if (key === "width" && value !== 0 && (value < 40 || value > 2000)) {
      throw new RangeError("Element width must be between 40 and 2000 pixels.");
    } else if (key === "height" && value !== 0 && (value < 24 || value > 2000)) {
      throw new RangeError("Element height must be between 24 and 2000 pixels.");
    }
  }
  const next = ensureAdvancedEditorState(document);
  const section = next.sections.find((item) => item.id === sectionId);
  if (!section) throw new Error("The selected section no longer exists.");
  const state = next.metadata.advancedEditor.elements[sectionId];
  if (viewport === "desktop") {
    state.elementLayouts = { ...(state.elementLayouts || {}), [elementPath]: { ...(state.elementLayouts?.[elementPath] || {}), ...patch } };
  } else {
    const viewportLayouts = state.responsiveElementLayouts?.[viewport] || {};
    state.responsiveElementLayouts = {
      ...(state.responsiveElementLayouts || {}),
      [viewport]: { ...viewportLayouts, [elementPath]: { ...(viewportLayouts[elementPath] || {}), ...patch } }
    };
  }
  return next;
}

export function updateResponsiveSectionStyle(document, sectionId, viewport, patch) {
  if (!ADVANCED_VIEWPORTS.includes(viewport)) throw new TypeError("Unsupported viewport.");
  if (!patch || typeof patch !== "object" || Array.isArray(patch)) throw new TypeError("A style patch is required.");
  const allowed = new Set(["width", "minHeight", "padding", "gap", "columns", "align", "justify"]);
  for (const key of Object.keys(patch)) {
    if (!allowed.has(key)) throw new TypeError("Unsupported responsive property: " + key);
    const value = patch[key];
    if (typeof value === "string" && (value.length > 64 || /[<>;{}]|url\s*\(|expression\s*\(/i.test(value))) {
      throw new TypeError("Unsafe style values are not allowed.");
    }
    if (typeof value !== "string" && (typeof value !== "number" || !Number.isFinite(value))) throw new TypeError("Responsive values must be text or finite numbers.");
    if (key === "columns" && value !== "" && (!Number.isInteger(Number(value)) || Number(value) < 1 || Number(value) > 4)) {
      throw new TypeError("Grid columns must be an integer from 1 to 4.");
    }
    if (["padding", "gap", "minHeight"].includes(key) && typeof value === "number" && (value < 0 || value > 2000)) {
      throw new TypeError("Responsive dimensions must be between 0 and 2000.");
    }
    if (key === "align" && !["", "start", "center", "end", "stretch"].includes(value)) throw new TypeError("Unsupported alignment value.");
    if (key === "justify" && !["", "start", "center", "end", "space-between", "space-around"].includes(value)) throw new TypeError("Unsupported justification value.");
  }
  const next = ensureAdvancedEditorState(document);
  const section = next.sections.find((item) => item.id === sectionId);
  if (!section) throw new Error("The selected section no longer exists.");
  const current = next.metadata.advancedEditor.elements[sectionId];
  next.metadata.advancedEditor.elements[sectionId] = {
    ...current,
    responsive: {
      ...current.responsive,
      [viewport]: { ...current.responsive[viewport], ...patch }
    }
  };
  return next;
}
