import type { EntryData } from "../types";
import {
  betaCodeToGreek,
  containsGreek,
  greekToLatinTranslit,
  stripGreekDiacritics,
} from "./greekTransliteration";
import { containsDevanagari, transliterateDevanagariToIast } from "./iastCore";

export const LOOKUP_TSV_TEMPLATE_HEADER =
  "volume\tlesson\tnative\ttransliteration\tpos\tgender\tmeaning_de\tmeaning_en\ttags\tnotes";

export interface LookupTsvRow {
  rowIndex: number;
  volume: string;
  lesson: number;
  lemma: string;
  pos: string;
  tags: string[];
  notes: string;
}

export type LookupMatchKind = "exact" | "normalized" | "translit";

export interface LookupMatchedItem {
  row: LookupTsvRow;
  entry: EntryData;
  matchKind: LookupMatchKind;
}

export interface LookupAmbiguousItem {
  row: LookupTsvRow;
  candidates: EntryData[];
  selectedEntryId: string;
}

export interface LookupUnmatchedItem {
  row: LookupTsvRow;
}

export interface LookupResolutionResult {
  matched: LookupMatchedItem[];
  ambiguous: LookupAmbiguousItem[];
  unmatched: LookupUnmatchedItem[];
}

export function sanitizeTsvField(val: string | null | undefined): string {
  if (!val) return "";
  return val.replace(/[\r\n\t]+/g, " ").trim();
}

export function formatTsvCell(val: string | null | undefined): string {
  const clean = sanitizeTsvField(val);
  // Neutralize spreadsheet formula triggers at the cell boundary without altering `-` placeholders
  return clean.replace(/^[=+@]/, "'$&");
}

