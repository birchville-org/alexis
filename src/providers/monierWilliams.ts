import { getUiLocale } from "../i18n";
import { resolveDictionaryLinks } from "../services/dictionaryLinks";
import {
  containsDevanagari,
  devanagariToIast,
  hkToIast,
  iastToDevanagariSync,
  iastToHk,
  isHarvardKyotoInput,
} from "../services/transliteration";
import type { DictionaryProvider, DictionaryResult } from "../types";

interface CologneDictSpec {
  code: "mw" | "pw";
  labelDe: string;
  labelEn: string;
  linkLabelDe: string;
  linkLabelEn: string;
  searchMaskUrl: string;
  searchMaskLabelDe: string;
  searchMaskLabelEn: string;
}

const COLOGNE_DICTS: CologneDictSpec[] = [
  {
    code: "mw",
    labelDe: "Monier-Williams (1899, EN)",
    labelEn: "Monier-Williams (1899, EN)",
    linkLabelDe: "↗ Vollständigen Artikel im Cologne MW öffnen",
    linkLabelEn: "↗ Open full entry in Cologne MW",
    searchMaskUrl:
      "https://www.sanskrit-lexicon.uni-koeln.de/scans/MWScan/2020/web/webtc/indexcaller.php",
    searchMaskLabelDe: "↗ Suchmaske Cologne MW öffnen",
    searchMaskLabelEn: "↗ Open Cologne MW search",
  },
  {
    code: "pw",
    labelDe: "Böhtlingk Petersburger Wörterbuch (DE)",
    labelEn: "Böhtlingk St. Petersburg Dictionary (DE)",
    linkLabelDe: "↗ Vollständigen Artikel im Cologne PW öffnen",
    linkLabelEn: "↗ Open full entry in Cologne PW",
    searchMaskUrl:
      "https://www.sanskrit-lexicon.uni-koeln.de/scans/PWScan/2020/web/webtc/indexcaller.php",
    searchMaskLabelDe: "↗ Suchmaske Cologne PW öffnen",
    searchMaskLabelEn: "↗ Open Cologne PW search",
  },
];

const IAST_TO_SLP1_DIGRAPHS: [string, string][] = [
  ["kh", "K"],
  ["gh", "G"],
  ["ch", "C"],
  ["jh", "J"],
  ["ṭh", "W"],
  ["ḍh", "Q"],
  ["th", "T"],
  ["dh", "D"],
  ["ph", "P"],
  ["bh", "B"],
  ["ai", "E"],
  ["au", "O"],
];

const IAST_TO_SLP1_CHARS: Record<string, string> = {
  ā: "A",
  ī: "I",
  ū: "U",
  ṛ: "f",
  ṝ: "F",
  ḷ: "x",
  ḹ: "X",
  ṃ: "M",
  ṁ: "M",
  ḥ: "H",
  ṅ: "N",
  ñ: "Y",
  ṭ: "w",
  ḍ: "q",
  ṇ: "R",
  ś: "S",
  ṣ: "z",
};

export function iastToSlp1(iast: string): string {
  let out = iast.toLowerCase();
  for (const [src, dst] of IAST_TO_SLP1_DIGRAPHS) {
    out = out.replaceAll(src, dst);
  }
  return Array.from(out)
    .map((ch) => IAST_TO_SLP1_CHARS[ch] ?? ch)
    .join("");
}

function decodeHtmlEntities(text: string): string {
  return text
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&nbsp;/g, " ");
}

