# Alexis Architecture & Design Contract

## 1. Domain Models (`src/types/index.ts`)

### 1.1 Lexical Entry (`LexicalEntry`)
```typescript
export interface LexicalEntry {
  id: string;                      // Unique ID (e.g. "payer_sa_l02_deva")
  corpusId: string;                // Identifier of originating corpus
  lesson?: number | string;        // Lesson / Chapter identifier
  lemma: {
    native: string;                // Native script (e.g. "देव")
    transliteration: string;       // Academic transliteration (e.g. "deva")
    script: 'Deva' | 'Grek' | 'Latn' | string;
  };
  pos: 'noun' | 'verb' | 'adj' | 'ind' | 'pron' | 'part' | string;
  gender?: 'm' | 'f' | 'n';
  grammarMetadata?: {
    root?: string;                 // e.g. "√दिव्"
    gana?: number;                 // e.g. 1
    pada?: 'P' | 'A' | 'U';        // Parasmaipada, Atmanepada, Ubhayapada
    stem?: string;
  };
  definitions: {
    lang: string;                  // ISO 639-1 (e.g. "de", "en", "fr")
    meaning: string;
    notes?: string;
  }[];
  contextExamples?: {
    original: string;
    translation: string;
    sourceRef?: string;
  }[];
  dictionaryRefs?: {
    source: 'MW' | 'APTE' | 'PW' | 'LSJ' | 'LEWIS_SHORT' | string;
    key: string;                   // Dictionary lookup headword
    refId?: string;
  }[];
}
```

### 1.2 Learning Card & Progress State (`StudyCardState`)
```typescript
export interface StudyCardState {
  entryId: string;
  box: number;                     // Leitner box 1..5
  intervalDays: number;
  easeFactor: number;              // Standard 2.5
  consecutiveSuccesses: number;
  lastReviewed: string | null;     // ISO 8601
  nextDue: string;                 // ISO 8601
  userNote?: string;               // Personal device-local learning note
  history: {
    timestamp: string;
    rating: 1 | 2 | 3 | 4;         // 1: Again, 2: Hard, 3: Good, 4: Easy
    durationMs: number;
  }[];
}
```

---

## 2. Dictionary Provider Interface

```typescript
export interface DictionaryResult {
  source: string;
  headword: string;
  transliteration?: string;
  grammaticalInfo?: string;
  definitions: string[];
  etymology?: string;
  externalUrl?: string;
}

export interface DictionaryProvider {
  id: string;
  name: string;
  supportedLanguages: string[];
  lookup(query: string, lang?: string): Promise<DictionaryResult[]>;
}
```

### Registry & Language Providers (`src/config/languages.ts`, `src/providers/registry.ts`)
- **Language Registry (`src/config/languages.ts`)**: Defines `LanguageProfile` metadata (`code`, `label`, `script`, `scriptClass`, `genders`, `inputModes` with shortcuts, `normalizeForSearch`, `supportsInterlinearRuby`, `hasMorphologyPanel`, `speech`, `dictionary`, `auditLabel`) for `"sa"` (Sanskrit), `"hi"` (Hindi), and `"grc"` (Altgriechisch). `App.vue` and `VocabularyExplorer.vue` consume profiles instead of hardcoding `sa`/`hi` branches.
- **Provider Registry (`src/providers/registry.ts`)**: Maps language codes to `DictionaryProvider` implementations:
  - `"sa"` -> `MonierWilliamsProvider` (Cologne MW & PW REST endpoints + DCS/NWS links via `dictionaryLinks.ts`; external dictionary/audit anchors use `rel="noopener" referrerpolicy="origin"`, while `dictionaryLinksCore.adaptDictionaryUrlForRuntime` rewrites DCS `?contents=` deep links to `DCS_HOME_URL` with a localized hint label in Tauri desktop builds where no HTTP Referer is sent).
  - `"hi"` -> `HindiDictionaryProvider` (Wiktionary REST `hi` + DSAL McGregor/Platts + Glosbe).
  - `"grc"` -> `AncientGreekDictionaryProvider` (`src/providers/greekDictionary.ts`, querying English Wiktionary REST `Ancient Greek` sections with accent-folding search fallback and configurable external links via `dictionaryLinks.ts`, defaulting to Logeion [LSJ/Pape], LSJ.gr, Perseus Morpheus, `de.wiktionary.org`, and Gottwein).

---

