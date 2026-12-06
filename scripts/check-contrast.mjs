#!/usr/bin/env node
/**
 * Contrast gate for PDFExtract tokens.
 * Parses the light (:root) and dark ([data-theme="dark"]) blocks in
 * frontend/src/styles/tokens.css, computes WCAG 2.x contrast ratios for the
 * required pairs, prints a table and exits 1 if any pair fails.
 *
 * Plain ESM, no dependencies. Run from frontend: npm run contrast
 */
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

const tokensPath = fileURLToPath(
  new URL("../frontend/src/styles/tokens.css", import.meta.url),
);

const TEXT_MIN = 4.5;
const NON_TEXT_MIN = 3;

function extractBlock(css, selector) {
  const escaped = selector.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const match = new RegExp(`${escaped}\\s*\\{`).exec(css);
  if (!match) {
    throw new Error(`Selector ${selector} not found in tokens.css`);
  }
  const open = css.indexOf("{", match.index);
  if (open === -1) {
    throw new Error(`No opening brace after ${selector}`);
  }
  let depth = 0;
  for (let i = open; i < css.length; i += 1) {
    const char = css[i];
    if (char === "{") depth += 1;
    else if (char === "}") {
      depth -= 1;
      if (depth === 0) return css.slice(open + 1, i);
    }
  }
  throw new Error(`Unbalanced braces for ${selector}`);
}

function parseDeclarations(block) {
  const tokens = new Map();
  const clean = block.replace(/\/\*[\s\S]*?\*\//g, "");
  for (const match of clean.matchAll(/(--[a-z0-9-]+)\s*:\s*([^;]+);/gi)) {
    tokens.set(match[1].slice(2), match[2].trim());
  }
  return tokens;
}

function parseHex(value, token) {
  const match = /^#([0-9a-f]{3}|[0-9a-f]{6})$/i.exec(value.trim());
  if (!match) {
    throw new Error(`Token --${token} is not a hex color: ${value}`);
  }
  let hex = match[1];
  if (hex.length === 3) {
    hex = hex
      .split("")
      .map((char) => char + char)
      .join("");
  }
  return [
    parseInt(hex.slice(0, 2), 16),
    parseInt(hex.slice(2, 4), 16),
    parseInt(hex.slice(4, 6), 16),
  ];
}

function relativeLuminance([r, g, b]) {
  const channel = (value) => {
    const srgb = value / 255;
    return srgb <= 0.04045 ? srgb / 12.92 : ((srgb + 0.055) / 1.055) ** 2.4;
  };
  return (
    0.2126 * channel(r) + 0.7152 * channel(g) + 0.0722 * channel(b)
  );
}

function contrastRatio(foreground, background) {
  const light = Math.max(
    relativeLuminance(foreground),
    relativeLuminance(background),
  );
  const dark = Math.min(
    relativeLuminance(foreground),
    relativeLuminance(background),
  );
  return (light + 0.05) / (dark + 0.05);
}

const textOn = ["page", "surface", "subtle", "sunken"];
const textInks = [
  "ink",
  "ink-strong",
  "ink-secondary",
  "ink-tertiary",
  "ink-placeholder",
];

const pairs = [
  ...textInks.flatMap((foreground) =>
    textOn.map((background) => ({
      foreground,
      background,
      min: TEXT_MIN,
      label: "text",
    })),
  ),
  ...["page", "surface", "sunken"].map((background) => ({
    foreground: "line-control",
    background,
    min: NON_TEXT_MIN,
    label: "control border",
  })),
  ...["page", "surface"].map((background) => ({
    foreground: "focus",
    background,
    min: NON_TEXT_MIN,
    label: "focus ring",
  })),
  { foreground: "primary-ink", background: "primary", min: TEXT_MIN, label: "primary button" },
  { foreground: "success", background: "success-bg", min: TEXT_MIN, label: "success" },
  { foreground: "error", background: "error-bg", min: TEXT_MIN, label: "error" },
  { foreground: "warning", background: "warning-bg", min: TEXT_MIN, label: "warning" },
  ...["page", "surface"].map((background) => ({
    foreground: "accent",
    background,
    min: TEXT_MIN,
    label: "accent",
  })),
  { foreground: "badge-ink", background: "badge-bg", min: TEXT_MIN, label: "badge" },
];

const css = readFileSync(tokensPath, "utf8");
const themes = [
  { name: "light", tokens: parseDeclarations(extractBlock(css, ":root")) },
  {
    name: "dark",
    tokens: parseDeclarations(extractBlock(css, '[data-theme="dark"]')),
  },
];

const rows = [];
const failures = [];

for (const theme of themes) {
  for (const pair of pairs) {
    const foregroundValue = theme.tokens.get(pair.foreground);
    const backgroundValue = theme.tokens.get(pair.background);
    if (!foregroundValue || !backgroundValue) {
      failures.push(`${theme.name}: missing --${pair.foreground} or --${pair.background}`);
      continue;
    }
    const ratio = contrastRatio(
      parseHex(foregroundValue, pair.foreground),
      parseHex(backgroundValue, pair.background),
    );
    const pass = ratio >= pair.min;
    rows.push({
      theme: theme.name,
      pair: `${pair.label}: ${pair.foreground} on ${pair.background}`,
      ratio: ratio.toFixed(2),
      min: pair.min.toFixed(1),
      status: pass ? "pass" : "FAIL",
    });
    if (!pass) {
      failures.push(
        `${theme.name}: ${pair.foreground} on ${pair.background} = ${ratio.toFixed(2)} < ${pair.min}`,
      );
    }
  }
}

const headers = ["theme", "pair", "ratio", "min", "status"];
const widths = headers.map((header, index) => {
  const values = rows.map((row) => String(Object.values(row)[index]));
  return Math.max(header.length, ...values.map((value) => value.length));
});

const line = (cells) =>
  cells.map((cell, index) => cell.padEnd(widths[index])).join("  ");

console.log(line(headers));
console.log(line(widths.map((width) => "-".repeat(width))));
for (const row of rows) {
  console.log(
    line([row.theme, row.pair, row.ratio, row.min, row.status]),
  );
}

if (failures.length > 0) {
  console.error(`\n${failures.length} contrast failure(s):`);
  for (const failure of failures) console.error(`  - ${failure}`);
  process.exitCode = 1;
} else {
  console.log(`\nAll ${rows.length} pairs pass.`);
}
