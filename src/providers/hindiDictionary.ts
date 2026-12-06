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
  posList: string[];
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
  posList: string[];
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

  const posRules: Array<[RegExp, string]> = [
    [/\bv\.\s*[ti]\.|\bv\.(?!\w)/iu, "verb"],
    [/\badj\./iu, "adj"],
    [/\badv\./iu, "adv"],
    [/\bpron\./iu, "pron"],
    [/\bpostp\./iu, "postp"],
    [/\bconj\./iu, "conj"],
    [/\binterj\./iu, "interj"],
    [/\bnum\./iu, "num"],
  ];
  const posList: string[] = [];
  for (const [re, tag] of posRules) {
    if (re.test(meta) && !posList.includes(tag)) {
      posList.push(tag);
    }
  }
  if (gender && !posList.includes("noun")) {
    posList.push("noun");
  }

  return { etymology, pos: posList[0] ?? "", posList, gender };
}

function summarizeEnglish(rawDef: string): string {
  const cleaned = rawDef.replace(/\s+/g, " ").trim();
  return cleaned.length > 360 ? `${cleaned.slice(0, 357).trimEnd()}…` : cleaned;
}

function parseDefaultMcGregorBlock(
  block: Element,
  targetDeva?: string,
): McGregorEntry | null {
  const targetNfc = targetDeva?.trim().normalize("NFC");
  const childNodes = Array.from(block.childNodes);
  for (let i = 0; i < childNodes.length; i++) {
    const node = childNodes[i];
    if (
      node.nodeType !== 1 ||
      (node as Element).tagName.toLowerCase() !== "b"
    ) {
      continue;
    }
    const bDeva = ((node as Element).textContent || "")
      .replace(/[,.;।]+$/u, "")
      .replace(/\s+/g, " ")
      .trim();
    if (!bDeva) continue;

    const preText = childNodes
      .slice(0, i)
      .map((n) => n.textContent || "")
      .join("");
    const isLead = preText.trim() === "";
    const isSubHead = /(?:^|[.—–;]\s*)$/u.test(preText);
    if (
      !isLead &&
      !(isSubHead && (!targetNfc || bDeva.normalize("NFC") === targetNfc))
    ) {
      continue;
    }

    const afterRaw = childNodes
      .slice(i + 1)
      .map((n) => n.textContent || "")
      .join("")
      .replace(/\s+/g, " ")
      .trim();
    const dashCut = afterRaw.search(/\s+—\s+/u);
    const snippet = dashCut >= 0 ? afterRaw.slice(0, dashCut) : afterRaw;
    const gramMatch =
      /(?:^|[\s,])(?:\[[^\]]+\],?\s*)?(?:(?:m\.\s*f\.|m\/f|m\.|f\.|adj\.|adv\.|v\.\s*[ti]\.|v\.|interj\.|pron\.|postp\.|conj\.|num\.)(?:[,\s]|&\s*|\band\s+)*)+/iu.exec(
        snippet,
      );
    const metaEnd = gramMatch ? gramMatch.index + gramMatch[0].length : 0;
    const metaText = snippet.slice(0, metaEnd);
    const defText = snippet.slice(metaEnd);
    const headwordTranslit =
      isLead && metaEnd > 0
        ? snippet
            .slice(0, gramMatch?.index ?? 0)
            .replace(/\[[^\]]+\]/g, "")
            .replace(/[,.;\s]+$/g, "")
            .trim()
        : "";
    const { etymology, pos, posList, gender } = parseMcGregorGrammar(metaText);
    return {
      headwordDeva: bDeva,
      headwordTranslit,
      etymology,
      pos,
      posList,
      gender,
      englishSummary: summarizeEnglish(defText),
    };
  }
  return null;
}

function parseMcGregorHtml(html: string, targetDeva?: string): McGregorEntry[] {
  if (typeof DOMParser === "undefined") return [];
  const doc = new DOMParser().parseFromString(html, "text/html");
  const blocks = Array.from(doc.querySelectorAll("div.px-4"));
  const entries: McGregorEntry[] = [];

  for (const block of blocks) {
    const hw = block.querySelector("hw");
    if (!hw) {
      const defaultEntry = parseDefaultMcGregorBlock(block, targetDeva);
      if (defaultEntry) {
        entries.push(defaultEntry);
        if (entries.length >= 5) break;
      }
      continue;
    }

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

    const { etymology, pos, posList, gender } = parseMcGregorGrammar(metaText);

    entries.push({
      headwordDeva,
      headwordTranslit,
      etymology,
      pos,
      posList,
      gender,
      englishSummary: summarizeEnglish(defText),
    });

    if (entries.length >= 5) break;
  }

  return entries;
}

