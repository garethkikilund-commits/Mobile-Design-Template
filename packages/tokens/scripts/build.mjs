// Builds CSS custom properties and a typed JS module from the DTCG token sources in ../src.
// Sources follow the Design Tokens Community Group format (*.tokens.json): "$value", "$type", "{group.token}" aliases.
// No dependencies: runs on plain Node 20+. Usage: node scripts/build.mjs
import { readFileSync, writeFileSync, mkdirSync, readdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const NS = "com.mobile-template";
const errors = [];

// Files are read in this order, which is also the order of the generated CSS.
const FILES = [
  "color.primitives.tokens.json",
  "color.semantic.tokens.json",
  "sizing.tokens.json",
  "typography.tokens.json",
  "effects.tokens.json",
  ...readdirSync(join(root, "src", "components"))
    .filter((f) => f.endsWith(".tokens.json"))
    .sort()
    .map((f) => `components/${f}`),
];

// ---- load: flatten every file into one map keyed by dotted path ----
const tokens = new Map(); // path -> { path, type, value, ext, file }
function walk(node, path, inheritedType, file) {
  for (const [key, child] of Object.entries(node)) {
    if (key.startsWith("$")) continue;
    if (child === null || typeof child !== "object") {
      errors.push(`${file}: ${[...path, key].join(".")} is not a token or a group`);
      continue;
    }
    const childPath = [...path, key];
    const type = child.$type ?? inheritedType;
    if ("$value" in child) {
      const id = childPath.join(".");
      if (tokens.has(id)) errors.push(`${file}: duplicate token ${id} (also in ${tokens.get(id).file})`);
      tokens.set(id, { id, path: childPath, type, value: child.$value, ext: child.$extensions?.[NS], file });
    } else {
      walk(child, childPath, type, file);
    }
  }
}
for (const file of FILES) {
  const tree = JSON.parse(readFileSync(join(root, "src", file), "utf8"));
  walk(tree, [], tree.$type, file);
}

// ---- helpers ----
const ALIAS = /^\{([^{}]+)\}$/;
const aliasTarget = (v) => (typeof v === "string" && ALIAS.test(v) ? v.match(ALIAS)[1] : null);
const cssName = (id) => id.replace(/\./g, "-").toLowerCase();
const cssVar = (id) => `var(--${cssName(id)})`;
const fileOf = (id) => tokens.get(id)?.file;
const isSemanticColor = (t) => t.file === "color.semantic.tokens.json";

function target(from, ref, wantType) {
  const t = tokens.get(ref);
  if (!t) {
    errors.push(`${from}: unknown reference {${ref}}`);
    return null;
  }
  if (wantType && t.type !== wantType) errors.push(`${from}: {${ref}} is ${t.type}, expected ${wantType}`);
  return t;
}

// Follow aliases until a literal value. Reports cycles.
function literal(t, seen = new Set()) {
  if (seen.has(t.id)) throw new Error(`Alias cycle at ${t.id}`);
  seen.add(t.id);
  const ref = aliasTarget(t.value);
  return ref ? literal(tokens.get(ref), seen) : t;
}

// ---- validate ----
const HEX = /^#[0-9a-f]{6}$/i;
const SEMANTIC_MODES = ["light", "dark"];
for (const t of tokens.values()) {
  if (!t.type) errors.push(`${t.id}: no $type (set it on the token or a parent group)`);
  const ref = aliasTarget(t.value);
  if (ref) target(t.id, ref, t.type);
  if (t.type === "color" && !ref && !HEX.test(t.value?.hex ?? "")) errors.push(`${t.id}: colour needs a 6-digit "hex"`);
  if (isSemanticColor(t)) {
    if (!ref) errors.push(`${t.id}: semantic colours must reference a primitive`);
    const dark = t.ext?.mode?.dark;
    if (!dark) errors.push(`${t.id}: missing dark mode ($extensions["${NS}"].mode.dark)`);
    else if (aliasTarget(dark)) target(`${t.id} (dark)`, aliasTarget(dark), "color");
    else errors.push(`${t.id}: dark mode must be a {reference}`);
    for (const m of SEMANTIC_MODES) {
      const o = t.ext?.opacity?.[m] ?? 100;
      if (!(o >= 0 && o <= 100)) errors.push(`${t.id}: bad ${m} opacity ${o}`);
    }
  }
}
if (!errors.length) {
  for (const t of tokens.values()) literal(t); // throws on cycles
}
if (errors.length) {
  console.error("Token validation failed:\n - " + errors.join("\n - "));
  process.exit(1);
}

// ---- value -> CSS ----
const hexOf = (c) => c.hex.toLowerCase();
const dim = (d) => `${d.value}${d.unit}`;
const quoteFamily = (n) => (/\s/.test(n) ? `"${n}"` : n);
function colorCss(c) {
  if (c.alpha === undefined || c.alpha >= 1) return hexOf(c);
  const n = (i) => parseInt(hexOf(c).slice(i, i + 2), 16);
  return `rgb(${n(1)} ${n(3)} ${n(5)} / ${c.alpha})`;
}
function valueCss(type, v) {
  const ref = aliasTarget(v);
  if (ref) return cssVar(ref);
  switch (type) {
    case "color":
      return colorCss(v);
    case "dimension":
      return dim(v);
    case "fontFamily":
      return (Array.isArray(v) ? v : [v]).map(quoteFamily).join(", ");
    case "fontWeight":
    case "number":
      return String(v);
    case "shadow":
      return (Array.isArray(v) ? v : [v])
        .map((s) => [s.offsetX, s.offsetY, s.blur, s.spread].map((x) => (aliasTarget(x) ? cssVar(aliasTarget(x)) : dim(x))).join(" ") + " " + valueCss("color", s.color))
        .join(", ");
    default:
      throw new Error(`Unsupported $type "${type}"`);
  }
}
const tokenCss = (t) => valueCss(t.type, t.value);

// A semantic colour is a reference plus an optional opacity, per mode.
function semanticParts(t, mode) {
  const ref = mode === "light" ? aliasTarget(t.value) : aliasTarget(t.ext.mode.dark);
  return { ref, alpha: (t.ext?.opacity?.[mode] ?? 100) / 100 };
}
function semanticCss(t, mode) {
  const { ref, alpha } = semanticParts(t, mode);
  const v = cssVar(ref);
  return alpha >= 1 ? v : `color-mix(in srgb, ${v} ${Math.round(alpha * 100)}%, transparent)`;
}

// A token is "themed" when it depends on a semantic colour. Those are written inside each theme block,
// because a custom property that uses var() is resolved where it is declared (so a nested [data-theme] would not see it).
const themedCache = new Map();
function isThemed(t) {
  if (themedCache.has(t.id)) return themedCache.get(t.id);
  let themed = isSemanticColor(t);
  if (!themed) {
    const refs = [];
    const collect = (v) => {
      const r = aliasTarget(v);
      if (r) refs.push(r);
      else if (v && typeof v === "object") Object.values(v).forEach(collect);
    };
    collect(t.value);
    themed = refs.some((r) => isThemed(tokens.get(r)));
  }
  themedCache.set(t.id, themed);
  return themed;
}

const all = [...tokens.values()];
const fromFile = (f) => all.filter((t) => t.file === f);
const primitives = fromFile("color.primitives.tokens.json");
const semantic = fromFile("color.semantic.tokens.json");
const themedOther = all.filter((t) => !isSemanticColor(t) && isThemed(t));
const plain = all.filter((t) => t.file !== "color.semantic.tokens.json" && !isThemed(t));

const line = (t, value) => `  --${cssName(t.id)}: ${value};`;
const themeBlock = (mode) =>
  [...semantic.map((t) => line(t, semanticCss(t, mode))), ...themedOther.map((t) => line(t, tokenCss(t)))].join("\n");

const css = `/* GENERATED by scripts/build.mjs from packages/tokens/src. Do not edit by hand. */

/* Primitives, sizing, typography, effects and component tokens (theme independent) */
:root {
${plain.map((t) => line(t, tokenCss(t))).join("\n")}
}

/* Semantic colours: light is the default */
:root,
[data-theme="light"] {
  color-scheme: light;
${themeBlock("light")}
}

/* Semantic colours: dark, chosen explicitly */
[data-theme="dark"] {
  color-scheme: dark;
${themeBlock("dark")}
}

/* Semantic colours: dark, following the OS unless a theme is set explicitly */
@media (prefers-color-scheme: dark) {
  :root:not([data-theme="light"]):not([data-theme="dark"]) {
    color-scheme: dark;
${themeBlock("dark")
  .split("\n")
  .map((l) => "  " + l)
  .join("\n")}
  }
}
`;

// ---- JS module (resolved values, for docs pages and tooling) ----
const strip = (t, prefix) => t.id.slice(prefix.length + 1);
const resolveHex = (id) => hexOf(literal(tokens.get(id)).value);
const toRgba = (hex, alpha) => {
  const n = (i) => parseInt(hex.slice(i, i + 2), 16);
  return alpha >= 1 ? hex : `rgba(${n(1)}, ${n(3)}, ${n(5)}, ${Math.round(alpha * 1000) / 1000})`;
};
const resolvedMode = (mode) =>
  Object.fromEntries(
    semantic.map((t) => {
      const { ref, alpha } = semanticParts(t, mode);
      return [strip(t, "color"), toRgba(resolveHex(ref), alpha)];
    })
  );
const numberOf = (t) => {
  const v = literal(t).value;
  return typeof v === "number" ? v : v.value;
};
const group = (prefix, type) =>
  Object.fromEntries(all.filter((t) => t.id.startsWith(prefix + ".") && t.type === type).map((t) => [strip(t, prefix), numberOf(t)]));
const family = Object.fromEntries(
  all.filter((t) => t.id.startsWith("font.family.")).map((t) => [strip(t, "font.family"), [].concat(literal(t).value)[0]])
);

const out = {
  color: {
    primitives: Object.fromEntries(primitives.map((t) => [strip(t, "color"), resolveHex(t.id)])),
    light: resolvedMode("light"),
    dark: resolvedMode("dark"),
  },
  size: group("size", "dimension"),
  font: { family, weight: group("font.weight", "fontWeight"), size: group("font.size", "dimension") },
};

const js = `// GENERATED by scripts/build.mjs. Do not edit by hand.
export const tokens = ${JSON.stringify(out, null, 2)};
export default tokens;
`;
const dts = `// GENERATED by scripts/build.mjs. Do not edit by hand.
export interface Tokens {
  color: {
    primitives: Record<string, string>;
    light: Record<string, string>;
    dark: Record<string, string>;
  };
  size: Record<string, number>;
  font: {
    family: Record<string, string>;
    weight: Record<string, number>;
    size: Record<string, number>;
  };
}
export declare const tokens: Tokens;
export default tokens;
`;

mkdirSync(join(root, "dist"), { recursive: true });
writeFileSync(join(root, "dist", "tokens.css"), css);
writeFileSync(join(root, "dist", "index.js"), js);
writeFileSync(join(root, "dist", "index.d.ts"), dts);
console.log(
  `tokens built: ${primitives.length} primitives, ${semantic.length} semantic (light + dark), ` +
    `${Object.keys(out.size).length} sizes, ${Object.keys(out.font.size).length} font sizes, ` +
    `${all.filter((t) => t.file.startsWith("components/")).length} component tokens`
);
