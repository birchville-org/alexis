import {
  containsDevanagari,
  devanagariHindiToIastSync,
  hkToDevanagari,
  hkToIast,
  iastToDevanagari,
  isHarvardKyotoInput,
} from "../services/transliteration";
import type {
  DictionaryLink,
  DictionaryProvider,
  DictionaryResult,
} from "../types";

interface WiktionaryDefinitionItem {
  definition?: string;
  examples?: string[];
}

interface WiktionaryEntry {
  partOfSpeech?: string;
  language?: string;
  definitions?: WiktionaryDefinitionItem[];
}

function stripHtml(html: string): string {
  return html
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/\s+/g, " ")
    .trim();
}

async function resolveDevanagariQuery(raw: string): Promise<string> {
  const clean = raw.trim();
  if (!clean || containsDevanagari(clean)) {
    return clean;
  }
  const deva = isHarvardKyotoInput(clean, false)
    ? await hkToDevanagari(clean)
    : await iastToDevanagari(clean.toLowerCase());
  // Hindi schwa-deletion: strip trailing virama at word boundaries
  return deva.replace(/\u094d(?=\s|$)/gu, "");
}

async function resolveIastQuery(raw: string): Promise<string> {
  const clean = raw.trim();
  if (!clean) return clean;
  if (containsDevanagari(clean)) {
    return devanagariHindiToIastSync(clean);
  }
  return isHarvardKyotoInput(clean, false)
    ? hkToIast(clean)
    : clean.toLowerCase();
}

export function buildGlosbeHindiDeUrl(devaTerm: string): string {
  return `https://de.glosbe.com/hi/de/${encodeURIComponent(devaTerm.trim())}`;
}

function buildExternalLinks(
  devaQuery: string,
  iastQuery: string,
  rawQuery: string,
): DictionaryLink[] {
  const dsalDeva = devaQuery || rawQuery;
  const plattsTerm = iastQuery || rawQuery;
  return [
    {
      label: "↗ McGregor (Oxford Hindi-English, DSAL)",
      url: `https://dsal.uchicago.edu/cgi-bin/app/mcgregor_query.py?qs=${encodeURIComponent(dsalDeva)}&matchtype=default`,
    },
    {
      label: "↗ Glosbe (Hindi–Deutsch)",
      url: buildGlosbeHindiDeUrl(dsalDeva),
    },
    {
      label: "↗ Platts (Classical Hindi & Urdu, DSAL)",
      url: `https://dsal.uchicago.edu/cgi-bin/app/platts_query.py?qs=${encodeURIComponent(plattsTerm)}&matchtype=default`,
    },
    {
      label: "↗ Wiktionary (Hindi)",
      url: `https://en.wiktionary.org/wiki/${encodeURIComponent(dsalDeva)}#Hindi`,
    },
  ];
}

export interface McGregorEntry {
  headwordDeva: string;
  headwordTranslit: string;
  etymology: string;
  pos: string;
  gender: "m" | "f" | "m/f" | null;
  englishSummary: string;
}

export interface McGregorLookupResult {
  queryDeva: string;
  queryIast: string;
  sourceUrl: string;
  entries: McGregorEntry[];
  germanSuggestion?: string;
  error?: string;
}

function parseMcGregorGrammar(rawMeta: string): {
  etymology: string;
  pos: string;
  gender: "m" | "f" | "m/f" | null;
} {
  let meta = rawMeta;
  let etymology = "";
  const etymMatch = /\[([^\]]+)\]/u.exec(meta);
  if (etymMatch) {
    etymology = etymMatch[1].replace(/\s+/g, " ").trim();
    meta = meta.replace(etymMatch[0], " ");
  }

  let gender: "m" | "f" | "m/f" | null = null;
  if (/\bm\.\s*f\.|\bm\/f\b/iu.test(meta)) {
    gender = "m/f";
  } else if (/\bf\.(?!\w)/iu.test(meta)) {
    gender = "f";
  } else if (/\bm\.(?!\w)/iu.test(meta)) {
    gender = "m";
  }

  let pos = "";
  if (/\bv\.\s*[ti]\.|\bv\.(?!\w)/iu.test(meta)) {
    pos = "verb";
  } else if (/\badj\./iu.test(meta)) {
    pos = "adj";
  } else if (/\badv\./iu.test(meta)) {
    pos = "adv";
  } else if (/\bpron\./iu.test(meta)) {
    pos = "pron";
  } else if (/\bpostp\./iu.test(meta)) {
    pos = "postp";
  } else if (/\bconj\./iu.test(meta)) {
    pos = "conj";
  } else if (/\binterj\./iu.test(meta)) {
    pos = "interj";
  } else if (/\bnum\./iu.test(meta)) {
    pos = "num";
  } else if (gender) {
    pos = "noun";
  }

  return { etymology, pos, gender };
}

