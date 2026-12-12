import { ref } from "vue";
import { deMessages } from "./de";
import { enMessages } from "./en";

export type UiLocale = "de" | "en";
export type MessageKey = keyof typeof deMessages;

const UI_LOCALE_STORAGE_KEY = "alexis_ui_locale";

function parseLocale(raw?: string | null): UiLocale | null {
  const clean = (raw ?? "").toLowerCase().trim();
  if (clean === "en" || clean.startsWith("en-")) return "en";
  if (clean === "de" || clean.startsWith("de-")) return "de";
  return null;
}

function detectInitialLocale(): UiLocale {
  if (typeof window !== "undefined") {
    const paramLang = parseLocale(
      new URLSearchParams(window.location.search).get("lang"),
    );
    if (paramLang) {
      try {
        localStorage.setItem(UI_LOCALE_STORAGE_KEY, paramLang);
      } catch {
        // ignore storage quota / privacy mode errors
      }
      return paramLang;
    }
  }
  if (typeof localStorage !== "undefined") {
    try {
      const saved = parseLocale(localStorage.getItem(UI_LOCALE_STORAGE_KEY));
      if (saved) return saved;
    } catch {
      // ignore storage access errors
    }
  }
  return "de";
}

function syncDocumentLocale(locale: UiLocale) {
  if (typeof document === "undefined") return;
  document.documentElement.lang = locale;
  document.title =
    locale === "en" ? "Alexis — Vocabulary Trainer" : "Alexis — Vokabeltrainer";
}

export const uiLocale = ref<UiLocale>(detectInitialLocale());
syncDocumentLocale(uiLocale.value);

export function getUiLocale(): UiLocale {
  return uiLocale.value;
}

export function setUiLocale(locale: UiLocale) {
  uiLocale.value = locale;
  syncDocumentLocale(locale);
  if (typeof localStorage !== "undefined") {
    try {
      localStorage.setItem(UI_LOCALE_STORAGE_KEY, locale);
    } catch {
      // ignore storage quota / privacy mode errors
    }
  }
}

export function toggleUiLocale() {
  setUiLocale(uiLocale.value === "de" ? "en" : "de");
}

export function t(
  key: MessageKey,
  params?: Record<string, string | number>,
  locale: UiLocale = uiLocale.value,
): string {
  const dict = locale === "en" ? enMessages : deMessages;
  let template: string = dict[key] ?? deMessages[key] ?? String(key);
  if (params) {
    for (const [k, v] of Object.entries(params)) {
      template = template.replaceAll(`{${k}}`, String(v));
    }
  }
  return template;
}

export function useI18n() {
  return {
    locale: uiLocale,
    t,
    setLocale: setUiLocale,
    toggleLocale: toggleUiLocale,
  };
}

export {
  getLocalizedDefinitions,
  localizeCorpusAttribution,
  localizeCorpusDescription,
  localizeCorpusLicense,
  localizeCorpusTitle,
  localizeLessonTitle,
  localizeVolumeLevel,
  localizeVolumeTitle,
} from "./corpusMetadata";
