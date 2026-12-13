#!/usr/bin/env node
/**
 * test-i18n.mjs
 * Regression tests for the bilingual UI dictionaries (`src/i18n/de.ts` & `src/i18n/en.ts`):
 * 1. Exact key parity between German and English dictionaries.
 * 2. Non-empty string values across every entry.
 * 3. Identical `{placeholder}` variable sets per key across DE and EN.
 * 4. Strictly Swiss-German orthography (`ss`, zero Eszett `ß`/`ẞ`) in `deMessages`.
 */

import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import ts from "typescript";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT_DIR = path.resolve(__dirname, "..");

async function loadTsModule(relPath) {
  const fullPath = path.join(ROOT_DIR, relPath);
  const source = fs.readFileSync(fullPath, "utf8");
  const transpiled = ts.transpileModule(source, {
    compilerOptions: {
      module: ts.ModuleKind.ESNext,
      target: ts.ScriptTarget.ES2022,
    },
  }).outputText;
  const dataUrl = `data:text/javascript;base64,${Buffer.from(transpiled, "utf8").toString("base64")}`;
  return await import(dataUrl);
}

function extractPlaceholders(text) {
  const matches = text.match(/\{([a-zA-Z0-9_]+)\}/g) ?? [];
  return [...new Set(matches)].sort();
}

const { deMessages } = await loadTsModule("src/i18n/de.ts");
const { enMessages } = await loadTsModule("src/i18n/en.ts");

const deKeys = Object.keys(deMessages).sort();
const enKeys = Object.keys(enMessages).sort();

assert.ok(deKeys.length > 0, "deMessages must not be empty");
assert.deepEqual(
  deKeys,
  enKeys,
  "deMessages and enMessages must contain identical key sets",
);

let placeholderChecked = 0;

for (const key of deKeys) {
  const deVal = deMessages[key];
  const enVal = enMessages[key];

  assert.equal(typeof deVal, "string", `deMessages["${key}"] must be a string`);
  assert.equal(typeof enVal, "string", `enMessages["${key}"] must be a string`);
  assert.ok(deVal.trim().length > 0, `deMessages["${key}"] must be non-empty`);
  assert.ok(enVal.trim().length > 0, `enMessages["${key}"] must be non-empty`);

  assert.ok(
    !/[ßẞ]/.test(deVal),
    `Swiss-German orthography violation (Eszett found) in deMessages["${key}"]: ${deVal}`,
  );

  const dePlaceholders = extractPlaceholders(deVal);
  const enPlaceholders = extractPlaceholders(enVal);
  if (dePlaceholders.length > 0 || enPlaceholders.length > 0) {
    placeholderChecked++;
  }
  assert.deepEqual(
    dePlaceholders,
    enPlaceholders,
    `Placeholder mismatch for key "${key}": DE=${JSON.stringify(dePlaceholders)} vs EN=${JSON.stringify(enPlaceholders)}`,
  );
}

// Verify corpus metadata translations for all bundled corpora in English mode
const {
  localizeCorpusAttribution,
  localizeCorpusDescription,
  localizeCorpusLicense,
  localizeCorpusTitle,
  localizeLessonTitle,
  localizeVolumeLevel,
  localizeVolumeTitle,
} = await loadTsModule("src/i18n/corpusMetadata.ts");

const GERMAN_LEAK_RE =
  /[ÄÖÜäöüßẞ]|\b(Lehrgang|Lektion|Grundkurs|Aufbaukurs|Vertiefung|Grundstufe|Mittelstufe|Oberstufe|Aufbaustufe|Altgriechisch|Sanskritkurs|Frequenz|Ränge|Kernwortschatz|Aufbauwortschatz|Gemeinfrei)\b/;

let metadataChecked = 0;
for (const filename of [
  "hi_core.json",
  "payer_sanskrit.json",
  "grc_core.json",
]) {
  const bundle = JSON.parse(
    fs.readFileSync(path.join(ROOT_DIR, "data", "corpora", filename), "utf8"),
  );
  const enTitle = localizeCorpusTitle(bundle.corpus, "en");
  const enDesc = localizeCorpusDescription(bundle.corpus, "en");
  const enLic = localizeCorpusLicense(bundle.corpus, "en");
  const enAttr = localizeCorpusAttribution(bundle.corpus, "en").replaceAll(
    "Simone Dünneisen",
    "Simone Duenneisen",
  );
  assert.ok(
    !GERMAN_LEAK_RE.test(enTitle),
    `German text leaked in title (${filename}): ${enTitle}`,
  );
  assert.ok(
    !GERMAN_LEAK_RE.test(enDesc),
    `German text leaked in description (${filename}): ${enDesc}`,
  );
  assert.ok(
    !GERMAN_LEAK_RE.test(enLic),
    `German text leaked in license (${filename}): ${enLic}`,
  );
  assert.ok(
    !GERMAN_LEAK_RE.test(enAttr),
    `German text leaked in attribution (${filename}): ${enAttr}`,
  );
  for (const field of [
    bundle.corpus.title,
    bundle.corpus.description ?? "",
    bundle.corpus.license ?? "",
    bundle.corpus.source_attribution ?? "",
  ]) {
    assert.ok(
      !/[ßẞ]/.test(field),
      `Swiss-German orthography violation (Eszett found) in ${filename}: ${field}`,
    );
  }
  metadataChecked += 4;

  for (const vol of bundle.volumes) {
    const enVol = localizeVolumeTitle(vol, "en");
    const enLvl = localizeVolumeLevel(vol.level, "en");
    assert.ok(
      !GERMAN_LEAK_RE.test(enVol),
      `German text leaked in volume (${vol.id}): ${enVol}`,
    );
    assert.ok(
      !GERMAN_LEAK_RE.test(enLvl),
      `German text leaked in level (${vol.id}): ${enLvl}`,
    );
    metadataChecked += 2;
  }

  for (const les of bundle.lessons) {
    const enLes = localizeLessonTitle(les.title, "en");
    assert.ok(
      !GERMAN_LEAK_RE.test(enLes),
      `German text leaked in lesson (${les.id}): ${enLes}`,
    );
    metadataChecked += 1;
  }
}

assert.equal(
  localizeCorpusTitle(
    { id: "usr_grc_hellas", title: "Hellas — Mein Deck" },
    "en",
  ),
  "Hellas — Mein Deck",
);
assert.equal(
  localizeVolumeTitle({ id: "usr_grc_hellas_v1", title: "Band 1" }, "en"),
  "Volume 1",
);
assert.equal(localizeLessonTitle("Lektion 12", "en"), "Lesson 12");

console.log(
  `i18n tests passed: ${deKeys.length} keys verified (${placeholderChecked} parameterized), ${metadataChecked} bundled metadata fields checked, 0 Eszett violations.`,
);
