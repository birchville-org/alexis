import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import * as esbuild from "esbuild";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, "..");

async function loadTsModule(relPath, extraDefine = {}) {
  const result = await esbuild.build({
    entryPoints: [path.join(rootDir, relPath)],
    bundle: true,
    write: false,
    format: "esm",
    platform: "browser",
    target: "es2022",
    define: {
      "import.meta.env": JSON.stringify({ DEV: false, ...extraDefine }),
    },
  });
  const code = result.outputFiles[0].text;
  return import(
    `data:text/javascript;base64,${Buffer.from(code).toString("base64")}`
  );
}

const lookupMod = await loadTsModule("src/services/corpusLookup.ts");
const langMod = await loadTsModule("src/config/languages.ts");
const storageMod = await loadTsModule("src/services/storage.ts");

const {
  LOOKUP_TSV_TEMPLATE_HEADER,
  parseLookupTsv,
  matchLookupRowsAgainstCore,
  formatUnmatchedAsTsvTemplate,
} = lookupMod;
const { parseEnabledLanguageCodes } = langMod;
const { TSV_EXPORT_HEADER, formatStandardTsvRow, storage } = storageMod;

function readCoreEntries(relPath) {
  const raw = fs.readFileSync(path.join(rootDir, relPath), "utf8");
  return JSON.parse(raw).entries;
}

const grcEntries = readCoreEntries("data/corpora/grc_core.json");
const hiEntries = readCoreEntries("data/corpora/hi_core.json");
const saEntries = readCoreEntries("data/corpora/payer_sanskrit.json");

// 1. parseLookupTsv: 3-column & 5-column detection, BOM, formula unescape
{
  const threeColTsv =
    "\uFEFFvolume\tlesson\tlemma\nv1\t1\t'=αὐτός\nv1\t2\tκαί\n";
  const parsed = parseLookupTsv(threeColTsv);
  assert.equal(
    parsed.isLookupMode,
    true,
    "3-column TSV must trigger lookup mode",
  );
  assert.equal(parsed.rows.length, 2);
  assert.deepEqual(parsed.rows[0], {
    rowIndex: 1,
    volume: "v1",
    lesson: 1,
    lemma: "=αὐτός",
    pos: "",
    tags: [],
    notes: "",
  });
  assert.equal(parsed.rows[1].lesson, 2);
  assert.equal(parsed.rows[1].lemma, "καί");
}

{
  const fiveColTsv =
    "volume\tlesson\tlemma\tpos\ttags\tnotes\nv2\t4\tαυτος\tadj\tchapter4;core\tLektion 4\nv2\t3.1\tκαί\t\t\t\n";
  const parsed = parseLookupTsv(fiveColTsv);
  assert.equal(
    parsed.isLookupMode,
    true,
    "Extended lookup TSV with lemma column must trigger lookup mode",
  );
  assert.equal(parsed.rows.length, 2);
  assert.equal(parsed.rows[0].volume, "v2");
  assert.equal(parsed.rows[0].lesson, 4);
  assert.equal(parsed.rows[0].pos, "adj");
  assert.deepEqual(parsed.rows[0].tags, ["chapter4", "core"]);
  assert.equal(parsed.rows[0].notes, "Lektion 4");
  assert.equal(
    parsed.rows[1].lesson,
    3,
    "Sub-section lesson numbers like 3.1 must parse leading integer 3, not 31",
  );
}

{
  const standard9Col =
    "volume\tlesson\tnative\ttransliteration\tpos\tgender\tmeaning_de\tmeaning_en\ttags\nv1\t1\tὁ\tho\tind\t\tder\tthe\tcore\n";
  assert.equal(parseLookupTsv(standard9Col).isLookupMode, false);

  const standard10Col = `${LOOKUP_TSV_TEMPLATE_HEADER}\nv1\t1\tὁ\tho\tind\t\tder\tthe\tcore\tNotiz\n`;
  assert.equal(parseLookupTsv(standard10Col).isLookupMode, false);
}

