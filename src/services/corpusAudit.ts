import { getUiLocale } from "../i18n";
import {
  buildAncientGreekLinks,
  lookupAncientGreekWiktionary,
} from "../providers/greekDictionary";
import {
  fetchWithTimeout,
  lookupMcGregorExact,
} from "../providers/hindiDictionary";
import { iastToSlp1 } from "../providers/monierWilliams";
import type { StudyCardItem } from "../types";
import {
  adaptDictionaryUrlForRuntime,
  getDcsFallbackHint,
  isDesktopRuntime,
} from "./dictionaryLinks";
import { greekToLatinTranslit } from "./greekTransliteration";
import {
  devanagariHindiToIastSync,
  devanagariToIastSync,
} from "./transliteration";

export type AuditIssueType =
  | "not_found"
  | "pos_mismatch"
  | "gender_missing"
  | "translit_mismatch";

export interface AuditFinding {
  entryId: string;
  lemmaNative: string;
  lemmaTranslit: string;
  currentPos?: string | null;
  currentGender?: string | null;
  issueType: AuditIssueType;
  message: string;
  suggestedTranslit?: string;
  suggestedPos?: string;
  suggestedGender?: string;
  lookupUrl: string;
  lookupLabel: string;
  lookupTitle?: string;
}

export interface AuditOptions {
  signal?: AbortSignal;
  onProgress?: (done: number, total: number) => void;
}

const WIKTIONARY_POS_MAP: Record<string, string> = {
  noun: "noun",
  "proper noun": "noun",
  verb: "verb",
  adjective: "adj",
  determiner: "adj",
  adverb: "adv",
  pronoun: "pron",
  postposition: "postp",
  preposition: "postp",
  conjunction: "conj",
  particle: "part",
  interjection: "interj",
  numeral: "num",
};

const INDECLINABLE_POS = new Set(["adv", "part", "conj", "interj", "postp"]);

function isPosCompatible(currentPos: string, wikiPosList: string[]): boolean {
  if (wikiPosList.includes(currentPos)) return true;
  if (
    currentPos === "ind" &&
    wikiPosList.some((p) => INDECLINABLE_POS.has(p))
  ) {
    return true;
  }
  return false;
}

const POS_CANON_MAP: Record<string, string> = {
  subst: "noun",
  konj: "conj",
  ptk: "part",
};

function canonicalPos(pos?: string | null): string {
  const lower = (pos ?? "").toLowerCase().trim();
  return POS_CANON_MAP[lower] ?? lower;
}

function normalizeLookupHeadword(raw: string): string {
  return raw
    .replace(/\s*\([^)]*\)/g, "")
    .split(/[\/,;]/)[0]
    .replace(/[।|?!.,]+$/g, "")
    .trim();
}

function isSimpleSingleWord(text: string): boolean {
  const t = text.trim();
  return Boolean(t) && !/[\s\/,;()\-]/.test(t);
}

const HINDI_REQUIRED_MARKERS: Array<[RegExp, RegExp, string]> = [
  [/[ाआ]/, /ā/i, "Langes ā (ा/आ)"],
  [/[ीई]/, /ī/i, "Langes ī (ी/ई)"],
  [/[ूऊ]/, /ū/i, "Langes ū (ू/ऊ)"],
  [/क़/, /q/i, "Nukta q (क़)"],
  [/ग़/, /ġ/i, "Nukta ġ (ग़)"],
  [/ज़/, /z/i, "Nukta z (ज़)"],
  [/फ़/, /f/i, "Nukta f (फ़)"],
];