function parseMcGregorHtml(html: string): McGregorEntry[] {
  if (typeof DOMParser === "undefined") return [];
  const doc = new DOMParser().parseFromString(html, "text/html");
  const blocks = Array.from(doc.querySelectorAll("div.px-4"));
  const entries: McGregorEntry[] = [];

  for (const block of blocks) {
    const hw = block.querySelector("hw");
    if (!hw) continue;

    const headwordDeva = (
      hw.querySelector("deva")?.textContent ||
      hw.textContent ||
      ""
    )
      .replace(/\s+/g, " ")
      .trim();
    const headwordTranslit = (hw.querySelector("tran")?.textContent || "")
      .replace(/\s+/g, " ")
      .trim();
    if (!headwordDeva) continue;

    let metaText = "";
    let defText = "";
    let seenHw = false;
    let inDefs = false;

    for (const node of Array.from(block.childNodes)) {
      if (node === hw) {
        seenHw = true;
        continue;
      }
      if (!seenHw) continue;

      if (node.nodeType === 1) {
        const el = node as Element;
        const tag = el.tagName.toLowerCase();
        if (tag === "shw") break;
        if (tag === "def") {
          inDefs = true;
        }
        const txt = (el.textContent || "").replace(/\s+/g, " ");
        if (inDefs) {
          const cutIdx = txt.search(/\s+—\s+/u);
          if (cutIdx >= 0) {
            defText += ` ${txt.slice(0, cutIdx)}`;
            break;
          }
          defText += ` ${txt}`;
        } else {
          metaText += ` ${txt}`;
        }
      } else if (node.nodeType === 3) {
        const txt = node.textContent || "";
        if (inDefs) {
          const cutIdx = txt.search(/\s+—\s+/u);
          if (cutIdx >= 0) {
            defText += ` ${txt.slice(0, cutIdx)}`;
            break;
          }
          defText += ` ${txt}`;
        } else {
          metaText += ` ${txt}`;
        }
      }
    }

    const { etymology, pos, gender } = parseMcGregorGrammar(metaText);
    const cleanedDef = defText.replace(/\s+/g, " ").trim();
    const englishSummary =
      cleanedDef.length > 360
        ? `${cleanedDef.slice(0, 357).trimEnd()}…`
        : cleanedDef;

    entries.push({
      headwordDeva,
      headwordTranslit,
      etymology,
      pos,
      gender,
      englishSummary,
    });

    if (entries.length >= 5) break;
  }

  return entries;
}

async function fetchHindiGermanSuggestion(
  devaQuery: string,
): Promise<string | undefined> {
  const clean = devaQuery.trim();
  if (!clean) return undefined;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 4000);
  try {
    const url = `https://translate.googleapis.com/translate_a/single?client=gtx&sl=hi&tl=de&dt=t&dt=bd&q=${encodeURIComponent(clean)}`;
    const res = await fetch(url, { signal: controller.signal });
    if (!res.ok) return undefined;
    const data = (await res.json()) as unknown;
    if (!Array.isArray(data)) return undefined;

    const terms: string[] = [];
    const seen = new Set<string>();
    const addTerm = (raw: unknown) => {
      if (typeof raw !== "string") return;
      const t = raw.trim().replace(/ß/g, "ss").replace(/ẞ/g, "SS");
      if (!t || t === clean) return;
      const key = t.toLowerCase();
      if (seen.has(key)) return;
      seen.add(key);
      terms.push(t);
    };

    if (Array.isArray(data[0])) {
      const primary = data[0]
        .map((seg) =>
          Array.isArray(seg) && typeof seg[0] === "string" ? seg[0] : "",
        )
        .join("")
        .trim();
      addTerm(primary);
    }

    if (Array.isArray(data[1])) {
      for (const group of data[1]) {
        if (!Array.isArray(group) || !Array.isArray(group[1])) continue;
        for (const cand of group[1]) {
          addTerm(cand);
          if (terms.length >= 4) break;
        }
        if (terms.length >= 4) break;
      }
    }

    return terms.length > 0 ? terms.slice(0, 4).join("; ") : undefined;
  } catch {
    return undefined;
  } finally {
    clearTimeout(timer);
  }
}

