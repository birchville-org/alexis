#!/usr/bin/env node
/**
 * test-dictionary-links.mjs
 * Regression tests for configurable online dictionary URL templates, placeholder encoding,
 * protocol/XSS validation, sanitization, and language defaults (`src/services/dictionaryLinksCore.ts`).
 */

import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import ts from "typescript";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT_DIR = path.resolve(__dirname, "..");

const source = fs.readFileSync(
  path.join(ROOT_DIR, "src", "services", "dictionaryLinksCore.ts"),
  "utf8",
);
const compiled = ts.transpileModule(source, {
  compilerOptions: {
    module: ts.ModuleKind.ESNext,
    target: ts.ScriptTarget.ES2022,
  },
}).outputText;

const {
  DCS_HOME_URL,
  adaptDictionaryUrlForRuntime,
  getDefaultDictionaryLinks,
  getExampleTokensForLang,
  getPlaceholdersForLang,
  isDcsDeepLinkUrl,
  isValidDictionaryUrlTemplate,
  renderDictionaryUrl,
  resolveDictionaryLinksFromTemplates,
  sanitizeDictionaryLinkTemplates,
} = await import(
  `data:text/javascript;base64,${Buffer.from(compiled, "utf8").toString("base64")}`
);

// 1. Default links per language (must be zeno.org-free and valid)
const grcDefaultsDe = getDefaultDictionaryLinks("grc", "de");
const grcDefaultsEn = getDefaultDictionaryLinks("grc", "en");
const hiDefaults = getDefaultDictionaryLinks("hi", "de");
const saDefaults = getDefaultDictionaryLinks("sa", "de");

assert.ok(
  grcDefaultsDe.length >= 4,
  "Expected at least 4 Ancient Greek defaults",
);
assert.equal(grcDefaultsDe.length, grcDefaultsEn.length);
assert.ok(
  grcDefaultsDe.every((item) => !item.urlTemplate.includes("zeno.org")),
  "zeno.org must not be in default Ancient Greek dictionary links",
);
for (const domain of [
  "logeion.uchicago.edu",
  "lsj.gr",
  "perseus.tufts.edu",
  "de.wiktionary.org",
  "gottwein.de",
]) {
  assert.ok(
    grcDefaultsDe.some((item) => item.urlTemplate.includes(domain)),
    `Missing expected grc default domain: ${domain}`,
  );
}
assert.ok(hiDefaults.length >= 4, "Expected Hindi default dictionary links");
assert.ok(saDefaults.length >= 2, "Expected Sanskrit default dictionary links");

for (const item of [
  ...grcDefaultsDe,
  ...grcDefaultsEn,
  ...hiDefaults,
  ...saDefaults,
]) {
  assert.ok(
    isValidDictionaryUrlTemplate(item.urlTemplate),
    `Default URL template invalid: ${item.urlTemplate}`,
  );
}

// 2. URL validation (allowed protocols vs injection vectors)
assert.equal(
  isValidDictionaryUrlTemplate("https://de.wiktionary.org/wiki/{native}"),
  true,
);
assert.equal(
  isValidDictionaryUrlTemplate("http://localhost:8080/search?q={query}"),
  true,
);
assert.equal(
  isValidDictionaryUrlTemplate("https://www.gottwein.de/Grie/gr_wb.php"),
  true,
);
for (const bad of [
  "",
  "   ",
  "javascript:alert(1)",
  "data:text/html,<script>alert(1)</script>",
  "file:///etc/passwd",
  "/relative/path?q={native}",
  "https://example.org/with spaces?q={native}",
  "ftp://example.org/{native}",
]) {
  assert.equal(
    isValidDictionaryUrlTemplate(bad),
    false,
    `Unsafe or malformed URL should fail validation: ${bad}`,
  );
}