// 2. matchLookupRowsAgainstCore across grc-core, hi-core, and payer-sanskrit
{
  const parsedGrc = parseLookupTsv(
    "volume\tlesson\tlemma\nv1\t1\tαὐτός\nv1\t1\tαυτος\nv1\t2\tau)to/s\nv1\t3\tἀνύπαρκτον\n",
  );
  const res = matchLookupRowsAgainstCore(parsedGrc.rows, grcEntries, "grc");
  assert.equal(
    res.matched.length,
    3,
    "Exact, normalized, and Beta Code Greek lookups should all match",
  );
  assert.equal(res.matched[0].matchKind, "exact");
  assert.equal(res.matched[0].entry.lemma_native, "αὐτός");
  assert.equal(res.matched[1].matchKind, "normalized");
  assert.equal(res.matched[1].entry.lemma_native, "αὐτός");
  assert.equal(res.matched[2].matchKind, "translit");
  assert.equal(res.matched[2].entry.lemma_native, "αὐτός");
  assert.equal(res.unmatched.length, 1);
  assert.equal(res.unmatched[0].row.lemma, "ἀνύπαρκτον");

  // Unmatched template output check
  const tpl = formatUnmatchedAsTsvTemplate(res.unmatched, "grc");
  const tplLines = tpl.replace(/\r?\n$/, "").split("\n");
  assert.equal(tplLines[0], LOOKUP_TSV_TEMPLATE_HEADER);
  assert.equal(tplLines.length, 2);
  const tplCols = tplLines[1].split("\t");
  assert.equal(tplCols.length, 10);
  assert.equal(tplCols[0], "v1");
  assert.equal(tplCols[1], "3");
  assert.equal(tplCols[2], "ἀνύπαρκτον");
  assert.ok(
    tplCols[3].length > 0,
    "Unmatched Greek entry should prefill Latin transliteration",
  );
  assert.equal(tplCols[6], "");
  assert.equal(tplCols[7], "");
}

{
  const parsedHi = parseLookupTsv(
    "volume\tlesson\tlemma\nv1\t1\tमैं\nv1\t2\tyah\n",
  );
  const resHi = matchLookupRowsAgainstCore(parsedHi.rows, hiEntries, "hi");
  assert.equal(resHi.matched.length, 2);
  assert.equal(resHi.matched[0].matchKind, "exact");
  assert.equal(resHi.matched[0].entry.lemma_native, "मैं");
  assert.equal(resHi.matched[1].matchKind, "translit");
  assert.equal(resHi.matched[1].entry.lemma_native, "यह");
}

{
  const parsedSa = parseLookupTsv(
    "volume\tlesson\tlemma\nv1\t1\tअग्नि\nv1\t2\tagni\n",
  );
  const resSa = matchLookupRowsAgainstCore(parsedSa.rows, saEntries, "sa");
  assert.equal(resSa.matched.length, 2);
  assert.equal(resSa.matched[0].matchKind, "exact");
  assert.equal(resSa.matched[0].entry.lemma_native, "अग्नि");
  assert.equal(resSa.matched[1].matchKind, "translit");
  assert.equal(resSa.matched[1].entry.lemma_native, "अग्नि");
}

// 3. Ambiguous homograph detection & POS disambiguation
{
  const homographCore = [
    {
      id: "syn_1",
      corpus_id: "grc-core",
      volume_id: "v1",
      lesson_id: "l1",
      lemma_native: "βίος",
      lemma_translit: "bíos",
      pos: "noun",
      gender: "m",
      definitions: [{ lang: "de", meaning: "Leben" }],
      tags: [],
    },
    {
      id: "syn_2",
      corpus_id: "grc-core",
      volume_id: "v1",
      lesson_id: "l1",
      lemma_native: "βιός",
      lemma_translit: "biós",
      pos: "adj",
      gender: null,
      definitions: [{ lang: "de", meaning: "gewaltsam" }],
      tags: [],
    },
  ];
  const parsedAmb = parseLookupTsv(
    "volume\tlesson\tlemma\tpos\nv1\t1\tβιος\t\nv1\t1\tβιος\tnoun\n",
  );
  const resAmb = matchLookupRowsAgainstCore(
    parsedAmb.rows,
    homographCore,
    "grc",
  );
  assert.equal(
    resAmb.ambiguous.length,
    1,
    "Unqualified diacritic-folded homograph must be marked ambiguous",
  );
  assert.equal(resAmb.ambiguous[0].candidates.length, 2);
  assert.equal(
    resAmb.matched.length,
    1,
    "POS column must disambiguate homograph",
  );
  assert.equal(resAmb.matched[0].entry.id, "syn_1");
}

// 4. parseEnabledLanguageCodes filtering
assert.deepEqual(parseEnabledLanguageCodes(undefined), ["sa", "hi", "grc"]);
assert.deepEqual(parseEnabledLanguageCodes(""), ["sa", "hi", "grc"]);
assert.deepEqual(parseEnabledLanguageCodes("grc,hi"), ["grc", "hi"]);
assert.deepEqual(parseEnabledLanguageCodes(" GRC , grc , sa "), ["grc", "sa"]);
assert.deepEqual(parseEnabledLanguageCodes("xx,unknown"), ["sa", "hi", "grc"]);