## 3. Storage & Persistence
- **Browser / PWA (`IndexedDB`, `alexis_db` v3)**: Lazily code-splits and caches canonical bundles (`CANONICAL_CORPUS_LOADERS`) outside the main entry chunk. Stores `study_state` (Leitner progress + `userNote`), `corpus_bundles` (additive custom volumes/lessons/entries without shadowing built-in updates; `persistCorpusBundle` awaits transaction completion and propagates errors so `addEntry`, `importBundle`, `importTSV`, and `restoreStudyBackup` roll back in-memory mutations atomically on failure), and `entry_overrides` (device-local or `?review=1` delta overrides applied via O(n) Map lookup). In `VocabularyExplorer.vue`, search queries are debounced (150 ms) with cached `Intl.Collator` sorting and dynamic `isDue` evaluation.
- **Desktop App (Tauri `SQLite`)**: SQLite (`alexis.db`) is the single source of truth — canonical bundles are no longer duplicated in `memoryBundles`, and TSV import/export, delta diffing, and `getCorpusBundleAsync` query live SQLite (`export_corpus_bundles` / `get_study_queue`). On startup, `StorageService.listCorpora()` synchronizes built-in canonical bundles once per session via `sync_canonical_corpus_bundle`, which short-circuits via an FNV-1a content hash stored in `app_meta` (`canonical_sync_hash:<id>`) and uses `prepare_cached` in `upsert_bundle` (`INSERT ... ON CONFLICT(id) DO UPDATE SET ... WHERE entries.user_modified = 0`). Manual edits (`update_corpus_entries`) and conflict-updating imports (`import_corpus_bundle`) mark `entries.user_modified = 1`; legacy migrations create `<db>.pre-user-modified.bak`.
- **Multi-Corpus Creation & Deletion**: `StorageService.createCorpus` creates user-defined corpora per language (`usr_<lang>_<slug>`) persisted in `IndexedDB` (`corpus_bundles`) or SQLite (`import_corpus_bundle`) and included in `alexis-backup-v2` exports. `StorageService.deleteCorpus` deletes user-created corpora cleanly (`delete_corpus` transaction in `src-tauri/src/db.rs`), while canonical built-in corpora (`hi-core`, `payer-sanskrit`, `grc-core`) remain protected and carry per-corpus `license`, `source_attribution`, and `source_url` metadata.
- **Editorial Dev Git-Sync & Review Deltas**: In local Vite dev mode (`localhost`), corpus edits and TSV imports for `hi-core`, `payer-sanskrit`, and `grc-core` sync via `/__alexis_dev/corpus` directly into `data/corpora/*.json`. External reviewers on `?review=1` export changes as `alexis-review-delta-v1` JSON for selective editorial merge via `📥 Delta prüfen`.
- **Import/Export, Lookup & Copy-to-Corpus (`alexis-backup-v2`)**: 10-column UTF-8 TSV (`volume\tlesson\tnative\ttransliteration\tpos\tgender\tmeaning_de\tmeaning_en\ttags\tnotes`, generated via shared `TSV_EXPORT_HEADER` / `formatStandardTsvRow` helpers and parsed back via `meaning_<lang>` headers while staying backward-compatible with 8/9-column TSVs; leading `=`, `+`, `@` neutralized at the cell boundary in `formatTsvCell` and unescaped on import via `unescapeTsvCell`), plus minimal 3-column lookup TSVs (`volume\tlesson\tlemma` with optional `pos`, `tags`, `notes`) handled in `src/services/corpusLookup.ts` (`parseLookupTsv`, `matchLookupRowsAgainstCore`, `formatUnmatchedAsTsvTemplate`). Both Option A lookup imports and multi-select Explorer **Copy to Corpus** flows persist copies through `StorageService.copyEntriesToCorpus` sharing merge/snapshot helpers (`mergeIntoExistingEntry`, `persistBundleMutation`) with `importTSV` without mutating canonical core entries. `alexis-backup-v2` JSON backups bundle `study_state`, `entry_overrides`, `custom_corpora`, and optional `custom_dictionary_links`.
- **Build-Time Language Filtering (`VITE_ALEXIS_LANGS`)**: Optional comma-separated language filter (`parseEnabledLanguageCodes` / `getEnabledLanguageCodes` in `src/config/languages.ts`) restricts enabled `LanguageProfile` entries and bundled canonical corpora in `loadCanonicalBundles()` (default: `sa,hi,grc`).
- **Security & CSP**: Both `index.html` and `src-tauri/tauri.conf.json` enforce `script-src 'self'` (stale-asset recovery lives in `public/recovery.js`, cached in `public/sw.js` `alexis-cache-v6`), `object-src 'none'`, `base-uri 'self'`, and an explicit `connect-src` host allowlist.