export async function fetchWithTimeout(
  url: string,
  timeoutMs: number,
  externalSignal?: AbortSignal,
): Promise<Response> {
  if (externalSignal?.aborted) {
    throw new DOMException("The operation was aborted.", "AbortError");
  }
  const controller = new AbortController();
  const onExternalAbort = () => controller.abort();
  externalSignal?.addEventListener("abort", onExternalAbort, { once: true });
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, { signal: controller.signal });
  } catch (err: unknown) {
    if (externalSignal?.aborted) {
      throw new DOMException("The operation was aborted.", "AbortError");
    }
    throw err;
  } finally {
    clearTimeout(timer);
    externalSignal?.removeEventListener("abort", onExternalAbort);
  }
}

async function fetchHindiGermanSuggestion(
  devaQuery: string,
): Promise<string | undefined> {
  const clean = devaQuery.trim();
  if (!clean) return undefined;
  try {
    const url = `https://translate.googleapis.com/translate_a/single?client=gtx&sl=hi&tl=de&dt=t&dt=bd&q=${encodeURIComponent(clean)}`;
    const res = await fetchWithTimeout(url, 4000);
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
  }
}

async function fetchMcGregorWithFallback(
  searchTerm: string,
  signal?: AbortSignal,
): Promise<{ entries: McGregorEntry[]; sourceUrl: string }> {
  const encoded = encodeURIComponent(searchTerm);
  const exactUrl = `https://dsal.uchicago.edu/cgi-bin/app/mcgregor_query.py?qs=${encoded}&searchhws=yes&matchtype=exact`;
  const defaultUrl = `https://dsal.uchicago.edu/cgi-bin/app/mcgregor_query.py?qs=${encoded}&matchtype=default`;

  if (typeof DOMParser === "undefined") {
    throw new Error("DOMParser nicht verfügbar");
  }

  const exactRes = await fetchWithTimeout(exactUrl, 6000, signal);
  if (!exactRes.ok) {
    throw new Error(`HTTP ${exactRes.status}`);
  }
  const exactHtml = await exactRes.text();
  const exactEntries = parseMcGregorHtml(exactHtml, searchTerm);
  if (exactEntries.length > 0) {
    return { entries: exactEntries, sourceUrl: exactUrl };
  }

  const fallbackRes = await fetchWithTimeout(defaultUrl, 6000, signal);
  if (!fallbackRes.ok) {
    throw new Error(`HTTP ${fallbackRes.status}`);
  }
  const fallbackHtml = await fallbackRes.text();
  return {
    entries: parseMcGregorHtml(fallbackHtml, searchTerm),
    sourceUrl: defaultUrl,
  };
}

export async function lookupMcGregorExact(
  devaQuery: string,
  signal?: AbortSignal,
): Promise<McGregorEntry[] | null> {
  const clean = devaQuery.trim();
  if (!clean) return [];
  if (typeof DOMParser === "undefined") return null;
  try {
    const { entries } = await fetchMcGregorWithFallback(clean, signal);
    return entries;
  } catch (err: unknown) {
    if (err instanceof DOMException && err.name === "AbortError") {
      if (signal?.aborted) throw err;
    }
    return null;
  }
}

export async function lookupMcGregor(
  rawQuery: string,
): Promise<McGregorLookupResult> {
  const clean = rawQuery.trim();
  const queryDeva = await resolveDevanagariQuery(clean);
  const queryIast = await resolveIastQuery(clean);
  const searchTerm = queryDeva || clean;
  const fallbackSourceUrl = `https://dsal.uchicago.edu/cgi-bin/app/mcgregor_query.py?qs=${encodeURIComponent(searchTerm)}&searchhws=yes&matchtype=exact`;

  if (!searchTerm) {
    return {
      queryDeva: "",
      queryIast: "",
      sourceUrl: fallbackSourceUrl,
      entries: [],
    };
  }

  const dePromise = fetchHindiGermanSuggestion(searchTerm);

  try {
    const { entries, sourceUrl } = await fetchMcGregorWithFallback(searchTerm);
    const germanSuggestion = await dePromise;
    return {
      queryDeva: searchTerm,
      queryIast,
      sourceUrl,
      entries,
      ...(germanSuggestion ? { germanSuggestion } : {}),
    };
  } catch (err: unknown) {
    const germanSuggestion = await dePromise;
    return {
      queryDeva: searchTerm,
      queryIast,
      sourceUrl: fallbackSourceUrl,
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
