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
  title?: string;
}

export const DCS_HOME_URL = "https://www.sanskrit-linguistics.org/dcs/";

export function isDcsDeepLinkUrl(url: string): boolean {
  try {
    const parsed = new URL(url.trim());
    const host = parsed.hostname.toLowerCase();
    return (
      (host === "www.sanskrit-linguistics.org" ||
        host === "sanskrit-linguistics.org") &&
      (parsed.pathname === "/dcs" || parsed.pathname.startsWith("/dcs/")) &&
      parsed.searchParams.has("contents")
    );
  } catch {
    return false;
  }
}

export function getDcsFallbackHint(locale: DictUiLocale = "de"): {
  labelSuffix: string;
  title: string;
} {
  return locale === "en"
    ? {
        labelSuffix: "(Home – manual search)",
        title:
          "DCS blocks direct links without an HTTP Referer from desktop apps; opens the DCS home page for manual search.",
      }
    : {
        labelSuffix: "(Startseite – manuelle Suche)",
        title:
          "DCS blockiert Direktlinks ohne HTTP-Referer aus Desktop-Apps; öffnet die DCS-Startseite zur manuellen Suche.",
      };
}

export function adaptDictionaryUrlForRuntime(
  url: string,
  isDesktopRuntime: boolean,
): { url: string; usedDcsFallback: boolean } {
  if (isDesktopRuntime && isDcsDeepLinkUrl(url)) {
    return { url: DCS_HOME_URL, usedDcsFallback: true };
  }
  return { url, usedDcsFallback: false };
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
  options?: { isDesktopRuntime?: boolean; locale?: DictUiLocale },
): RenderedDictionaryLink[] {
  const isDesktop = Boolean(options?.isDesktopRuntime);
  const locale = options?.locale ?? "de";
  const resolved: RenderedDictionaryLink[] = [];
  for (const tpl of templates) {
    if (!tpl.enabled) continue;
    const rawLabel = tpl.label.trim();
    if (!rawLabel) continue;
    const renderedUrl = renderDictionaryUrl(tpl.urlTemplate, tokens);
    if (!renderedUrl) continue;
    const adapted = adaptDictionaryUrlForRuntime(renderedUrl, isDesktop);
    const baseLabel = rawLabel.startsWith("↗") ? rawLabel : `↗ ${rawLabel}`;
    if (adapted.usedDcsFallback) {
      const hint = getDcsFallbackHint(locale);
      resolved.push({
        label: `${baseLabel} ${hint.labelSuffix}`,
        url: adapted.url,
        title: hint.title,
      });
    } else {
      resolved.push({
        label: baseLabel,
        url: adapted.url,
      });
    }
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