---

## 4. Transliteration & Interlinear IAST
- **Core Engine (`src/services/iastCore.ts`)**: Zero-dependency TypeScript core supporting exact 1:1 Sanskrit (`"sa"`) and Stage-1 Client-Hybrid Hindi (`"hi"`) transliteration (Akṣara tokenizer, Ohala medial/final schwa deletion, final repha rule, morpheme boundaries, full Nukta support, curated `HINDI_LEXICON`, and unified strict IAST anusvāra `ṃ`). Mirrored counterpart of `birchville-blog/docs/.vitepress/theme/iastTransliterator.js`.
- **Service Integration (`src/services/transliteration.ts`)**: Single TypeScript SSOT across Web/PWA and Tauri Desktop (redundant Rust `vidyut-lipi` / `regex` dependencies removed). Extends `IAST_MAP.consonants` with unambiguous Nukta mappings (`ḵh`, `q`, `ġ`, `z`, `f`) while omitting `ṛ`/`ṛh` from consonant precedence so Sanskrit vocalic `ṛ` remains intact, and applies `normalizeHindiDevanagariFromRoman` for Hindi Roman-to-Devanāgarī input.
- **Domain Consumers**:
  - `src/services/corpusAudit.ts`: Uses `devanagariHindiToIastSync` for automated Hindi `suggestedTranslit` hints and Nukta/diacritic validation.
  - `src/providers/hindiDictionary.ts`: Normalizes Devanāgarī lookup queries via `devanagariHindiToIastSync`.
  - `src/services/hindiMorphology.ts`: Uses unified strict IAST `ṃ` across declension and conjugation tables (`transliteration.ts` and `monierWilliams.ts` continue accepting both `ṃ` and `ṁ` on input).
  - `src/components/InterlinearText.vue` & `src/components/VocabularyExplorer.vue`: Render XSS-free interlinear `<ruby>` annotations via `segmentDevanagariForRuby()` when the *Lesehilfe (`अ + IAST Interlinear`)* toggle is active.
- **Neutral Hindi Core Corpus (`data/corpora/hi_core.json`)**: Includes 1,276 entries (`hi-core`, `CC BY-SA 4.0`) generated reproducibly via `scripts/build_hindi_core.py` from curated thematic Band 1 (`hi_core_v1`, 276 bilingual DE/EN entries) and Leipzig Corpora Collection `hin_mixed_2019_100K` (`CC BY 4.0`) + Kaikki/Wiktionary (`CC BY-SA 4.0`, Bands 2–3 `hi_core_v2`/`hi_core_v3`, 1,000 frequency-ranked entries with 100% `en` glosses and `de.wiktionary` `de` coverage).
- **Verification**: `npm run test:iast` (`scripts/test-iast.mjs`) validates Sanskrit 1:1, Hindi schwa/Nukta/morphology cases, ruby segmentation, `ṃ` consistency, and `data/corpora/hi_core.json`; `npm run test:greek` (`scripts/test-greek.mjs`) validates Ancient Greek Beta Code ⇄ NFC polytonic Unicode, diacritic-insensitive search normalization, academic Latin transliteration, and `data/corpora/grc_core.json`.

---

## 5. Ancient Greek (`grc`) Support
- **Transliteration (`src/services/greekTransliteration.ts`)**: Zero-dependency Perseus/TLG Beta Code ⇄ NFC polytonic Greek converter (automatic final sigma `ς`, arbitrary modifier ordering including `*(/` and `*a)/`, smooth/rough breathing, acute/grave/circumflex, diaeresis, iota subscript), academic Latin transliteration (`greekToLatinTranslit`), and NFD diacritic stripping (`stripGreekDiacritics`) for accent-insensitive search.
- **Neutral Core Corpus (`data/corpora/grc_core.json`)**: Includes 2,500 frequency-ranked Attic/Classical Greek entries (`grc-core`, `CC BY-SA 4.0`) generated reproducibly via `scripts/build_greek_core.py` from DCC Greek Core (Band 1, ranks 1–500) and Nabu/GLAUx + Kaikki/Wiktionary (Bands 2–3, ranks 501–2500) with bilingual `de`/`en` definitions.
- **Typography & Audit**: `.script-grek` (`--font-grek`) renders polytonic diacritics cleanly; `auditGreekEntry` in `src/services/corpusAudit.ts` checks lemmas and POS tags against Wiktionary (`Ancient Greek`) with direct links resolved from the configurable link store.
- **Configurable Online Dictionary Links (`src/services/dictionaryLinksCore.ts` & `src/services/dictionaryLinks.ts`)**: Per-language URL templates (with `{native}`, `{stripped}`, `{beta}`, `{translit}`, `{hk}`, `{slp1}`, `{query}` placeholders and `http://`/`https://` protocol validation) replace hardcoded provider links (`grc` defaults to Logeion [LSJ/Pape], LSJ.gr, Perseus, `de.wiktionary.org`, and Gottwein without `zeno.org`). Edits in the Dictionary tab persist to `localStorage("alexis_custom_dict_links_v1")`, sync into `alexis-backup-v2` backups, and are tested via `npm run test:dict` (`scripts/test-dictionary-links.mjs`).

