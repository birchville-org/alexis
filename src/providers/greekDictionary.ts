import { getUiLocale } from "../i18n";
import { resolveDictionaryLinks } from "../services/dictionaryLinks";
import {
  betaCodeToGreek,
  containsGreek,
  greekToBetaCode,
  greekToLatinTranslit,
  stripGreekDiacritics,
} from "../services/greekTransliteration";
import type {
  DictionaryLink,
  DictionaryProvider,
  DictionaryResult,
} from "../types";
import { fetchWithTimeout, stripHtml } from "./hindiDictionary";

export interface WiktionaryGreekSection {
  partOfSpeech?: string;
  language?: string;
  definitions?: Array<{ definition?: string; examples?: string[] }>;
}

export interface WiktionaryGreekLookup {
  matchedHeadword: string;
  entries: WiktionaryGreekSection[];
}

export function extractAncientGreekSections(
  data: Record<string, WiktionaryGreekSection[]>,
): WiktionaryGreekSection[] {
  const out: WiktionaryGreekSection[] = [];
  if (Array.isArray(data.grc)) {
    out.push(...data.grc);
  }
  for (const [key, list] of Object.entries(data)) {
    if (key === "grc" || !Array.isArray(list)) continue;
    for (const item of list) {
      if ((item?.language ?? "").toLowerCase() === "ancient greek") {
        out.push(item);
      }
    }
  }
  return out;
}

export function buildAncientGreekLinks(
  greekHeadword: string,
): DictionaryLink[] {
  const nfc = greekHeadword.normalize("NFC").trim();
  const betaKey = greekToBetaCode(nfc);
  const stripped = stripGreekDiacritics(nfc);
  const translit = greekToLatinTranslit(nfc);
  return resolveDictionaryLinks("grc", {
    query: nfc,
    native: nfc,
    translit,
    stripped,
    beta: betaKey,
  });
}

async function searchWiktionaryGreekCandidate(
  query: string,
  signal?: AbortSignal,
): Promise<string | null> {
  const targetStripped = stripGreekDiacritics(query);
  if (!targetStripped) return null;

  const searchUrl = `https://en.wiktionary.org/w/api.php?action=query&list=search&srsearch=${encodeURIComponent(query)}&srlimit=8&format=json&origin=*`;
  const res = await fetchWithTimeout(searchUrl, 6000, signal);
  if (!res.ok) return null;
  const payload = (await res.json()) as {
    query?: { search?: Array<{ title?: string }> };
  };
  const titles = (payload.query?.search ?? [])
    .map((item) => item.title?.trim() ?? "")
    .filter((t) => Boolean(t) && containsGreek(t));

  const exactStrippedMatches = titles.filter(
    (t) => stripGreekDiacritics(t) === targetStripped,
  );
  if (exactStrippedMatches.length === 0) return null;

  // Prefer lowercase dictionary headword over capitalized proper noun when both exist
  const lowercaseCandidate = exactStrippedMatches.find(
    (t) => t.charAt(0) === t.charAt(0).toLowerCase(),
  );
  return lowercaseCandidate ?? exactStrippedMatches[0];
}

export async function lookupAncientGreekWiktionary(
  greekHeadword: string,
  allowSearchFallback = true,
  signal?: AbortSignal,
): Promise<WiktionaryGreekLookup | null> {
  const normalized = greekHeadword.normalize("NFC").trim();
  if (!normalized) return null;

  const fetchDef = async (title: string): Promise<WiktionaryGreekSection[]> => {
    const url = `https://en.wiktionary.org/api/rest_v1/page/definition/${encodeURIComponent(title)}`;
    const res = await fetchWithTimeout(url, 6000, signal);
    if (!res.ok) return [];
    const data = (await res.json()) as Record<string, WiktionaryGreekSection[]>;
    return extractAncientGreekSections(data);
  };

  const direct = await fetchDef(normalized);
  if (direct.length > 0) {
    return { matchedHeadword: normalized, entries: direct };
  }

  if (allowSearchFallback && !/\s/.test(normalized)) {
    const candidate = await searchWiktionaryGreekCandidate(normalized, signal);
    if (candidate && candidate !== normalized) {
      const candidateEntries = await fetchDef(candidate);
      if (candidateEntries.length > 0) {
        return { matchedHeadword: candidate, entries: candidateEntries };
      }
    }
  }

  return null;
}

export class AncientGreekDictionaryProvider implements DictionaryProvider {
  id = "ancient-greek-wiktionary-logeion";
  name = "Altgriechisch (Wiktionary, Logeion, LSJ & Pape)";
  supportedLanguages = ["grc"];

  async lookup(query: string): Promise<DictionaryResult[]> {
    const rawQuery = query.trim();
    if (!rawQuery) return [];

    const greekQuery = containsGreek(rawQuery)
      ? rawQuery.normalize("NFC")
      : betaCodeToGreek(rawQuery);
    const latinTranslit = greekToLatinTranslit(greekQuery);
    const externalLinks = buildAncientGreekLinks(greekQuery);

    try {
      const hit = await lookupAncientGreekWiktionary(greekQuery, true);
      if (hit && hit.entries.length > 0) {
        const definitions: string[] = [];
        for (const entry of hit.entries) {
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

        const matchedLinks =
          hit.matchedHeadword !== greekQuery
            ? buildAncientGreekLinks(hit.matchedHeadword)
            : externalLinks;

        if (definitions.length > 0) {
          return [
            {
              source: "Wiktionary (Ancient Greek) + Logeion / Pape",
              headword: hit.matchedHeadword,
              transliteration:
                latinTranslit && latinTranslit !== hit.matchedHeadword
                  ? latinTranslit
                  : undefined,
              definitions,
              externalLinks: matchedLinks,
            },
          ];
        }
      }

      return [
        {
          source: "Logeion / LSJ / Pape",
          headword: greekQuery,
          transliteration: latinTranslit || undefined,
          definitions: [
            getUiLocale() === "en"
              ? `No direct Ancient Greek entry found on Wiktionary for “${greekQuery}”. Use the direct links to Logeion (LSJ), Perseus, and Pape.`
              : `Kein direkter Altgriechisch-Eintrag in Wiktionary für „${greekQuery}“ gefunden. Nutze die Direktlinks zu Logeion (LSJ), Perseus und Pape.`,
          ],
          externalLinks,
        },
      ];
    } catch {
      return [
        {
          source: "Logeion / LSJ / Pape",
          headword: greekQuery,
          transliteration: latinTranslit || undefined,
          definitions: [
            getUiLocale() === "en"
              ? "Direct online lexicon lookup available via Logeion (University of Chicago), LSJ.gr, Perseus, and Pape."
              : "Online-Wörterbuchsuche direkt über Logeion (University of Chicago), LSJ.gr, Perseus und Pape verfügbar.",
          ],
          externalLinks,
        },
      ];
    }
  }
}

export const greekDictProvider = new AncientGreekDictionaryProvider();