// 3. Placeholder rendering & URI encoding
const grcTokens = getExampleTokensForLang("grc");
assert.equal(
  renderDictionaryUrl("https://de.wiktionary.org/wiki/{native}", grcTokens),
  `https://de.wiktionary.org/wiki/${encodeURIComponent("λόγος")}`,
);
assert.equal(
  renderDictionaryUrl(
    "https://www.perseus.tufts.edu/hopper/morph?l={beta}&la=greek",
    grcTokens,
  ),
  "https://www.perseus.tufts.edu/hopper/morph?l=lo%2Fgos&la=greek",
);
assert.equal(
  renderDictionaryUrl("https://example.org/search?q={stripped}", grcTokens),
  `https://example.org/search?q=${encodeURIComponent("λογος")}`,
);
assert.equal(
  renderDictionaryUrl("https://www.gottwein.de/Grie/gr_wb.php", grcTokens),
  "https://www.gottwein.de/Grie/gr_wb.php",
);

const hiTokens = getExampleTokensForLang("hi");
assert.equal(
  renderDictionaryUrl("https://de.glosbe.com/hi/de/{native}", hiTokens),
  `https://de.glosbe.com/hi/de/${encodeURIComponent("किताब")}`,
);
assert.equal(
  renderDictionaryUrl("https://example.org/hi?q={hk}", hiTokens),
  "https://example.org/hi?q=kitAb",
);

const saTokens = getExampleTokensForLang("sa");
assert.equal(
  renderDictionaryUrl("https://example.org/sa?k={slp1}&hk={hk}", saTokens),
  "https://example.org/sa?k=Darma&hk=Darma",
);
assert.equal(renderDictionaryUrl("javascript:alert(1)", saTokens), null);

// 4. Resolution filtering & label prefix normalization
const resolved = resolveDictionaryLinksFromTemplates(
  [
    {
      id: "enabled-plain",
      label: "Wiktionary DE",
      urlTemplate: "https://de.wiktionary.org/wiki/{native}",
      enabled: true,
    },
    {
      id: "enabled-arrow",
      label: "↗ Logeion",
      urlTemplate: "https://logeion.uchicago.edu/{native}",
      enabled: true,
    },
    {
      id: "disabled-item",
      label: "Hidden Dict",
      urlTemplate: "https://example.org/{native}",
      enabled: false,
    },
    {
      id: "invalid-item",
      label: "Broken",
      urlTemplate: "javascript:void(0)",
      enabled: true,
    },
  ],
  grcTokens,
);
assert.equal(resolved.length, 2);
assert.equal(resolved[0].label, "↗ Wiktionary DE");
assert.equal(resolved[1].label, "↗ Logeion");

// 5. Sanitization & placeholder sets
const sanitized = sanitizeDictionaryLinkTemplates([
  {
    id: "a",
    label: " Good ",
    urlTemplate: " https://example.org/{query} ",
    enabled: true,
  },
  { id: "b", label: "", urlTemplate: "https://example.org/", enabled: true },
  { id: "c", label: "XSS", urlTemplate: "javascript:alert(1)", enabled: true },
  null,
  {
    id: "a",
    label: "Duplicate ID",
    urlTemplate: "https://example.com/{native}",
  },
]);
assert.equal(sanitized.length, 2);
assert.equal(sanitized[0].label, "Good");
assert.equal(sanitized[0].urlTemplate, "https://example.org/{query}");
assert.notEqual(sanitized[0].id, sanitized[1].id);
assert.equal(sanitized[1].enabled, true);

assert.ok(getPlaceholdersForLang("grc").includes("{beta}"));
assert.ok(getPlaceholdersForLang("sa").includes("{slp1}"));
assert.ok(getPlaceholdersForLang("hi").includes("{hk}"));

// 6. Dictionary/audit anchor tags must keep rel="noopener" with referrerpolicy="origin" (no noreferrer)
// so referer-checking hosts such as DCS accept deep-links opened from Alexis.
const dictAnchors = [
  {
    file: path.join(ROOT_DIR, "src", "App.vue"),
    markers: [
      ':href="getDraftTestUrl(draft.urlTemplate)!"',
      ':href="link.url"',
      ':href="res.externalUrl"',
    ],
  },
  {
    file: path.join(ROOT_DIR, "src", "components", "VocabularyExplorer.vue"),
    markers: [
      ':href="item.lookupUrl"',
      ':href="addGlosbeUrl"',
      ':href="addGreekLogeionUrl"',
      ':href="mcgregorResult.sourceUrl"',
    ],
  },
];

