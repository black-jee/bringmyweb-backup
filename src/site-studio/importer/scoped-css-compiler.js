/**
 * Conservative CSS compiler for imported templates.
 * It scopes ordinary selectors to one renderer root and rejects executable or
 * network-importing CSS constructs. It is intentionally not a full CSS parser.
 */
const FORBIDDEN_VALUE = /expression\s*\(|javascript\s*:|vbscript\s*:|behavior\s*:|-moz-binding\s*:/i;
const SAFE_AT_RULES = new Set(["@media", "@supports", "@container", "@layer"]);
const ROOT_SELECTOR = /^(html|body|:root)(?=$|\s|\.|#|:|\[|>|\+|~)/i;

function findBlockEnd(source, openIndex) {
  let depth = 1, quote = "", comment = false, escape = false;
  for (let i = openIndex + 1; i < source.length; i += 1) {
    const char = source[i], next = source[i + 1];
    if (comment) { if (char === "*" && next === "/") { comment = false; i += 1; } continue; }
    if (quote) {
      if (escape) escape = false;
      else if (char === "\\") escape = true;
      else if (char === quote) quote = "";
      continue;
    }
    if (char === "/" && next === "*") { comment = true; i += 1; continue; }
    if (char === "'" || char === '"') { quote = char; continue; }
    if (char === "{") depth += 1;
    else if (char === "}" && --depth === 0) return i;
  }
  return -1;
}

function splitSelectors(value) {
  const parts = [];
  let start = 0, round = 0, square = 0, quote = "";
  for (let i = 0; i < value.length; i += 1) {
    const char = value[i];
    if (quote) { if (char === quote && value[i - 1] !== "\\") quote = ""; continue; }
    if (char === "'" || char === '"') { quote = char; continue; }
    if (char === "(") round += 1;
    else if (char === ")") round = Math.max(0, round - 1);
    else if (char === "[") square += 1;
    else if (char === "]") square = Math.max(0, square - 1);
    else if (char === "," && round === 0 && square === 0) { parts.push(value.slice(start, i).trim()); start = i + 1; }
  }
  parts.push(value.slice(start).trim());
  return parts.filter(Boolean);
}

function rewriteCustomElementSelector(selector) {
  let output = "", quote = "", square = 0, round = 0, changed = false;
  for (let i = 0; i < selector.length;) {
    const char = selector[i];
    if (quote) {
      output += char;
      if (char === "\\") {
        if (i + 1 < selector.length) output += selector[i + 1];
        i += 2;
        continue;
      }
      if (char === quote) quote = "";
      i += 1;
      continue;
    }
    if (char === "'" || char === '"') {
      quote = char;
      output += char;
      i += 1;
      continue;
    }
    if (char === "[") square += 1;
    else if (char === "]") square -= 1;
    else if (char === "(") round += 1;
    else if (char === ")") round -= 1;
    if (square < 0 || round < 0) return null;

    if (square === 0 && /[a-z]/i.test(char)) {
      const previous = selector[i - 1] || "";
      const startsType = i === 0 || /[\s>+~,(]/.test(previous);
      if (startsType) {
        const match = selector.slice(i).match(/^[a-z][a-z0-9]*-[a-z0-9-]*/i);
        if (match) {
          const name = match[0];
          const next = selector[i + name.length] || "";
          if (!next || /[\s>+~.#:[\]),]/.test(next)) {
            output += '[data-imported-source-tag="' + name.toLowerCase() + '"]';
            i += name.length;
            changed = true;
            continue;
          }
        }
      }
    }
    output += char;
    i += 1;
  }
  if (quote || square !== 0 || round !== 0) return null;
  return changed ? output : selector;
}

function safeDeclarations(body, warnings) {
  const kept = [];
  for (const raw of body.split(";")) {
    const index = raw.indexOf(":");
    if (index < 1) continue;
    const property = raw.slice(0, index).trim();
    const value = raw.slice(index + 1).trim();
    if (!property || !value) continue;
    // Imported CSS must not trigger browser requests to arbitrary remote,
    // local-file, or data resources. Images/fonts use owner-managed assets.
    if (/^(behavior|-moz-binding)$/i.test(property) || FORBIDDEN_VALUE.test(value) || (/url\s*\(/i.test(value) || value.includes("\\"))) {
      warnings.push({ code: "unsafe_css_declaration_removed", detail: property });
      continue;
    }
    kept.push(property + ":" + value);
  }
  return kept.join(";");
}

function compileKeyframes(body, warnings) {
  let output = "", cursor = 0;
  while (cursor < body.length) {
    while (/\s/.test(body[cursor] || "")) cursor += 1;
    if (cursor >= body.length) break;
    const open = body.indexOf("{", cursor);
    if (open < 0) { warnings.push({ code: "invalid_keyframe_rule", detail: "Incomplete keyframe." }); break; }
    const end = findBlockEnd(body, open);
    if (end < 0) { warnings.push({ code: "invalid_keyframe_rule", detail: "Unclosed keyframe." }); break; }
    const selector = body.slice(cursor, open).trim();
    if (/^(from|to|(?:\d+(?:\.\d+)?%)(?:\s*,\s*(?:\d+(?:\.\d+)?%))*)$/i.test(selector)) {
      const declarations = safeDeclarations(body.slice(open + 1, end), warnings);
      if (declarations) output += selector + "{" + declarations + "}";
    } else warnings.push({ code: "invalid_keyframe_selector", detail: selector.slice(0, 80) });
    cursor = end + 1;
  }
  return output;
}

function compileRules(source, scope, warnings, depth = 0) {
  if (depth > 12) { warnings.push({ code: "css_nesting_limit", detail: "Nested CSS at-rule limit reached." }); return ""; }
  let output = "", cursor = 0;
  while (cursor < source.length) {
    while (/\s/.test(source[cursor] || "") || (source[cursor] === "/" && source[cursor + 1] === "*")) {
      if (source[cursor] === "/" && source[cursor + 1] === "*") {
        const endComment = source.indexOf("*/", cursor + 2);
        cursor = endComment < 0 ? source.length : endComment + 2;
      } else cursor += 1;
    }
    if (cursor >= source.length) break;
    const open = source.indexOf("{", cursor);
    const semicolon = source.indexOf(";", cursor);
    if (semicolon >= 0 && (open < 0 || semicolon < open) && source.slice(cursor, semicolon).trim().startsWith("@")) {
      const statement = source.slice(cursor, semicolon).trim();
      warnings.push({ code: "unsupported_css_at_rule", detail: statement.slice(0, 100) });
      cursor = semicolon + 1;
      continue;
    }
    if (open < 0) {
      if (source.slice(cursor).trim()) warnings.push({ code: "css_rule_ignored", detail: "Incomplete CSS rule." });
      break;
    }
    const end = findBlockEnd(source, open);
    if (end < 0) { warnings.push({ code: "css_rule_ignored", detail: "Unclosed CSS block." }); break; }
    const prelude = source.slice(cursor, open).trim();
    const body = source.slice(open + 1, end);
    if (prelude.startsWith("@")) {
      const atName = prelude.match(/^@[a-z-]+/i)?.[0]?.toLowerCase() || "";
      if (SAFE_AT_RULES.has(atName)) output += prelude + "{" + compileRules(body, scope, warnings, depth + 1) + "}";
      else if (/^@keyframes\s+[\w-]+$/i.test(prelude) || /^@-webkit-keyframes\s+[\w-]+$/i.test(prelude)) output += prelude + "{" + compileKeyframes(body, warnings) + "}";
      else if (/^@font-face$/i.test(prelude)) output += "@font-face{" + safeDeclarations(body, warnings) + "}";
      else warnings.push({ code: "unsupported_css_at_rule", detail: prelude.slice(0, 100) });
    } else {
      const selectors = splitSelectors(prelude).flatMap((selector) => {
        const rewritten = rewriteCustomElementSelector(selector);
        if (rewritten === null) {
          warnings.push({ code: "unsupported_css_selector", detail: selector.slice(0, 100) });
          return [];
        }
        if (ROOT_SELECTOR.test(rewritten)) return [scope + rewritten.replace(ROOT_SELECTOR, "").trimStart()];
        return [scope + " " + rewritten];
      });
      const declarations = safeDeclarations(body, warnings);
      if (selectors.length && declarations) output += selectors.join(",") + "{" + declarations + "}";
    }
    cursor = end + 1;
  }
  return output;
}

export function compileScopedCss(cssSource, scopeId) {
  if (typeof cssSource !== "string") throw new TypeError("CSS source must be text.");
  if (cssSource.length > 1_000_000) throw new RangeError("CSS source exceeds the 1 MB import limit.");
  if (!/^[a-z][a-z0-9_-]{2,48}$/i.test(String(scopeId || ""))) throw new TypeError("A stable CSS scope ID is required.");
  const scope = '[data-site-studio-import="' + scopeId + '"]';
  const warnings = [];
  const source = cssSource.replace(/\/\*[\s\S]*?\*\//g, "");
  const css = compileRules(source, scope, warnings);
  return Object.freeze({ css, scope, warnings, safe: warnings.length === 0 });
}