export async function lookupMcGregor(
  rawQuery: string,
): Promise<McGregorLookupResult> {
  const clean = rawQuery.trim();
  const queryDeva = await resolveDevanagariQuery(clean);
  const queryIast = await resolveIastQuery(clean);
  const searchTerm = queryDeva || clean;
  const exactUrl = `https://dsal.uchicago.edu/cgi-bin/app/mcgregor_query.py?qs=${encodeURIComponent(searchTerm)}&searchhws=yes&matchtype=exact`;
  const defaultUrl = `https://dsal.uchicago.edu/cgi-bin/app/mcgregor_query.py?qs=${encodeURIComponent(searchTerm)}&matchtype=default`;

  if (!searchTerm) {
    return {
      queryDeva: "",
      queryIast: "",
      sourceUrl: exactUrl,
      entries: [],
    };
  }

  const dePromise = fetchHindiGermanSuggestion(searchTerm);

  try {
    const exactRes = await fetch(exactUrl);
    if (!exactRes.ok) {
      throw new Error(`HTTP ${exactRes.status}`);
    }
    const exactHtml = await exactRes.text();
    let entries = parseMcGregorHtml(exactHtml);
    if (entries.length > 0) {
      const germanSuggestion = await dePromise;
      return {
        queryDeva: searchTerm,
        queryIast,
        sourceUrl: exactUrl,
        entries,
        ...(germanSuggestion ? { germanSuggestion } : {}),
      };
    }

    const fallbackRes = await fetch(defaultUrl);
    if (!fallbackRes.ok) {
      throw new Error(`HTTP ${fallbackRes.status}`);
    }
    const fallbackHtml = await fallbackRes.text();
    entries = parseMcGregorHtml(fallbackHtml);
    const germanSuggestion = await dePromise;
    return {
      queryDeva: searchTerm,
      queryIast,
      sourceUrl: defaultUrl,
      entries,
      ...(germanSuggestion ? { germanSuggestion } : {}),
    };
  } catch (err: unknown) {
    const germanSuggestion = await dePromise;
    return {
      queryDeva: searchTerm,
      queryIast,
      sourceUrl: exactUrl,
      entries: [],
      ...(germanSuggestion ? { germanSuggestion } : {}),
      error:
        err instanceof Error
          ? `McGregor-Abruf fehlgeschlagen (${err.message}).`
          : "McGregor-Abruf fehlgeschlagen.",
    };
  }
}

export class HindiDictionaryProvider implements DictionaryProvider {
  id = "hindi-wiktionary-dsal";
  name = "Hindi-Wörterbuch (Wiktionary & DSAL McGregor / Platts)";
  supportedLanguages = ["hi"];

  async lookup(query: string): Promise<DictionaryResult[]> {
    const rawQuery = query.trim();
    if (!rawQuery) return [];

    const devaQuery = await resolveDevanagariQuery(rawQuery);
    const iastQuery = await resolveIastQuery(rawQuery);
    const externalLinks = buildExternalLinks(devaQuery, iastQuery, rawQuery);
    const translitLabel =
      devaQuery && devaQuery !== rawQuery ? rawQuery : undefined;

    try {
      const apiUrl = `https://en.wiktionary.org/api/rest_v1/page/definition/${encodeURIComponent(devaQuery)}`;
      const response = await fetch(apiUrl);
      if (!response.ok) {
        throw new Error(`Wiktionary API status ${response.status}`);
      }

      const data = (await response.json()) as Record<string, WiktionaryEntry[]>;
      const hiEntries = data.hi ?? [];
      const definitions: string[] = [];

      for (const entry of hiEntries) {
        const pos = entry.partOfSpeech ? `[${entry.partOfSpeech}] ` : "";
        for (const item of entry.definitions ?? []) {
          const text = stripHtml(item.definition ?? "");
          if (text) {
            definitions.push(`${pos}${text}`);
          }
          if (definitions.length >= 8) break;
        }
        if (definitions.length >= 8) break;
      }

      if (definitions.length > 0) {
        return [
          {
            source: "Wiktionary (hi) + DSAL",
            headword: devaQuery,
            transliteration: translitLabel,
            definitions,
            externalLinks,
          },
        ];
      }

      return [
        {
          source: "DSAL (McGregor / Platts)",
          headword: devaQuery,
          transliteration: translitLabel,
          definitions: [
            `Kein direkter Hindi-Eintrag in Wiktionary für „${devaQuery}“ gefunden. Nutze die Direktlinks zu McGregor und Platts (DSAL).`,
          ],
          externalLinks,
        },
      ];
    } catch {
      return [
        {
          source: "DSAL (McGregor / Platts)",
          headword: devaQuery,
          transliteration: translitLabel,
          definitions: [
            "Online-Suche direkt über die akademischen Wörterbücher der University of Chicago (DSAL) verfügbar.",
          ],
          externalLinks,
        },
      ];
    }
  }
}