---

## 6. Sanskrit Audio & Speech Synthesis (`src/services/speech.ts`)
- **Curated Sanskrit Audio Pack (`public/audio/sa/*.m4a`, `src/data/sanskritAudioIds.json`)**: All 880 Payer Sanskrit entries are pre-rendered at 24 kHz mono AAC-LC (`32 kbps`) via `scripts/generate_sanskrit_audio.py` using `ai4bharat/indic-parler-tts` (speaker `Aryan`, Apache-2.0) with silence trimming (`silenceremove`) and outlier retry guards.
- **Runtime Playback & Fallback**: When `SpeechService.speak(text, "sa", { entryId })` matches an ID in `sanskritAudioIds.json`, Alexis plays `${BASE_URL}audio/sa/<entryId>.m4a` (`media-src` permitted in `src-tauri/tauri.conf.json`). In Tauri desktop builds the 880 `.m4a` clips are bundled offline; in Web/PWA deployments (`index.html`, `public/manifest.json`, dedicated icons in `public/icons/`), users can optionally pre-cache all 880 clips (~5.7 MB) via the Offline modal (`cacheAllSanskritAudio` -> `alexis-sanskrit-audio-v1`), and `public/sw.js` serves cached `.m4a` files offline with synthesized `206 Partial Content` HTTP range responses (`serveAudioFromCache`). Without cached audio in an offline browser session, or for custom Sanskrit imports and Hindi entries, `SpeechService` falls back automatically to the local W3C Web Speech API (`speechSynthesis`) with `rate = 0.88`.

---

## 7. UI Internationalization (`DE` / `EN`)
- **Zero-dependency i18n Core (`src/i18n/`)**: Reactive Vue `ref<UiLocale>` (`"de" | "en"`, defaulting to `"de"`) exposed via `useI18n()`, `t(key, params?, locale?)`, `getUiLocale()`, `setUiLocale()`, and `toggleUiLocale()`. Persists the user's choice in `localStorage("alexis_ui_locale")` and supports direct URL overrides (`?lang=en` or `?lang=de`) while keeping `<html lang>` and `document.title` synchronized.
- **Dictionaries (`src/i18n/de.ts` & `src/i18n/en.ts`)**: `deMessages` uses Swiss-German orthography (`ss`, zero `ß`) and serves as the structural source of truth (`enMessages: Record<keyof typeof deMessages, string>`).
- **Reactive Service Integration**: All UI components (`App.vue`, `VocabularyExplorer.vue`, `BackupMeccano.vue`) as well as language profiles (`src/config/languages.ts`), Hindi inflection tables (`src/services/hindiMorphology.ts`), dictionary providers (`monierWilliams.ts`, `hindiDictionary.ts`, `greekDictionary.ts`), and online audit diagnostics (`corpusAudit.ts`) read the active locale reactively without introducing i18n runtime dependencies into `src/services/iastCore.ts` or `src/services/greekTransliteration.ts`.
- **Corpus Metadata & Definition Fallback (`src/i18n/corpusMetadata.ts`)**: `getLocalizedDefinitions` selects definitions matching the active UI locale (`"de"` or `"en"`) and falls back transparently to all available definitions when none exist in that language, paired with `.def-lang-fallback` badges (`src/styles/birchville.css`) in `App.vue` and `VocabularyExplorer.vue`. `localizeCorpusLicense` and `localizeCorpusAttribution` translate corpus license/attribution strings for `.corpus-license-pill` and `.corpus-attribution-bar` in `App.vue`.
- **Verification**: `npm run test:i18n` (`scripts/test-i18n.mjs`) verifies identical key sets between `de.ts` and `en.ts`, matching `{param}` placeholder sets, non-empty translations, and zero Eszett (`ß`/`ẞ`) characters in `deMessages`.

