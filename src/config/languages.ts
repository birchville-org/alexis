import { type UiLocale, getUiLocale } from "../i18n";
import {
  betaCodeToGreek,
  containsGreek,
  greekToBetaCode,
  stripGreekDiacritics,
} from "../services/greekTransliteration";
import {
  containsDevanagari,
  normalizeHindiDevanagariFromRoman,
  toggleTransliteration,
} from "../services/transliteration";

export interface LanguageInputMode {
  id: string;
  label: string;
  tagClass: string;
  nativeTag: string;
  shortcutHint: string;
  shortcutCode: "KeyD" | "KeyH" | "KeyB";
  title: string;
  isNative: (text: string) => boolean;
  toggle: (chunk: string) => Promise<string>;
}

export interface LanguageProfile {
  code: string;
  label: string;
  script: "Deva" | "Grek" | "Latn" | string;
  scriptClass: string;
  nativeTag: string;
  genders: Array<"m" | "f" | "n">;
  inputModes: LanguageInputMode[];
  normalizeForSearch: (text: string) => string;
  supportsInterlinearRuby: boolean;
  hasMorphologyPanel: boolean;
  speech: {
    enabled: boolean;
    fallbackLang?: string;
    note?: string;
  };
  dictionary: {
    title: string;
    tabLabel: string;
    subtitle: string;
    placeholder: string;
  };
  auditSupported: boolean;
  auditLabel: string;
}

interface LocalizedPair {
  de: string;
  en: string;
}

interface LocalizedProfileSpec {
  code: string;
  label: LocalizedPair;
  script: "Deva" | "Grek" | "Latn" | string;
  scriptClass: string;
  nativeTag: string;
  genders: Array<"m" | "f" | "n">;
  buildInputModes: (locale: UiLocale) => LanguageInputMode[];
  normalizeForSearch: (text: string) => string;
  supportsInterlinearRuby: boolean;
  hasMorphologyPanel: boolean;
  speech: {
    enabled: boolean;
    fallbackLang?: string;
    note?: LocalizedPair;
  };
  dictionary: {
    title: LocalizedPair;
    tabLabel: LocalizedPair;
    subtitle: LocalizedPair;
    placeholder: LocalizedPair;
  };
  auditSupported: boolean;
  auditLabel: LocalizedPair;
}

const pick = (pair: LocalizedPair, locale: UiLocale): string => pair[locale];

const HINDI_FINAL_SCHWA_RE =
  /(\S*[aeiouāīūṛṝḷḹAIUR](?:[kgcjṭḍtdpbTD]h|[bcdfghjklmnpqrstvwxyzṅñṭḍṇśṣġGJNTDNSz]))a(?=\s|$)/gu;

function buildDevaModes(
  lang: "sa" | "hi",
  locale: UiLocale,
): LanguageInputMode[] {
  const isHindi = lang === "hi";
  return [
    {
      id: "iast",
      label: "IAST",
      tagClass: "translit-tag-iast",
      nativeTag: "देव",
      shortcutHint: "(⌥⌘D)",
      shortcutCode: "KeyD",
      title:
        locale === "en"
          ? "Convert IAST ⇄ Devanāgarī (⌥⌘D / Ctrl+Alt+D)"
          : "IAST ⇄ Devanāgarī umwandeln (⌥⌘D / Ctrl+Alt+D)",
      isNative: containsDevanagari,
      toggle: async (chunk: string) => {
        if (containsDevanagari(chunk)) {
          const converted = await toggleTransliteration(chunk, "iast");
          return isHindi
            ? converted.replace(HINDI_FINAL_SCHWA_RE, "$1")
            : converted;
        }
        const deva = await toggleTransliteration(chunk.toLowerCase(), "iast");
        return isHindi ? normalizeHindiDevanagariFromRoman(deva) : deva;
      },
    },
    {
      id: "hk",
      label: "HK",
      tagClass: "translit-tag-hk",
      nativeTag: "देव",
      shortcutHint: "(⌥⌘H)",
      shortcutCode: "KeyH",
      title:
        locale === "en"
          ? "Convert Harvard-Kyoto ⇄ Devanāgarī (⌥⌘H / Ctrl+Alt+H)"
          : "Harvard-Kyoto ⇄ Devanāgarī umwandeln (⌥⌘H / Ctrl+Alt+H)",
      isNative: containsDevanagari,
      toggle: async (chunk: string) => {
        if (containsDevanagari(chunk)) {
          const converted = await toggleTransliteration(chunk, "hk");
          return isHindi
            ? converted.replace(HINDI_FINAL_SCHWA_RE, "$1")
            : converted;
        }
        const deva = await toggleTransliteration(chunk, "hk");
        return isHindi ? normalizeHindiDevanagariFromRoman(deva) : deva;
      },
    },
  ];
}