for (const { file, markers } of dictAnchors) {
  const content = fs.readFileSync(file, "utf8");
  for (const marker of markers) {
    const idx = content.indexOf(marker);
    assert.ok(idx !== -1, `Missing anchor marker ${marker} in ${file}`);
    const tagStart = content.lastIndexOf("<a", idx);
    const tagEnd = content.indexOf(">", idx);
    assert.ok(
      tagStart !== -1 && tagEnd !== -1 && tagStart < idx,
      `Malformed <a> tag around ${marker} in ${file}`,
    );
    const openTag = content.slice(tagStart, tagEnd + 1);
    assert.ok(
      openTag.includes('rel="noopener"'),
      `Anchor ${marker} in ${file} must include rel="noopener"`,
    );
    assert.ok(
      !openTag.includes("noreferrer"),
      `Anchor ${marker} in ${file} must not include noreferrer (breaks DCS)`,
    );
    assert.ok(
      openTag.includes('referrerpolicy="origin"'),
      `Anchor ${marker} in ${file} must include referrerpolicy="origin"`,
    );
  }
}

// 7. Desktop runtime fallback and label hint for DCS deep links
assert.equal(
  isDcsDeepLinkUrl(
    "https://www.sanskrit-linguistics.org/dcs/index.php?contents=abfrage&word=drutavilambita",
  ),
  true,
);
assert.equal(
  isDcsDeepLinkUrl(
    "https://sanskrit-linguistics.org/dcs/index.php?contents=abfrage",
  ),
  true,
);
assert.equal(isDcsDeepLinkUrl(DCS_HOME_URL), false);
assert.equal(
  isDcsDeepLinkUrl("https://nws.uzi.uni-halle.de/search?q=drutavilambita"),
  false,
);

const sampleDcsDeep =
  "https://www.sanskrit-linguistics.org/dcs/index.php?contents=abfrage&word=drutavilambita&query_type=1&sort_by=alpha";
assert.deepEqual(adaptDictionaryUrlForRuntime(sampleDcsDeep, true), {
  url: DCS_HOME_URL,
  usedDcsFallback: true,
});
assert.deepEqual(adaptDictionaryUrlForRuntime(sampleDcsDeep, false), {
  url: sampleDcsDeep,
  usedDcsFallback: false,
});
assert.deepEqual(
  adaptDictionaryUrlForRuntime("https://logeion.uchicago.edu/logos", true),
  {
    url: "https://logeion.uchicago.edu/logos",
    usedDcsFallback: false,
  },
);

const saWebResolved = resolveDictionaryLinksFromTemplates(
  saDefaults,
  { translit: "drutavilambita", hk: "drutavilambita" },
  { isDesktopRuntime: false, locale: "de" },
);
assert.ok(
  saWebResolved[0].url.includes("?contents=abfrage&word=drutavilambita"),
  "Web/PWA runtime must keep DCS deep link",
);
assert.equal(saWebResolved[0].title, undefined);

const saDesktopDe = resolveDictionaryLinksFromTemplates(
  saDefaults,
  { translit: "drutavilambita", hk: "drutavilambita" },
  { isDesktopRuntime: true, locale: "de" },
);
assert.equal(saDesktopDe[0].url, DCS_HOME_URL);
assert.ok(saDesktopDe[0].label.includes("(Startseite – manuelle Suche)"));
assert.ok(saDesktopDe[0].title?.includes("HTTP-Referer"));
assert.ok(
  saDesktopDe[1].url.includes("nws.uzi.uni-halle.de"),
  "Non-DCS links must remain deep links on desktop",
);

const saDesktopEn = resolveDictionaryLinksFromTemplates(
  saDefaults,
  { translit: "drutavilambita", hk: "drutavilambita" },
  { isDesktopRuntime: true, locale: "en" },
);
assert.equal(saDesktopEn[0].url, DCS_HOME_URL);
assert.ok(saDesktopEn[0].label.includes("(Home – manual search)"));

console.log(
  `Dictionary links tests passed: defaults (grc=${grcDefaultsDe.length}, hi=${hiDefaults.length}, sa=${saDefaults.length}), validation, rendering & sanitization verified.`,
);
