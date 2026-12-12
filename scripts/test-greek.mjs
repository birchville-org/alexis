#!/usr/bin/env node
/**
 * test-greek.mjs
 * Regression tests for Ancient Greek (grc) Beta Code, polytonic Unicode NFC,
 * diacritic-insensitive search normalization, academic transliteration, and the
 * neutral Ancient Greek corpus (`data/corpora/grc_core.json`).
 */

import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import ts from "typescript";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT_DIR = path.resolve(__dirname, "..");

const greekSource = fs.readFileSync(
  path.join(ROOT_DIR, "src", "services", "greekTransliteration.ts"),
  "utf8",
);
const compiled = ts.transpileModule(greekSource, {
  compilerOptions: {
    module: ts.ModuleKind.ESNext,
    target: ts.ScriptTarget.ES2022,
  },
}).outputText;

const {
  betaCodeToGreek,
  containsGreek,
  greekToBetaCode,
  greekToLatinTranslit,
  stripGreekDiacritics,
} = await import(
  `data:text/javascript;base64,${Buffer.from(compiled, "utf8").toString("base64")}`
);

// 1. Beta Code -> Polytonic Greek NFC
const betaCases = [
  ["lo/gos", "λόγος"],
  ["a)nh/r", "ἀνήρ"],
  ["a(/ma", "ἅμα"],
  ["a)/nqrwpos", "ἄνθρωπος"],
  ["a/)nqrwpos", "ἄνθρωπος"],
  ["*a)qh/nh", "Ἀθήνη"],
  ["*)Aqh/nh", "Ἀθήνη"],
  ["yuxh/", "ψυχή"],
  ["qeo/s", "θεός"],
  ["e)/rgon", "ἔργον"],
  ["dw=ron", "δῶρον"],
  ["tw=|", "τῷ"],
  ["tw|=", "τῷ"],
  ["r(uqmo/s", "ῥυθμός"],
  ["kai/", "καί"],
  ["e)sti/", "ἐστί"],
  ["*(ella/s", "Ἑλλάς"],
];

for (const [beta, expectedGreek] of betaCases) {
  const actual = betaCodeToGreek(beta);
  assert.equal(
    actual,
    expectedGreek.normalize("NFC"),
    `Beta -> Greek: ${beta}`,
  );
  assert.equal(actual, actual.normalize("NFC"), `NFC check: ${beta}`);
}

// 2. Round-trip Greek -> Beta Code -> Greek
for (const [, greek] of betaCases) {
  const beta = greekToBetaCode(greek);
  assert.equal(
    betaCodeToGreek(beta),
    greek.normalize("NFC"),
    `Round-trip Greek -> Beta -> Greek: ${greek} (${beta})`,
  );
}

// 3. Diacritic stripping & final sigma folding for search
const searchCases = [
  ["λόγος", "λογοσ"],
  ["ἄνθρωπος", "ανθρωποσ"],
  ["Ἀθήνη", "αθηνη"],
  ["τῷ", "τω"],
];

for (const [input, expected] of searchCases) {
  assert.equal(
    stripGreekDiacritics(input),
    expected,
    `Strip diacritics: ${input}`,
  );
}

// 4. Academic Latin transliteration
const translitCases = [
  ["λόγος", "lógos"],
  ["ἄνθρωπος", "ánthrōpos"],
  ["θεός", "theós"],
  ["ψυχή", "psychḗ"],
  ["ῥυθμός", "rhythmós"],
  ["ἅμα", "háma"],
  ["ἄγγελος", "ángelos"],
  ["αἵρεσις", "haíresis"],
  ["Ἑλλάς", "Hellás"],
  ["δῶρον", "dō̂ron"],
];

for (const [greek, expectedLatin] of translitCases) {
  assert.equal(
    greekToLatinTranslit(greek),
    expectedLatin.normalize("NFC"),
    `Translit: ${greek}`,
  );
}

// 5. containsGreek checks
assert.equal(containsGreek("λόγος"), true);
assert.equal(containsGreek("ἄνθρωπος"), true);
assert.equal(containsGreek("lo/gos"), false);
assert.equal(containsGreek("धर्म"), false);

// 6. Validate neutral Ancient Greek core corpus JSON
const grcCorePath = path.join(ROOT_DIR, "data", "corpora", "grc_core.json");
const grcCore = JSON.parse(fs.readFileSync(grcCorePath, "utf8"));
assert.equal(grcCore.corpus.id, "grc-core");
assert.equal(grcCore.corpus.lang_code, "grc");
assert.equal(grcCore.corpus.script, "Grek");
assert.equal(grcCore.corpus.license, "CC BY-SA 4.0");
assert.ok(grcCore.corpus.source_attribution?.trim());
assert.ok(Array.isArray(grcCore.volumes) && grcCore.volumes.length >= 3);
assert.ok(Array.isArray(grcCore.lessons) && grcCore.lessons.length >= 20);
assert.ok(
  grcCore.entries.length >= 2000,
  `grc-core should contain at least 2000 entries, got ${grcCore.entries.length}`,
);

for (const entry of grcCore.entries) {
  assert.ok(entry.id, "Entry missing id");
  assert.equal(entry.corpus_id, "grc-core");
  assert.ok(
    containsGreek(entry.lemma_native),
    `Non-Greek lemma: ${entry.lemma_native}`,
  );
  assert.equal(
    entry.lemma_native,
    entry.lemma_native.normalize("NFC"),
    `Non-NFC lemma: ${entry.lemma_native}`,
  );
  assert.ok(
    entry.lemma_translit?.trim(),
    `Missing transliteration for ${entry.id}`,
  );
  assert.ok(
    Array.isArray(entry.definitions) &&
      entry.definitions.length > 0 &&
      entry.definitions.every((d) => d.meaning?.trim()),
    `Missing definition for ${entry.id}`,
  );
  for (const def of entry.definitions) {
    if (def.lang === "de") {
      assert.ok(
        !/[ßẞ]/.test(def.meaning),
        `Swiss-German orthography violation in ${entry.id}: ${def.meaning}`,
      );
    }
  }
  if (entry.pos === "noun") {
    assert.ok(
      ["m", "f", "n", "m/f"].includes(entry.gender),
      `Missing/invalid gender for noun ${entry.id}`,
    );
  }
}

console.log(
  `Greek tests passed: beta=${betaCases.length}, search=${searchCases.length}, translit=${translitCases.length}, grc-core=${grcCore.entries.length} entries`,
);