async function resolveHindiFallbackMcGregor(
  entry: StudyCardItem,
  headword: string,
  mcgregorUrl: string,
  wiktionaryMsg: string,
  signal?: AbortSignal,
): Promise<AuditFinding | null> {
  const isEn = getUiLocale() === "en";
  const mcEntries = await lookupMcGregorExact(headword, signal);
  if (mcEntries === null) return null;
  if (mcEntries.length === 0) {
    return {
      entryId: entry.entry_id,
      lemmaNative: entry.lemma_native,
      lemmaTranslit: entry.lemma_translit,
      currentPos: entry.pos,
      currentGender: entry.gender,
      issueType: "not_found",
      message: wiktionaryMsg,
      lookupUrl: mcgregorUrl,
      lookupLabel: "↗ McGregor (DSAL)",
    };
  }
  const exactHits = mcEntries.filter(
    (e) => e.headwordDeva.normalize("NFC") === headword.normalize("NFC"),
  );
  const mcPosList = [
    ...new Set(
      exactHits
        .flatMap((e) => e.posList)
        .filter((v): v is string => Boolean(v)),
    ),
  ];
  const currentPos = canonicalPos(entry.pos);
  if (
    mcPosList.length === 1 &&
    currentPos &&
    !isPosCompatible(currentPos, mcPosList)
  ) {
    return {
      entryId: entry.entry_id,
      lemmaNative: entry.lemma_native,
      lemmaTranslit: entry.lemma_translit,
      currentPos: entry.pos,
      currentGender: entry.gender,
      issueType: "pos_mismatch",
      message: isEn
        ? `Part of speech “${entry.pos}” differs from McGregor (${mcPosList.join(", ")}).`
        : `Wortart „${entry.pos}“ weicht von McGregor (${mcPosList.join(", ")}) ab.`,
      suggestedPos: mcPosList[0],
      lookupUrl: mcgregorUrl,
      lookupLabel: "↗ McGregor (DSAL)",
    };
  }
  return null;
}

