export type DictUiLocale = "de" | "en";

export interface DictionaryLinkTemplate {
  id: string;
  label: string;
  urlTemplate: string;
  enabled: boolean;
  isDefault?: boolean;
}

export type CustomDictionaryLinksMap = Record<string, DictionaryLinkTemplate[]>;

export interface DictionaryQueryTokens {
  query: string;
  native: string;
  translit: string;
  stripped: string;
  beta: string;
  hk: string;
  slp1: string;
}

export interface RenderedDictionaryLink {
  label: string;
  url: string;
}

export const DICTIONARY_LINKS_STORAGE_KEY = "alexis_custom_dict_links_v1";

export const PLACEHOLDERS_BY_LANG: Record<string, string[]> = {
  grc: ["{native}", "{stripped}", "{beta}", "{translit}", "{query}"],
  hi: ["{native}", "{translit}", "{hk}", "{query}"],
  sa: ["{native}", "{translit}", "{hk}", "{slp1}", "{query}"],
};

export const FALLBACK_PLACEHOLDERS = ["{query}", "{native}", "{translit}"];

const TOKEN_NAMES = [
  "query",
  "native",
  "translit",
  "stripped",
  "beta",
  "hk",
  "slp1",
] as const;

export function getPlaceholdersForLang(langCode: string): string[] {
  const key = langCode.toLowerCase().trim();
  return [...(PLACEHOLDERS_BY_LANG[key] ?? FALLBACK_PLACEHOLDERS)];
}

export function getDefaultDictionaryLinks(
  langCode: string,
  locale: DictUiLocale = "de",
): DictionaryLinkTemplate[] {
  const key = langCode.toLowerCase().trim();
  const isEn = locale === "en";

  if (key === "grc") {
    return [
      {
        id: "grc-logeion",
        label: "Logeion (LSJ / Bailly / Pape / Autenrieth)",
        urlTemplate: "https://logeion.uchicago.edu/{native}",
        enabled: true,
        isDefault: true,
      },
      {
        id: "grc-lsj",
        label: "LSJ.gr (Liddell-Scott-Jones)",
        urlTemplate: "https://lsj.gr/wiki/{native}",
        enabled: true,
        isDefault: true,
      },
      {
        id: "grc-perseus",
        label: "Perseus (Morpheus / LSJ)",
        urlTemplate:
          "https://www.perseus.tufts.edu/hopper/morph?l={beta}&la=greek",
        enabled: true,
        isDefault: true,
      },
      {
        id: "grc-wiktionary-de",
        label: isEn ? "Wiktionary (German)" : "Wiktionary (Deutsch)",
        urlTemplate: "https://de.wiktionary.org/wiki/{native}",
        enabled: true,
        isDefault: true,
      },
      {
        id: "grc-gottwein",
        label: isEn
          ? "Gottwein (Greek–German)"
          : "Gottwein (Altgriechisch–Deutsch)",
        urlTemplate: "https://www.gottwein.de/Grie/gr_wb.php",
        enabled: true,
        isDefault: true,
      },
    ];
  }

  if (key === "hi") {
    return [
      {
        id: "hi-mcgregor",
        label: "McGregor (Oxford Hindi-English, DSAL)",
        urlTemplate:
          "https://dsal.uchicago.edu/cgi-bin/app/mcgregor_query.py?qs={native}&matchtype=default",
        enabled: true,
        isDefault: true,
      },
      {
        id: "hi-glosbe",
        label: isEn ? "Glosbe (Hindi–German)" : "Glosbe (Hindi–Deutsch)",
        urlTemplate: "https://de.glosbe.com/hi/de/{native}",
        enabled: true,
        isDefault: true,
      },
      {
        id: "hi-platts",
        label: "Platts (Classical Hindi & Urdu, DSAL)",
        urlTemplate:
          "https://dsal.uchicago.edu/cgi-bin/app/platts_query.py?qs={translit}&matchtype=default",
        enabled: true,
        isDefault: true,
      },
      {
        id: "hi-wiktionary",
        label: "Wiktionary (Hindi)",
        urlTemplate: "https://en.wiktionary.org/wiki/{native}#Hindi",
        enabled: true,
        isDefault: true,
      },
    ];
  }

  if (key === "sa") {
    return [
      {
        id: "sa-dcs",
        label: "DCS (Digital Corpus of Sanskrit)",
        urlTemplate:
          "https://www.sanskrit-linguistics.org/dcs/index.php?contents=abfrage&word={translit}&query_type=1&sort_by=alpha",
        enabled: true,
        isDefault: true,
      },
      {
        id: "sa-nws",
        label: isEn
          ? "NWS Halle (Supplement Dictionary)"
          : "NWS Halle (Nachtragswörterbuch)",
        urlTemplate: "https://nws.uzi.uni-halle.de/search?q={hk}&lang=de",
        enabled: true,
        isDefault: true,
      },
    ];
  }

  return [];
}