function extractCologneSummary(html: string): string | null {
  if (/<h2>\s*not found:/i.test(html)) {
    return null;
  }
  const ogMatch = html.match(
    /<meta\s+property=["']og:description["']\s+content=["']([^"']*)["']/i,
  );
  if (ogMatch?.[1]) {
    const cleaned = decodeHtmlEntities(ogMatch[1]).replace(/\s+/g, " ").trim();
    if (cleaned) return cleaned;
  }
  const bodyMatch = html.match(/<body[^>]*>([\s\S]*?)<\/body>/i);
  const target = bodyMatch ? bodyMatch[1] : html;
  const text = decodeHtmlEntities(target.replace(/<[^>]+>/g, " "))
    .replace(/\s+/g, " ")
    .trim();
  return text || null;
}

async function fetchCologneEntry(
  spec: CologneDictSpec,
  rawQuery: string,
  slp1Key: string,
): Promise<DictionaryResult> {
  const isEn = getUiLocale() === "en";
  const label = isEn ? spec.labelEn : spec.labelDe;
  const linkLabel = isEn ? spec.linkLabelEn : spec.linkLabelDe;
  const searchMaskLabel = isEn
    ? spec.searchMaskLabelEn
    : spec.searchMaskLabelDe;
  const apiUrl = `https://www.sanskrit-lexicon.uni-koeln.de/scans/csl-apidev/getword.php?dict=${spec.code}&key=${encodeURIComponent(slp1Key)}&input=slp1&output=deva`;

  try {
    const response = await fetch(apiUrl);
    if (!response.ok) {
      throw new Error(`Cologne API status ${response.status}`);
    }
    const html = await response.text();
    const summary = extractCologneSummary(html);
    if (summary) {
      return {
        source: label,
        headword: rawQuery,
        transliteration: slp1Key !== rawQuery ? `SLP1: ${slp1Key}` : undefined,
        definitions: [summary],
        externalUrl: apiUrl,
        externalLabel: linkLabel,
      };
    }
    return {
      source: label,
      headword: rawQuery,
      transliteration: slp1Key !== rawQuery ? `SLP1: ${slp1Key}` : undefined,
      definitions: [
        isEn
          ? `No direct match found for “${rawQuery}” (${slp1Key}). Try the search form.`
          : `Kein direkter Treffer für „${rawQuery}“ (${slp1Key}). In der Suchmaske weiter recherchieren.`,
      ],
      externalUrl: spec.searchMaskUrl,
      externalLabel: searchMaskLabel,
    };
  } catch {
    return {
      source: label,
      headword: rawQuery,
      transliteration: slp1Key !== rawQuery ? `SLP1: ${slp1Key}` : undefined,
      definitions: [
        isEn
          ? "Open search form in the Cologne Sanskrit Lexicon."
          : "Suchmaske im Cologne Sanskrit Lexicon öffnen.",
      ],
      externalUrl: spec.searchMaskUrl,
      externalLabel: searchMaskLabel,
    };
  }
}

export class MonierWilliamsProvider implements DictionaryProvider {
  id = "monier-williams";
  name = "Sanskrit-Wörterbücher (MW, PW, DCS, NWS)";
  supportedLanguages = ["sa"];

  async lookup(query: string): Promise<DictionaryResult[]> {
    const rawQuery = query.trim();
    if (!rawQuery) return [];

    let iastQuery = rawQuery.toLowerCase();
    if (containsDevanagari(rawQuery)) {
      iastQuery = await devanagariToIast(rawQuery);
    } else if (isHarvardKyotoInput(rawQuery, true)) {
      iastQuery = hkToIast(rawQuery);
    }
    const slp1Key = iastToSlp1(iastQuery);
    const hkQuery = iastToHk(iastQuery);
    const devaQuery = containsDevanagari(rawQuery)
      ? rawQuery
      : iastToDevanagariSync(iastQuery);

    const cologneResults = await Promise.all(
      COLOGNE_DICTS.map((spec) => fetchCologneEntry(spec, rawQuery, slp1Key)),
    );

    const externalLinks = resolveDictionaryLinks("sa", {
      query: rawQuery,
      native: devaQuery,
      translit: iastQuery,
      stripped: iastQuery,
      hk: hkQuery,
      slp1: slp1Key,
    });

    if (externalLinks.length === 0) {
      return cologneResults;
    }

    const isEn = getUiLocale() === "en";
    const externalPortalsResult: DictionaryResult = {
      source: isEn ? "Other Sanskrit Portals" : "Weitere Sanskrit-Portale",
      headword: iastQuery,
      definitions: [
        isEn
          ? "Look up corpus attestations and supplements in external scholarly portals:"
          : "Korpusbelege und Nachträge in externen Fachportalen nachschlagen:",
      ],
      externalLinks,
    };

    return [...cologneResults, externalPortalsResult];
  }
}