async function auditHindiEntry(
  entry: StudyCardItem,
  signal?: AbortSignal,
): Promise<AuditFinding[]> {
  const isEn = getUiLocale() === "en";
  const findings: AuditFinding[] = [];
  const headword = normalizeLookupHeadword(entry.lemma_native);
  if (!headword) return findings;

  const mcgregorUrl = `https://dsal.uchicago.edu/cgi-bin/app/mcgregor_query.py?qs=${encodeURIComponent(headword)}&matchtype=default`;

  const rawTranslit = entry.lemma_translit?.trim() ?? "";
  if (!rawTranslit) {
    const derivedIast = devanagariHindiToIastSync(entry.lemma_native.trim());
    findings.push({
      entryId: entry.entry_id,
      lemmaNative: entry.lemma_native,
      lemmaTranslit: entry.lemma_translit,
      currentPos: entry.pos,
      currentGender: entry.gender,
      issueType: "translit_mismatch",
      message: isEn
        ? `Transliteration missing (suggestion: “${derivedIast}”).`
        : `Umschrift fehlt (Vorschlag: „${derivedIast}“).`,
      suggestedTranslit: derivedIast,
      lookupUrl: mcgregorUrl,
      lookupLabel: "↗ McGregor (DSAL)",
    });
  } else {
    const missingMarkers = HINDI_REQUIRED_MARKERS.filter(
      ([devaRe, iastRe]) =>
        devaRe.test(entry.lemma_native) && !iastRe.test(rawTranslit),
    ).map(([, , label]) => label);

    if (missingMarkers.length > 0) {
      const derivedIast = devanagariHindiToIastSync(entry.lemma_native.trim());
      findings.push({
        entryId: entry.entry_id,
        lemmaNative: entry.lemma_native,
        lemmaTranslit: entry.lemma_translit,
        currentPos: entry.pos,
        currentGender: entry.gender,
        issueType: "translit_mismatch",
        message: isEn
          ? `Transliteration “${rawTranslit}” missing: ${missingMarkers.join(", ")} (suggestion: “${derivedIast}”).`
          : `Umschrift „${rawTranslit}“ fehlt: ${missingMarkers.join(", ")} (Vorschlag: „${derivedIast}“).`,
        suggestedTranslit: derivedIast,
        lookupUrl: mcgregorUrl,
        lookupLabel: "↗ McGregor (DSAL)",
      });
    }
  }

  // Multi-word phrases / compound verbs are rarely indexed directly as headwords on Wiktionary;
  // local IAST & Nukta validation above already checked them.
  if (/\s/.test(headword)) return findings;

  try {
    const res = await fetchWithTimeout(
      `https://en.wiktionary.org/api/rest_v1/page/definition/${encodeURIComponent(headword)}`,
      6000,
      signal,
    );
    if (!res.ok) {
      const fallbackFinding = await resolveHindiFallbackMcGregor(
        entry,
        headword,
        mcgregorUrl,
        isEn
          ? `“${headword}” not found in Wiktionary (hi) or McGregor (DSAL).`
          : `„${headword}“ weder in Wiktionary (hi) noch in McGregor (DSAL) gefunden.`,
        signal,
      );
      if (fallbackFinding) findings.push(fallbackFinding);
      return findings;
    }

    const data = (await res.json()) as Record<
      string,
      Array<{ partOfSpeech?: string }>
    >;
    const hiEntries = data.hi ?? [];
    if (hiEntries.length === 0) {
      const fallbackFinding = await resolveHindiFallbackMcGregor(
        entry,
        headword,
        mcgregorUrl,
        isEn
          ? `No Hindi section for “${headword}” in Wiktionary and no match in McGregor (DSAL).`
          : `Kein Hindi-Abschnitt für „${headword}“ in Wiktionary und kein Treffer in McGregor (DSAL).`,
        signal,
      );
      if (fallbackFinding) findings.push(fallbackFinding);
      return findings;
    }

    const wikiPosList = hiEntries
      .map((e) => WIKTIONARY_POS_MAP[(e.partOfSpeech ?? "").toLowerCase()])
      .filter((v): v is string => Boolean(v));
    const currentPos = canonicalPos(entry.pos);

    if (
      wikiPosList.length > 0 &&
      currentPos &&
      !isPosCompatible(currentPos, wikiPosList)
    ) {
      findings.push({
        entryId: entry.entry_id,
        lemmaNative: entry.lemma_native,
        lemmaTranslit: entry.lemma_translit,
        currentPos: entry.pos,
        currentGender: entry.gender,
        issueType: "pos_mismatch",
        message: isEn
          ? `Part of speech “${entry.pos}” differs from Wiktionary (${wikiPosList.join(", ")}).`
          : `Wortart „${entry.pos}“ weicht von Wiktionary (${wikiPosList.join(", ")}) ab.`,
        suggestedPos: wikiPosList[0],
        lookupUrl: `https://en.wiktionary.org/wiki/${encodeURIComponent(headword)}#Hindi`,
        lookupLabel: "↗ Wiktionary",
      });
    }
  } catch (err) {
    if (
      err instanceof DOMException &&
      err.name === "AbortError" &&
      signal?.aborted
    ) {
      throw err;
    }
  }

  return findings;
}