export function isValidDictionaryUrlTemplate(urlTemplate: string): boolean {
  const trimmed = urlTemplate.trim();
  if (!trimmed || /\s/.test(trimmed)) return false;

  const probe = trimmed.replace(/\{[a-zA-Z0-9_]+\}/g, "placeholder");
  try {
    const parsed = new URL(probe);
    const protocolOk =
      parsed.protocol === "http:" || parsed.protocol === "https:";
    return protocolOk && parsed.hostname.length > 0;
  } catch {
    return false;
  }
}

export function sanitizeDictionaryLinkTemplates(
  input: unknown,
): DictionaryLinkTemplate[] {
  if (!Array.isArray(input)) return [];
  const out: DictionaryLinkTemplate[] = [];
  const usedIds = new Set<string>();

  for (let idx = 0; idx < input.length; idx++) {
    const item = input[idx];
    if (!item || typeof item !== "object") continue;
    const raw = item as Record<string, unknown>;

    const label = typeof raw.label === "string" ? raw.label.trim() : "";
    const urlTemplate =
      typeof raw.urlTemplate === "string" ? raw.urlTemplate.trim() : "";
    if (!label || !isValidDictionaryUrlTemplate(urlTemplate)) continue;

    let id =
      typeof raw.id === "string" && raw.id.trim()
        ? raw.id.trim()
        : `custom-${idx + 1}`;
    while (usedIds.has(id)) {
      id = `${id}-${idx + 1}`;
    }
    usedIds.add(id);

    const enabled = typeof raw.enabled === "boolean" ? raw.enabled : true;
    const entry: DictionaryLinkTemplate = {
      id,
      label,
      urlTemplate,
      enabled,
      ...(typeof raw.isDefault === "boolean"
        ? { isDefault: raw.isDefault }
        : {}),
    };
    out.push(entry);
  }

  return out;
}

export function renderDictionaryUrl(
  urlTemplate: string,
  tokens: Partial<DictionaryQueryTokens>,
): string | null {
  if (!isValidDictionaryUrlTemplate(urlTemplate)) return null;

  const cleanQuery = (
    tokens.query ??
    tokens.native ??
    tokens.translit ??
    ""
  ).trim();
  const cleanNative = (tokens.native ?? cleanQuery).trim() || cleanQuery;
  const cleanTranslit = (tokens.translit ?? cleanQuery).trim() || cleanQuery;
  const cleanStripped =
    (tokens.stripped ?? cleanNative).trim() || cleanNative || cleanQuery;
  const cleanBeta =
    (tokens.beta ?? cleanTranslit).trim() || cleanTranslit || cleanQuery;
  const cleanHk =
    (tokens.hk ?? cleanTranslit).trim() || cleanTranslit || cleanQuery;
  const cleanSlp1 =
    (tokens.slp1 ?? cleanTranslit).trim() || cleanTranslit || cleanQuery;

  const valueMap: Record<(typeof TOKEN_NAMES)[number], string> = {
    query: cleanQuery,
    native: cleanNative,
    translit: cleanTranslit,
    stripped: cleanStripped,
    beta: cleanBeta,
    hk: cleanHk,
    slp1: cleanSlp1,
  };

  let rendered = urlTemplate.trim();
  for (const name of TOKEN_NAMES) {
    const token = `{${name}}`;
    if (rendered.includes(token)) {
      rendered = rendered.replaceAll(token, encodeURIComponent(valueMap[name]));
    }
  }
  return rendered;
}

export function resolveDictionaryLinksFromTemplates(
  templates: DictionaryLinkTemplate[],
  tokens: Partial<DictionaryQueryTokens>,
): RenderedDictionaryLink[] {
  const resolved: RenderedDictionaryLink[] = [];
  for (const tpl of templates) {
    if (!tpl.enabled) continue;
    const label = tpl.label.trim();
    if (!label) continue;
    const url = renderDictionaryUrl(tpl.urlTemplate, tokens);
    if (!url) continue;
    resolved.push({
      label: label.startsWith("↗") ? label : `↗ ${label}`,
      url,
    });
  }
  return resolved;
}

export function getExampleTokensForLang(
  langCode: string,
): DictionaryQueryTokens {
  const key = langCode.toLowerCase().trim();
  if (key === "grc") {
    return {
      query: "λόγος",
      native: "λόγος",
      translit: "lógos",
      stripped: "λογος",
      beta: "lo/gos",
      hk: "logos",
      slp1: "logos",
    };
  }
  if (key === "hi") {
    return {
      query: "किताब",
      native: "किताब",
      translit: "kitāb",
      stripped: "किताब",
      beta: "kitāb",
      hk: "kitAb",
      slp1: "kitAb",
    };
  }
  return {
    query: "धर्म",
    native: "धर्म",
    translit: "dharma",
    stripped: "धर्म",
    beta: "dharma",
    hk: "Darma",
    slp1: "Darma",
  };
}
