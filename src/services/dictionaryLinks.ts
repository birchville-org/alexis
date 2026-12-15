import { ref } from "vue";
import { type UiLocale, getUiLocale } from "../i18n";
import type { DictionaryLink } from "../types";
import {
  type CustomDictionaryLinksMap,
  DCS_HOME_URL,
  DICTIONARY_LINKS_STORAGE_KEY,
  type DictionaryLinkTemplate,
  type DictionaryQueryTokens,
  adaptDictionaryUrlForRuntime,
  getDcsFallbackHint,
  getDefaultDictionaryLinks,
  getExampleTokensForLang,
  getPlaceholdersForLang,
  isDcsDeepLinkUrl,
  isValidDictionaryUrlTemplate,
  renderDictionaryUrl,
  resolveDictionaryLinksFromTemplates,
  sanitizeDictionaryLinkTemplates,
} from "./dictionaryLinksCore";

export {
  DICTIONARY_LINKS_STORAGE_KEY,
  DCS_HOME_URL,
  adaptDictionaryUrlForRuntime,
  getDcsFallbackHint,
  getDefaultDictionaryLinks,
  getExampleTokensForLang,
  getPlaceholdersForLang,
  isDcsDeepLinkUrl,
  isValidDictionaryUrlTemplate,
  renderDictionaryUrl,
  resolveDictionaryLinksFromTemplates,
  sanitizeDictionaryLinkTemplates,
};
export type {
  CustomDictionaryLinksMap,
  DictionaryLinkTemplate,
  DictionaryQueryTokens,
};

function cloneTemplates(
  templates: DictionaryLinkTemplate[],
): DictionaryLinkTemplate[] {
  return templates.map((item) => ({ ...item }));
}

function loadCustomLinksMap(): CustomDictionaryLinksMap {
  if (typeof localStorage === "undefined") return {};
  try {
    const raw = localStorage.getItem(DICTIONARY_LINKS_STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as unknown;
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
      return {};
    }
    const cleanMap: CustomDictionaryLinksMap = {};
    for (const [langCode, list] of Object.entries(
      parsed as Record<string, unknown>,
    )) {
      const key = langCode.toLowerCase().trim();
      if (!key || !Array.isArray(list)) continue;
      cleanMap[key] = sanitizeDictionaryLinkTemplates(list);
    }
    return cleanMap;
  } catch {
    return {};
  }
}

const customLinksMap: CustomDictionaryLinksMap = loadCustomLinksMap();

export const dictionaryLinksVersion = ref(0);

function persistCustomLinksMap() {
  if (typeof localStorage === "undefined") return;
  try {
    const keys = Object.keys(customLinksMap);
    if (keys.length === 0) {
      localStorage.removeItem(DICTIONARY_LINKS_STORAGE_KEY);
    } else {
      localStorage.setItem(
        DICTIONARY_LINKS_STORAGE_KEY,
        JSON.stringify(customLinksMap),
      );
    }
  } catch {
    // ignore storage quota / privacy mode errors
  }
}

export function hasCustomDictionaryLinks(langCode: string): boolean {
  const key = langCode.toLowerCase().trim();
  return Object.prototype.hasOwnProperty.call(customLinksMap, key);
}

export function getDictionaryLinkTemplates(
  langCode: string,
  locale: UiLocale = getUiLocale(),
): DictionaryLinkTemplate[] {
  const key = langCode.toLowerCase().trim();
  if (hasCustomDictionaryLinks(key)) {
    return cloneTemplates(customLinksMap[key]);
  }
  return getDefaultDictionaryLinks(key, locale);
}

export function saveDictionaryLinkTemplates(
  langCode: string,
  templates: DictionaryLinkTemplate[],
): void {
  const key = langCode.toLowerCase().trim();
  if (!key) return;
  customLinksMap[key] = sanitizeDictionaryLinkTemplates(templates);
  persistCustomLinksMap();
  dictionaryLinksVersion.value++;
}

export function resetDictionaryLinkTemplates(langCode: string): void {
  const key = langCode.toLowerCase().trim();
  if (!hasCustomDictionaryLinks(key)) return;
  delete customLinksMap[key];
  persistCustomLinksMap();
  dictionaryLinksVersion.value++;
}

export function exportCustomDictionaryLinks(): CustomDictionaryLinksMap {
  const copy: CustomDictionaryLinksMap = {};
  for (const [langCode, list] of Object.entries(customLinksMap)) {
    copy[langCode] = cloneTemplates(list);
  }
  return copy;
}

export function importCustomDictionaryLinks(
  raw: CustomDictionaryLinksMap,
): number {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return 0;
  let importedCount = 0;
  for (const [langCode, list] of Object.entries(raw)) {
    const key = langCode.toLowerCase().trim();
    if (!key || !Array.isArray(list)) continue;
    customLinksMap[key] = sanitizeDictionaryLinkTemplates(list);
    importedCount++;
  }
  if (importedCount > 0) {
    persistCustomLinksMap();
    dictionaryLinksVersion.value++;
  }
  return importedCount;
}

export function isDesktopRuntime(): boolean {
  return typeof window !== "undefined" && "__TAURI_INTERNALS__" in window;
}

export function resolveDictionaryLinks(
  langCode: string,
  tokens: Partial<DictionaryQueryTokens>,
  locale: UiLocale = getUiLocale(),
): DictionaryLink[] {
  const templates = getDictionaryLinkTemplates(langCode, locale);
  return resolveDictionaryLinksFromTemplates(templates, tokens, {
    isDesktopRuntime: isDesktopRuntime(),
    locale,
  });
}
