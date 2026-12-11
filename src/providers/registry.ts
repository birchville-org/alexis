import type { DictionaryProvider } from "../types";
import { greekDictProvider } from "./greekDictionary";
import { HindiDictionaryProvider } from "./hindiDictionary";
import { MonierWilliamsProvider } from "./monierWilliams";

const mwProvider = new MonierWilliamsProvider();
const hindiDictProvider = new HindiDictionaryProvider();

const DICTIONARY_PROVIDERS: Record<string, DictionaryProvider> = {
  sa: mwProvider,
  hi: hindiDictProvider,
  grc: greekDictProvider,
};

export function getDictionaryProvider(
  langCode?: string | null,
): DictionaryProvider {
  const key = (langCode || "").toLowerCase().trim();
  return DICTIONARY_PROVIDERS[key] ?? mwProvider;
}