// 5. In-memory storage.createCorpus + copyEntriesToCorpus roundtrip
{
  const created = await storage.createCorpus({
    title: "Mein Altgriechisch",
    lang_code: "grc",
    initial_volume_title: "Band 1",
  });
  const createdBundle = await storage.getCorpusBundleAsync(created.id);
  assert.ok(createdBundle, "Newly created corpus bundle must be readable");
  const targetVolumeId = createdBundle.volumes[0].id;

  const hoSource = grcEntries.find((e) => e.id === "grc_core_0001");
  const autosSource = grcEntries.find((e) => e.id === "grc_core_0002");
  assert.ok(hoSource && autosSource);

  const originalHoNotes = hoSource.definitions.map((d) => d.notes);

  const firstCopy = await storage.copyEntriesToCorpus(created.id, [
    {
      sourceEntry: hoSource,
      volumeId: targetVolumeId,
      lessonNumber: 1,
      extraTags: ["lektion-1"],
      extraNotes: "Privatnotiz L1",
    },
    {
      sourceEntry: autosSource,
      volumeId: targetVolumeId,
      lessonNumber: 2,
      extraTags: ["pronomen"],
    },
  ]);
  assert.deepEqual(firstCopy, { added: 2, merged: 0 });

  const afterFirst = await storage.getCorpusBundleAsync(created.id);
  assert.equal(afterFirst.entries.length, 2);
  const copiedHo = afterFirst.entries.find((e) => e.lemma_native === "ὁ");
  assert.ok(copiedHo);
  assert.ok(copiedHo.definitions.some((d) => d.lang === "de"));
  assert.ok(copiedHo.definitions.some((d) => d.lang === "en"));
  assert.ok(copiedHo.tags.includes("lektion-1"));
  assert.ok(
    copiedHo.definitions.some((d) =>
      (d.notes || "").includes("Privatnotiz L1"),
    ),
  );

  // Ensure canonical source object was never mutated
  assert.deepEqual(
    hoSource.definitions.map((d) => d.notes),
    originalHoNotes,
  );

  // Repeat copy for existing lemma must merge rather than duplicate
  const secondCopy = await storage.copyEntriesToCorpus(created.id, [
    {
      sourceEntry: hoSource,
      volumeId: targetVolumeId,
      lessonNumber: 1,
      extraTags: ["wiederholt"],
      extraNotes: "Zweitnotiz",
    },
  ]);
  assert.deepEqual(secondCopy, { added: 0, merged: 1 });

  const afterSecond = await storage.getCorpusBundleAsync(created.id);
  assert.equal(afterSecond.entries.length, 2);
  const mergedHo = afterSecond.entries.find((e) => e.lemma_native === "ὁ");
  assert.ok(mergedHo.tags.includes("lektion-1"));
  assert.ok(mergedHo.tags.includes("wiederholt"));
  assert.ok(
    mergedHo.definitions.some((d) => (d.notes || "").includes("Zweitnotiz")),
  );

  // Repeating identical copy must be idempotent (0 changes, no duplicate note parts)
  const repeatCopy = await storage.copyEntriesToCorpus(created.id, [
    {
      sourceEntry: hoSource,
      volumeId: targetVolumeId,
      lessonNumber: 1,
      extraTags: ["wiederholt"],
      extraNotes: "Zweitnotiz",
    },
  ]);
  assert.deepEqual(repeatCopy, { added: 0, merged: 0 });
  const afterRepeat = await storage.getCorpusBundleAsync(created.id);
  const repeatHo = afterRepeat.entries.find((e) => e.lemma_native === "ὁ");
  assert.equal(
    (repeatHo.definitions[0].notes || "").match(/Zweitnotiz/g)?.length,
    1,
    "Identical repeat copy must not duplicate notes",
  );

  // Exporting multi-note entry and re-importing via importTSV must also be idempotent
  const exportedRow = formatStandardTsvRow(repeatHo, 1);
  const reimportCount = await storage.importTSV(
    `${TSV_EXPORT_HEADER}\n${exportedRow}\n`,
    created.id,
  );
  assert.equal(
    reimportCount,
    0,
    "Re-importing an unmodified exported multi-note TSV row must report 0 changes",
  );
}

console.log(
  "test-lookup passed: lookup TSV parsing, core matching, language filters, and copyEntriesToCorpus verified.",
);