async function auditSanskritEntry(
  entry: StudyCardItem,
  signal?: AbortSignal,
): Promise<AuditFinding[]> {
  const isEn = getUiLocale() === "en";
  const findings: AuditFinding[] = [];
  const headword = normalizeLookupHeadword(entry.lemma_native);
  if (!headword) return findings;

  const derivedIast = devanagariToIastSync(headword);
  const cleanTranslit = normalizeLookupHeadword(entry.lemma_translit);
  const rawDcsUrl = `https://www.sanskrit-linguistics.org/dcs/index.php?contents=abfrage&word=${encodeURIComponent(cleanTranslit || derivedIast)}&query_type=1&sort_by=alpha`;
  const dcsAdapted = adaptDictionaryUrlForRuntime(
    rawDcsUrl,
    isDesktopRuntime(),
  );
  const dcsUrl = dcsAdapted.url;
  const dcsHint = dcsAdapted.usedDcsFallback
    ? getDcsFallbackHint(isEn ? "en" : "de")
    : null;
  const dcsLabel = dcsHint ? `↗ DCS ${dcsHint.labelSuffix}` : "↗ DCS";
  const dcsTitle = dcsHint?.title;

  if (
    isSimpleSingleWord(headword) &&
    (!cleanTranslit || cleanTranslit.toLowerCase() !== derivedIast)
  ) {
    findings.push({
      entryId: entry.entry_id,
      lemmaNative: entry.lemma_native,
      lemmaTranslit: entry.lemma_translit,
      currentPos: entry.pos,
      currentGender: entry.gender,
      issueType: "translit_mismatch",
      message: cleanTranslit
        ? isEn
          ? `Transliteration “${entry.lemma_translit}” differs from “${derivedIast}”.`
          : `Umschrift „${entry.lemma_translit}“ weicht von „${derivedIast}“ ab.`
        : isEn
          ? `Transliteration missing (suggestion: “${derivedIast}”).`
          : `Umschrift fehlt (Vorschlag: „${derivedIast}“).`,
      suggestedTranslit: derivedIast,
      lookupUrl: dcsUrl,
      lookupLabel: dcsLabel,
      ...(dcsTitle ? { lookupTitle: dcsTitle } : {}),
    });
  }

  const slp1Key = iastToSlp1((cleanTranslit || derivedIast).toLowerCase());
  if (!slp1Key) return findings;

  try {
    const apiUrl = `https://www.sanskrit-lexicon.uni-koeln.de/scans/csl-apidev/getword.php?dict=mw&key=${encodeURIComponent(slp1Key)}&input=slp1&output=deva`;
    const res = await fetchWithTimeout(apiUrl, 6000, signal);
    if (!res.ok) return findings;
    const html = await res.text();
    if (/<h2>\s*not found:/i.test(html)) {
      findings.push({
        entryId: entry.entry_id,
        lemmaNative: entry.lemma_native,
        lemmaTranslit: entry.lemma_translit,
        currentPos: entry.pos,
        currentGender: entry.gender,
        issueType: "not_found",
        message: isEn
          ? `“${cleanTranslit || headword}” (SLP1: ${slp1Key}) not directly found in Monier-Williams.`
          : `„${cleanTranslit || headword}“ (SLP1: ${slp1Key}) nicht direkt in Monier-Williams gefunden.`,
        lookupUrl: dcsUrl,
        lookupLabel: dcsLabel,
        ...(dcsTitle ? { lookupTitle: dcsTitle } : {}),
      });
      return findings;
    }

    const ogMatch = html.match(
      /<meta\s+property=["']og:description["']\s+content=["']([^"']*)["']/i,
    );
    const summary = ogMatch?.[1] ?? "";
    if (canonicalPos(entry.pos) === "noun" && !entry.gender?.trim()) {
      const genderMatch = summary.match(/\b([mfn])\.\s/);
      if (genderMatch?.[1]) {
        findings.push({
          entryId: entry.entry_id,
          lemmaNative: entry.lemma_native,
          lemmaTranslit: entry.lemma_translit,
          currentPos: entry.pos,
          currentGender: entry.gender,
          issueType: "gender_missing",
          message: isEn
            ? `Gender missing; Monier-Williams lists “${genderMatch[1]}.”.`
            : `Genus fehlt; Monier-Williams nennt „${genderMatch[1]}.“.`,
          suggestedGender: genderMatch[1],
          lookupUrl: apiUrl,
          lookupLabel: "↗ Cologne MW",
        });
      }
    }
  } catch (err) {
    if (
      err instanceof DOMException &&
      err.name === "AbortError" &&
      signal?.aborted
    ) {
      throw err;
    }
  }

  return findings;
}

async function auditGreekEntry(
  entry: StudyCardItem,
  signal?: AbortSignal,
): Promise<AuditFinding[]> {
  const isEn = getUiLocale() === "en";
  const findings: AuditFinding[] = [];
  const headword = normalizeLookupHeadword(entry.lemma_native).normalize("NFC");
  if (!headword) return findings;

  const logeionLink =
    buildAncientGreekLinks(headword)[0]?.url ??
    `https://logeion.uchicago.edu/${encodeURIComponent(headword)}`;
  const rawTranslit = entry.lemma_translit?.trim() ?? "";

  if (!rawTranslit && isSimpleSingleWord(headword)) {
    const derivedLatin = greekToLatinTranslit(headword);
    if (derivedLatin) {
      findings.push({
        entryId: entry.entry_id,
        lemmaNative: entry.lemma_native,
        lemmaTranslit: entry.lemma_translit,
        currentPos: entry.pos,
        currentGender: entry.gender,
        issueType: "translit_mismatch",
        message: isEn
          ? `Transliteration missing (suggestion: “${derivedLatin}”).`
          : `Umschrift fehlt (Vorschlag: „${derivedLatin}“).`,
        suggestedTranslit: derivedLatin,
        lookupUrl: logeionLink,
        lookupLabel: "↗ Logeion",
      });
    }
  }

  if (/\s/.test(headword)) return findings;

  try {
    const hit = await lookupAncientGreekWiktionary(headword, false, signal);
    if (!hit || hit.entries.length === 0) {
      findings.push({
        entryId: entry.entry_id,
        lemmaNative: entry.lemma_native,
        lemmaTranslit: entry.lemma_translit,
        currentPos: entry.pos,
        currentGender: entry.gender,
        issueType: "not_found",
        message: isEn
          ? `“${headword}” not found directly as an Ancient Greek entry in Wiktionary.`
          : `„${headword}“ nicht direkt als Altgriechisch-Lemma in Wiktionary gefunden.`,
        lookupUrl: logeionLink,
        lookupLabel: "↗ Logeion",
      });
      return findings;
    }

    const wikiPosList = hit.entries
      .map((e) => WIKTIONARY_POS_MAP[(e.partOfSpeech ?? "").toLowerCase()])
      .filter((v): v is string => Boolean(v));
    const currentPos = canonicalPos(entry.pos);

    if (
      wikiPosList.length > 0 &&
      currentPos &&
      !isPosCompatible(currentPos, wikiPosList)
    ) {
      findings.push({
        entryId: entry.entry_id,
        lemmaNative: entry.lemma_native,
        lemmaTranslit: entry.lemma_translit,
        currentPos: entry.pos,
        currentGender: entry.gender,
        issueType: "pos_mismatch",
        message: isEn
          ? `Part of speech “${entry.pos}” differs from Wiktionary (${wikiPosList.join(", ")}).`
          : `Wortart „${entry.pos}“ weicht von Wiktionary (${wikiPosList.join(", ")}) ab.`,
        suggestedPos: wikiPosList[0],
        lookupUrl: `https://en.wiktionary.org/wiki/${encodeURIComponent(hit.matchedHeadword)}#Ancient_Greek`,
        lookupLabel: "↗ Wiktionary",
      });
    }
  } catch (err) {
    if (
      err instanceof DOMException &&
      err.name === "AbortError" &&
      signal?.aborted
    ) {
      throw err;
    }
  }

  return findings;
}

export async function auditEntriesOnline(
  entries: StudyCardItem[],
  langOrIsHindi: string | boolean,
  options: AuditOptions = {},
): Promise<AuditFinding[]> {
  const { signal, onProgress } = options;
  const langCode =
    typeof langOrIsHindi === "boolean"
      ? langOrIsHindi
        ? "hi"
        : "sa"
      : langOrIsHindi.toLowerCase().trim();
  const total = entries.length;
  const allFindings: AuditFinding[] = [];
  let done = 0;
  const concurrency = 4;

  const auditOne = (entry: StudyCardItem) => {
    if (langCode === "hi") return auditHindiEntry(entry, signal);
    if (langCode === "grc") return auditGreekEntry(entry, signal);
    return auditSanskritEntry(entry, signal);
  };

  for (let i = 0; i < entries.length; i += concurrency) {
    if (signal?.aborted) break;
    const batch = entries.slice(i, i + concurrency);
    const batchResults = await Promise.all(batch.map(auditOne));
    for (const items of batchResults) {
      allFindings.push(...items);
    }
    done += batch.length;
    onProgress?.(done, total);
  }

  return allFindings;
}
