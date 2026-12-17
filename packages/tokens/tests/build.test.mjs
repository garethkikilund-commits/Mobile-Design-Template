import { test } from "node:test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { readFileSync, readdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
execFileSync(process.execPath, [join(root, "scripts", "build.mjs")], { stdio: "pipe" });

const css = readFileSync(join(root, "dist", "tokens.css"), "utf8");
const { tokens } = await import(pathToFileURL(join(root, "dist", "index.js")).href);
const readTree = (f) => JSON.parse(readFileSync(join(root, "src", f), "utf8"));
const varName = (key) => `--color-${key.replace(/\./g, "-").toLowerCase()}`;

// Collect every token in a DTCG tree as { id, token }.
function leaves(node, path = []) {
  return Object.entries(node).flatMap(([k, v]) => {
    if (k.startsWith("$") || typeof v !== "object" || v === null) return [];
    return "$value" in v ? [{ id: [...path, k].join("."), token: v }] : leaves(v, [...path, k]);
  });
}
const sourceFiles = ["color.primitives", "color.semantic", "sizing", "typography", "effects"]
  .map((n) => `${n}.tokens.json`)
  .concat(readdirSync(join(root, "src", "components")).map((f) => `components/${f}`));

test("every semantic token is defined for light, dark and the OS dark fallback", () => {
  for (const key of Object.keys(tokens.color.light)) {
    const matches = css.split(`${varName(key)}:`).length - 1;
    assert.equal(matches, 3, `${varName(key)} should appear in light, dark and the media query`);
  }
});

test("semantic tokens reference primitives, never raw hex", () => {
  const semanticSection = css.slice(css.indexOf(':root,\n[data-theme="light"]'));
  assert.ok(!/#[0-9a-f]{6}/i.test(semanticSection), "found a raw hex colour in the semantic section");
});

test("the dark theme actually differs from light", () => {
  assert.notEqual(tokens.color.light["background.neutral.primary"], tokens.color.dark["background.neutral.primary"]);
});

test("sizing and typography variables are emitted", () => {
  for (const name of ["--size-2xl", "--size-2xs", "--font-family-body", "--font-weight-500", "--font-size-paragraph-body"]) {
    assert.ok(css.includes(`${name}:`), `${name} missing`);
  }
});

test("font weight 200 is Light, which is 300", () => {
  assert.match(css, /--font-weight-200: 300;/);
});

// The build itself rejects a token with no $type, a broken {reference}, a type mismatch or an alias cycle.
test("sources are DTCG: tokens are objects with a $value, not bare values", () => {
  for (const file of sourceFiles) {
    const tree = readTree(file);
    assert.ok(leaves(tree).length > 0, `${file} has no tokens`);
    const bare = (node, path = []) =>
      Object.entries(node).flatMap(([k, v]) =>
        k.startsWith("$") ? [] : typeof v !== "object" || v === null ? [[...path, k].join(".")] : "$value" in v ? [] : bare(v, [...path, k])
      );
    assert.deepEqual(bare(tree), [], `${file} has bare values`);
  }
});

test("component tokens only reference semantic colours, never primitives", () => {
  const primitiveIds = new Set(leaves(readTree("color.primitives.tokens.json")).map((l) => `color.${l.id.replace(/^color\./, "")}`));
  for (const file of sourceFiles.filter((f) => f.startsWith("components/"))) {
    for (const { id, token } of leaves(readTree(file))) {
      const ref = typeof token.$value === "string" && token.$value.match(/^\{(.+)\}$/)?.[1];
      assert.ok(!ref || !primitiveIds.has(ref), `${id} references primitive {${ref}}`);
    }
  }
});

test("component tokens that depend on a theme are declared in every theme block", () => {
  const name = "--card-body-background";
  assert.equal(css.split(`${name}:`).length - 1, 3, `${name} should appear in light, dark and the media query`);
  assert.equal(css.split("--card-radius:").length - 1, 1, "--card-radius is theme independent and should appear once");
});

test("the shadow token becomes a CSS box-shadow value", () => {
  assert.match(css, /--shadow-surface-level-2: 0px 0px 24px 0px rgb\(180 188 203 \/ 0\.5\);/);
});