const LANGUAGE_SPECS: Record<string, LocalizedProfileSpec> = {
  sa: {
    code: "sa",
    label: { de: "Sanskrit", en: "Sanskrit" },
    script: "Deva",
    scriptClass: "script-deva",
    nativeTag: "देव",
    genders: ["m", "f", "n"],
    buildInputModes: (locale) => buildDevaModes("sa", locale),
    normalizeForSearch: (text: string) => text.toLowerCase().trim(),
    supportsInterlinearRuby: true,
    hasMorphologyPanel: false,
    speech: {
      enabled: true,
      fallbackLang: "hi-IN",
    },
    dictionary: {
      title: {
        de: "Wörterbuch-Hub (Sanskrit: MW, PW, DCS & NWS)",
        en: "Dictionary Hub (Sanskrit: MW, PW, DCS & NWS)",
      },
      tabLabel: {
        de: "Sanskrit (MW / PW / DCS / NWS)",
        en: "Sanskrit (MW / PW / DCS / NWS)",
      },
      subtitle: {
        de: "Sanskrit-Lexikonsuche via Cologne Sanskrit Lexicon (MW & Petersburger Wörterbuch) mit Direktlinks zu DCS & NWS Halle.",
        en: "Sanskrit dictionary search via Cologne Sanskrit Lexicon (Monier-Williams & St. Petersburg Dictionary) with direct links to DCS & NWS Halle.",
      },
      placeholder: {
        de: "Suchbegriff in Devanāgarī, IAST oder HK (z.B. धर्म, dharma, nArAyaNa)...",
        en: "Search term in Devanāgarī, IAST, or HK (e.g. धर्म, dharma, nArAyaNa)...",
      },
    },
    auditSupported: true,
    auditLabel: { de: "Cologne MW", en: "Cologne MW" },
  },
  hi: {
    code: "hi",
    label: { de: "Hindi", en: "Hindi" },
    script: "Deva",
    scriptClass: "script-deva",
    nativeTag: "देव",
    genders: ["m", "f"],
    buildInputModes: (locale) => buildDevaModes("hi", locale),
    normalizeForSearch: (text: string) => text.toLowerCase().trim(),
    supportsInterlinearRuby: true,
    hasMorphologyPanel: true,
    speech: {
      enabled: true,
      fallbackLang: "hi-IN",
    },
    dictionary: {
      title: {
        de: "Wörterbuch-Hub (Hindi: Wiktionary & DSAL)",
        en: "Dictionary Hub (Hindi: Wiktionary & DSAL)",
      },
      tabLabel: {
        de: "Hindi (Wiktionary / McGregor / Platts)",
        en: "Hindi (Wiktionary / McGregor / Platts)",
      },
      subtitle: {
        de: "Hindi-Lexikonsuche via Wiktionary REST API mit Direktlinks zu McGregor & Platts (DSAL Chicago).",
        en: "Hindi dictionary search via Wiktionary REST API with direct links to McGregor & Platts (DSAL Chicago).",
      },
      placeholder: {
        de: "Suchbegriff in Devanāgarī, IAST oder HK (z.B. किताब, kitāb, namaste)...",
        en: "Search term in Devanāgarī, IAST, or HK (e.g. किताब, kitāb, namaste)...",
      },
    },
    auditSupported: true,
    auditLabel: { de: "Wiktionary hi", en: "Wiktionary hi" },
  },
  grc: {
    code: "grc",
    label: { de: "Altgriechisch", en: "Ancient Greek" },
    script: "Grek",
    scriptClass: "script-grek",
    nativeTag: "ΑΩ",
    genders: ["m", "f", "n"],
    buildInputModes: (locale) => [
      {
        id: "betacode",
        label: "Beta",
        tagClass: "translit-tag-beta",
        nativeTag: "ΑΩ",
        shortcutHint: "(⌥⌘B)",
        shortcutCode: "KeyB",
        title:
          locale === "en"
            ? "Convert Beta Code ⇄ Polytonic Greek (⌥⌘B / Ctrl+Alt+B)"
            : "Beta-Code ⇄ Polytonisches Griechisch umwandeln (⌥⌘B / Ctrl+Alt+B)",
        isNative: containsGreek,
        toggle: async (chunk: string) =>
          containsGreek(chunk)
            ? greekToBetaCode(chunk)
            : betaCodeToGreek(chunk),
      },
    ],
    normalizeForSearch: (text: string) => stripGreekDiacritics(text.trim()),
    supportsInterlinearRuby: false,
    hasMorphologyPanel: false,
    speech: {
      enabled: true,
      fallbackLang: "el-GR",
      note: {
        de: "Nutzt die installierte griechische Systemstimme (el-GR).",
        en: "Uses the installed Greek system voice (el-GR).",
      },
    },
    dictionary: {
      title: {
        de: "Wörterbuch-Hub (Altgriechisch: Wiktionary, Logeion, LSJ & Perseus)",
        en: "Dictionary Hub (Ancient Greek: Wiktionary, Logeion, LSJ & Perseus)",
      },
      tabLabel: {
        de: "Altgriechisch (Wiktionary / Logeion / LSJ)",
        en: "Ancient Greek (Wiktionary / Logeion / LSJ)",
      },
      subtitle: {
        de: "Altgriechisch-Lexikonsuche via Wiktionary REST API mit Direktlinks zu Logeion (LSJ/Pape), LSJ.gr, Perseus & Wiktionary (DE).",
        en: "Ancient Greek lexicon lookup via Wiktionary REST API with direct links to Logeion (LSJ/Pape), LSJ.gr, Perseus & Wiktionary (DE).",
      },
      placeholder: {
        de: "Suchbegriff in Griechisch oder Beta-Code (z.B. λόγος, lo/gos, a)nh/r)...",
        en: "Search term in Greek or Beta Code (e.g. λόγος, lo/gos, a)nh/r)...",
      },
    },
    auditSupported: true,
    auditLabel: { de: "Wiktionary grc", en: "Wiktionary grc" },
  },
};