export function unescapeTsvCell(val: string | null | undefined): string {
  if (!val) return "";
  return val
    .replace(/\r/g, "")
    .trim()
    .replace(/^'(?=[=+@])/, "");
}

function foldLatin(text: string): string {
  return text
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .toLowerCase()
    .replace(/\s+/g, " ")
    .trim();
}

function stripDevaNukta(text: string): string {
  return text
    .normalize("NFD")
    .replace(/\u093c/g, "")
    .normalize("NFC")
    .replace(/\s+/g, " ")
    .trim();
}

function normalizeNativeExact(text: string): string {
  return text.normalize("NFC").replace(/\s+/g, " ").trim();
}

/**
 * Parses a minimal 3-column lookup TSV (`volume`, `lesson`, `lemma`/`native`,
 * optionally plus `pos`, `tags`, `notes`). Returns `isLookupMode: false` when
 * any `meaning*` header is present so standard 8-/9-/10-column TSVs keep their path.
 */
export function parseLookupTsv(
  tsvContent: string,
  defaultVolume = "v1",
): { isLookupMode: boolean; rows: LookupTsvRow[] } {
  const cleaned = tsvContent.replace(/^\uFEFF/, "").replace(/\r\n?/g, "\n");
  const lines = cleaned
    .split("\n")
    .map((line) => line.replace(/\r/g, ""))
    .filter((line) => line.trim().length > 0);
  if (lines.length < 2) {
    return { isLookupMode: false, rows: [] };
  }

  const header = lines[0].split("\t").map((h) => h.trim().toLowerCase());
  if (header.some((h) => h.includes("meaning"))) {
    return { isLookupMode: false, rows: [] };
  }

  const colLemma = header.findIndex((h) => h === "lemma" || h === "native");
  if (colLemma < 0) {
    return { isLookupMode: false, rows: [] };
  }

  const colVol = header.indexOf("volume");
  const colLes = header.indexOf("lesson");
  const colPos = header.indexOf("pos");
  const colTag = header.indexOf("tags");
  const colNotes = header.findIndex(
    (h) => h === "notes" || h === "note" || h === "notiz" || h === "notizen",
  );

  const fallbackVol = defaultVolume.trim() || "v1";
  const rows: LookupTsvRow[] = [];

  for (let i = 1; i < lines.length; i++) {
    const parts = lines[i].split("\t");
    const lemma = unescapeTsvCell(parts[colLemma]);
    if (!lemma) continue;

    const vol =
      colVol >= 0 ? unescapeTsvCell(parts[colVol]) || fallbackVol : fallbackVol;
    const lesRaw = colLes >= 0 ? unescapeTsvCell(parts[colLes]) : "1";
    const lesDigits = lesRaw.replace(/\D+/g, "");
    const lesson = Math.max(
      1,
      Number.parseInt(lesDigits || lesRaw || "1", 10) || 1,
    );
    const pos = colPos >= 0 ? unescapeTsvCell(parts[colPos]) : "";
    const rawTags = colTag >= 0 ? unescapeTsvCell(parts[colTag]) : "";
    const tags = rawTags
      ? rawTags
          .split(";")
          .map((t) => t.trim())
          .filter(Boolean)
      : [];
    const notes = colNotes >= 0 ? unescapeTsvCell(parts[colNotes]) : "";

    rows.push({
      rowIndex: i,
      volume: vol,
      lesson,
      lemma,
      pos,
      tags,
      notes,
    });
  }

  return { isLookupMode: true, rows };
}

function pushToMap(
  map: Map<string, EntryData[]>,
  key: string,
  entry: EntryData,
) {
  if (!key) return;
  const list = map.get(key) ?? [];
  list.push(entry);
  map.set(key, list);
}

function dedupeEntries(entries: EntryData[]): EntryData[] {
  const seen = new Set<string>();
  const out: EntryData[] = [];
  for (const e of entries) {
    if (!seen.has(e.id)) {
      seen.add(e.id);
      out.push(e);
    }
  }
  return out;
}

/**
 * Matches parsed lookup rows against a language's canonical core entries across
 * exact native script, normalized native script, and transliteration/Beta Code tiers.
 */
export function matchLookupRowsAgainstCore(
  rows: LookupTsvRow[],
  coreEntries: EntryData[],
  langCode: string,
): LookupResolutionResult {
  const lang = langCode.toLowerCase().trim();
  const isGreek = lang === "grc";

  const exactMap = new Map<string, EntryData[]>();
  const normalizedMap = new Map<string, EntryData[]>();
  const translitMap = new Map<string, EntryData[]>();

  for (const entry of coreEntries) {
    const exactNat = normalizeNativeExact(entry.lemma_native);
    pushToMap(exactMap, isGreek ? exactNat.toLowerCase() : exactNat, entry);

    const normNat = isGreek
      ? stripGreekDiacritics(exactNat)
      : stripDevaNukta(exactNat);
    pushToMap(normalizedMap, normNat, entry);

    if (entry.lemma_translit) {
      pushToMap(translitMap, foldLatin(entry.lemma_translit), entry);
    }
  }

  const matched: LookupMatchedItem[] = [];
  const ambiguous: LookupAmbiguousItem[] = [];
  const unmatched: LookupUnmatchedItem[] = [];

  for (const row of rows) {
    const queryExact = normalizeNativeExact(row.lemma);
    let candidates: EntryData[] = [];
    let matchKind: LookupMatchKind = "exact";

    // Tier 1: exact NFC native match
    candidates = dedupeEntries(
      exactMap.get(isGreek ? queryExact.toLowerCase() : queryExact) ?? [],
    );

    // Tier 2: diacritic-/nukta-normalized native match
    if (candidates.length === 0) {
      const queryNorm = isGreek
        ? stripGreekDiacritics(queryExact)
        : stripDevaNukta(queryExact);
      const hit = normalizedMap.get(queryNorm);
      if (hit && hit.length > 0) {
        candidates = dedupeEntries(hit);
        matchKind = "normalized";
      }
    }

    // Tier 3: folded Latin transliteration and Beta Code / Devanagari IAST projection
    if (candidates.length === 0) {
      const tier3Hits: EntryData[] = [];
      const folded = foldLatin(row.lemma);
      if (folded) {
        tier3Hits.push(...(translitMap.get(folded) ?? []));
      }
      if (isGreek && !containsGreek(queryExact)) {
        const betaNorm = stripGreekDiacritics(betaCodeToGreek(queryExact));
        if (betaNorm) {
          tier3Hits.push(...(normalizedMap.get(betaNorm) ?? []));
        }
      } else if (!isGreek && containsDevanagari(queryExact)) {
        const iastFolded = foldLatin(
          transliterateDevanagariToIast(
            queryExact,
            lang === "hi" ? "hi" : "sa",
          ),
        );
        if (iastFolded) {
          tier3Hits.push(...(translitMap.get(iastFolded) ?? []));
        }
      }
      candidates = dedupeEntries(tier3Hits);
      matchKind = "translit";
    }

    if (candidates.length > 1 && row.pos) {
      const wantPos = row.pos.toLowerCase().trim();
      const posFiltered = candidates.filter(
        (c) => (c.pos || "").toLowerCase().trim() === wantPos,
      );
      if (posFiltered.length > 0) {
        candidates = posFiltered;
      }
    }

    if (candidates.length === 1) {
      matched.push({ row, entry: candidates[0], matchKind });
    } else if (candidates.length > 1) {
      ambiguous.push({
        row,
        candidates,
        selectedEntryId: candidates[0].id,
      });
    } else {
      unmatched.push({ row });
    }
  }

  return { matched, ambiguous, unmatched };
}

/**
 * Formats unmatched lookup rows as an import-ready 10-column TSV template with
 * pre-filled transliteration when the input lemma uses native script.
 */
export function formatUnmatchedAsTsvTemplate(
  unmatched: LookupUnmatchedItem[],
  langCode: string,
): string {
  const lang = langCode.toLowerCase().trim();
  const rows = unmatched.map(({ row }) => {
    let translit = "";
    if (lang === "grc" && containsGreek(row.lemma)) {
      translit = greekToLatinTranslit(row.lemma);
    } else if (
      (lang === "hi" || lang === "sa") &&
      containsDevanagari(row.lemma)
    ) {
      translit = transliterateDevanagariToIast(
        row.lemma,
        lang === "hi" ? "hi" : "sa",
      );
    }
    const tags = row.tags
      .map((t) => sanitizeTsvField(t))
      .filter(Boolean)
      .join(";");
    return [
      row.volume,
      String(row.lesson),
      row.lemma,
      translit,
      row.pos,
      "-",
      "",
      "",
      tags,
      row.notes,
    ]
      .map((cell) => formatTsvCell(cell))
      .join("\t");
  });
  return [LOOKUP_TSV_TEMPLATE_HEADER, ...rows].join("\n");
}