function resolveProfile(
  spec: LocalizedProfileSpec,
  locale: UiLocale,
): LanguageProfile {
  return {
    code: spec.code,
    label: pick(spec.label, locale),
    script: spec.script,
    scriptClass: spec.scriptClass,
    nativeTag: spec.nativeTag,
    genders: spec.genders,
    inputModes: spec.buildInputModes(locale),
    normalizeForSearch: spec.normalizeForSearch,
    supportsInterlinearRuby: spec.supportsInterlinearRuby,
    hasMorphologyPanel: spec.hasMorphologyPanel,
    speech: {
      enabled: spec.speech.enabled,
      ...(spec.speech.fallbackLang
        ? { fallbackLang: spec.speech.fallbackLang }
        : {}),
      ...(spec.speech.note ? { note: pick(spec.speech.note, locale) } : {}),
    },
    dictionary: {
      title: pick(spec.dictionary.title, locale),
      tabLabel: pick(spec.dictionary.tabLabel, locale),
      subtitle: pick(spec.dictionary.subtitle, locale),
      placeholder: pick(spec.dictionary.placeholder, locale),
    },
    auditSupported: spec.auditSupported,
    auditLabel: pick(spec.auditLabel, locale),
  };
}

export function parseEnabledLanguageCodes(raw?: string | null): string[] {
  const allCodes = Object.keys(LANGUAGE_SPECS);
  const cleaned = (raw || "").trim();
  if (!cleaned) return allCodes;
  const requested = cleaned
    .split(",")
    .map((part) => part.trim().toLowerCase())
    .filter(
      (code, idx, arr) => code in LANGUAGE_SPECS && arr.indexOf(code) === idx,
    );
  return requested.length > 0 ? requested : allCodes;
}

export function getEnabledLanguageCodes(): string[] {
  const env = (import.meta as { env?: Record<string, string | undefined> }).env;
  return parseEnabledLanguageCodes(env?.VITE_ALEXIS_LANGS);
}

export function getLanguageProfile(
  langCode?: string | null,
  locale: UiLocale = getUiLocale(),
): LanguageProfile {
  const key = (langCode || "").toLowerCase().trim();
  const spec =
    key && key in LANGUAGE_SPECS ? LANGUAGE_SPECS[key] : LANGUAGE_SPECS.sa;
  return resolveProfile(spec, locale);
}

export function listLanguageProfiles(
  locale: UiLocale = getUiLocale(),
): LanguageProfile[] {
  return getEnabledLanguageCodes()
    .map((code) => LANGUAGE_SPECS[code])
    .filter(Boolean)
    .map((spec) => resolveProfile(spec, locale));
}

export function getLanguageLabel(
  langCode?: string | null,
  locale: UiLocale = getUiLocale(),
): string {
  const key = (langCode || "").toLowerCase().trim();
  if (key && key in LANGUAGE_SPECS) {
    return pick(LANGUAGE_SPECS[key].label, locale);
  }
  if (langCode) return langCode.toUpperCase();
  return locale === "en" ? "Unknown" : "Unbekannt";
}
