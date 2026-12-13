import type {
  CorpusBundle,
  CorpusMeta,
  DeckStats,
  EntryDefinition,
  LessonData,
  ReviewSubmission,
  StudyCardItem,
  StudyQueueQuery,
  VolumeData,
} from "../types";

import {
  getEnabledLanguageCodes,
  getLanguageProfile,
} from "../config/languages";
import { getUiLocale } from "../i18n";
import {
  LOOKUP_TSV_TEMPLATE_HEADER,
  formatTsvCell,
  sanitizeTsvField,
  unescapeTsvCell,
} from "./corpusLookup";
import {
  type CustomDictionaryLinksMap,
  exportCustomDictionaryLinks,
  importCustomDictionaryLinks,
  sanitizeDictionaryLinkTemplates,
} from "./dictionaryLinks";

const msg = (de: string, en: string): string =>
  getUiLocale() === "en" ? en : de;

// Detect if running inside Tauri native webview
export function isTauriEnvironment(): boolean {
  return typeof window !== "undefined" && "__TAURI_INTERNALS__" in window;
}

export interface EntryPatch {
  id: string;
  lemma_native: string;
  lemma_translit: string;
  pos?: string | null;
  gender?: string | null;
  definitions?: EntryDefinition[];
  tags?: string[];
  reviewer_comment?: string;
}

export interface CreateCorpusInput {
  title: string;
  lang_code: string;
  description?: string;
  initial_volume_title?: string;
}

export interface NewEntryInput {
  volume_id: string;
  lesson_number: number;
  lemma_native: string;
  lemma_translit: string;
  pos?: string | null;
  gender?: string | null;
  meaning_de: string;
  notes?: string;
  tags?: string[];
}

export interface CopyEntrySource {
  lemma_native: string;
  lemma_translit: string;
  pos?: string | null;
  gender?: string | null;
  definitions: EntryDefinition[];
  tags?: string[];
}

export interface CopyEntryRequest {
  sourceEntry: CopyEntrySource;
  volumeId: string;
  lessonNumber: number;
  extraTags?: string[];
  extraNotes?: string;
}

export interface EntrySnapshot {
  lemma_native: string;
  lemma_translit: string;
  pos: string | null;
  gender: string | null;
  definitions: EntryDefinition[];
  tags: string[];
}

export interface ReviewDeltaItem {
  id: string;
  volume_id: string;
  lesson_id?: string | null;
  before: EntrySnapshot;
  after: EntrySnapshot;
  reviewer_comment?: string;
}

export interface ReviewDeltaDocument {
  schema: "alexis-review-delta-v1";
  corpus_id: string;
  corpus_title: string;
  exported_at: string;
  changes: ReviewDeltaItem[];
}

export interface StudyStateBackupEntry {
  box: number;
  interval: number;
  successes: number;
  nextDue: string;
  reviewCount?: number;
  userNote?: string;
}

export interface CustomCorpusAddition {
  corpus_id: string;
  corpus_meta?: CorpusMeta;
  volumes: VolumeData[];
  lessons: LessonData[];
  entries: CorpusBundle["entries"];
}

export interface FullStudyBackupDocument {
  schema: "alexis-backup-v2";
  created_at: string;
  study_state: Record<string, StudyStateBackupEntry>;
  entry_overrides?: EntryPatch[];
  custom_corpora?: CustomCorpusAddition[];
  custom_dictionary_links?: CustomDictionaryLinksMap;
}

export interface BackupInspection {
  schemaVersion: "v1" | "v2";
  createdAt: string | null;
  totalStudyCount: number;
  applicableStudyCount: number;
  skippedStudyCount: number;
  overridesCount: number;
  customCorporaCount: number;
  customEntriesCount: number;
  studyState: Record<string, StudyStateBackupEntry>;
  entryOverrides: EntryPatch[];
  customCorpora: CustomCorpusAddition[];
  customDictionaryLinks: CustomDictionaryLinksMap;
}

export interface LastBackupMeta {
  timestamp: string;
  filename: string;
  studyEntriesCount: number;
  overridesCount: number;
  customEntriesCount: number;
}

const LAST_BACKUP_STORAGE_KEY = "alexis_last_backup_meta";

export function toEntrySnapshot(e: {
  lemma_native: string;
  lemma_translit: string;
  pos?: string | null;
  gender?: string | null;
  definitions: EntryDefinition[];
  tags?: string[];
}): EntrySnapshot {
  return {
    lemma_native: e.lemma_native,
    lemma_translit: e.lemma_translit,
    pos: e.pos || null,
    gender: e.gender && e.gender !== "-" ? e.gender : null,
    definitions: e.definitions.map((d) => ({
      lang: d.lang || "de",
      meaning: d.meaning,
      ...(d.notes ? { notes: d.notes } : {}),
    })),
    tags: [...(e.tags || [])],
  };
}

export function snapshotsEqual(a: EntrySnapshot, b: EntrySnapshot): boolean {
  return JSON.stringify(a) === JSON.stringify(b);
}

const CANONICAL_CORPUS_LOADERS: Record<string, () => Promise<CorpusBundle>> = {
  "hi-core": async () =>
    (await import("../../data/corpora/hi_core.json"))
      .default as unknown as CorpusBundle,
  "payer-sanskrit": async () =>
    (await import("../../data/corpora/payer_sanskrit.json"))
      .default as unknown as CorpusBundle,
  "grc-core": async () =>
    (await import("../../data/corpora/grc_core.json"))
      .default as unknown as CorpusBundle,
};

export const CANONICAL_CORPUS_LANG: Record<string, string> = {
  "hi-core": "hi",
  "payer-sanskrit": "sa",
  "grc-core": "grc",
};

export function getCanonicalCorpusIdForLang(
  langCode: string,
): string | undefined {
  const key = langCode.toLowerCase().trim();
  const match = Object.entries(CANONICAL_CORPUS_LANG).find(
    ([, lang]) => lang === key,
  );
  return match?.[0];
}

const CANONICAL_CORPUS_IDS = new Set(Object.keys(CANONICAL_CORPUS_LOADERS));
const canonicalBundleCache = new Map<string, Promise<CorpusBundle>>();

export function loadCanonicalBundle(
  corpusId: string,
): Promise<CorpusBundle | undefined> {
  const loader = CANONICAL_CORPUS_LOADERS[corpusId];
  if (!loader) return Promise.resolve(undefined);
  let pending = canonicalBundleCache.get(corpusId);
  if (!pending) {
    pending = loader().catch((err) => {
      canonicalBundleCache.delete(corpusId);
      throw err;
    });
    canonicalBundleCache.set(corpusId, pending);
  }
  return pending;
}

export async function loadCanonicalBundles(): Promise<CorpusBundle[]> {
  const enabled = new Set(getEnabledLanguageCodes());
  const ids = Object.keys(CANONICAL_CORPUS_LOADERS).filter((id) => {
    const lang = CANONICAL_CORPUS_LANG[id];
    return !lang || enabled.has(lang);
  });
  const loaded = await Promise.all(ids.map((id) => loadCanonicalBundle(id)));
  return loaded.filter((b): b is CorpusBundle => Boolean(b));
}

export function isCanonicalCorpus(corpusId: string): boolean {
  return CANONICAL_CORPUS_IDS.has(corpusId);
}

function cloneBundle(bundle: CorpusBundle): CorpusBundle {
  return JSON.parse(JSON.stringify(bundle)) as CorpusBundle;
}

function applyPatchToEntry(
  entry: CorpusBundle["entries"][number],
  patch: EntryPatch,
) {
  entry.lemma_native = patch.lemma_native;
  entry.lemma_translit = patch.lemma_translit;
  entry.pos = patch.pos || undefined;
  entry.gender =
    patch.gender && patch.gender !== "-" ? patch.gender : undefined;
  if (patch.definitions !== undefined) {
    entry.definitions = patch.definitions.map((d) => ({ ...d }));
  }
  if (patch.tags !== undefined) {
    entry.tags = [...patch.tags];
  }
}

function isPlainObject(val: unknown): val is Record<string, any> {
  return typeof val === "object" && val !== null && !Array.isArray(val);
}

function normalizeToIsoTimestamp(raw: unknown): string {
  if (typeof raw === "string") {
    const trimmed = raw.trim();
    if (trimmed) {
      const sqliteMatch = /^\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}$/.test(trimmed);
      const parsed = new Date(
        sqliteMatch ? `${trimmed.replace(" ", "T")}Z` : trimmed,
      );
      if (!Number.isNaN(parsed.getTime())) {
        return parsed.toISOString();
      }
    }
  }
  return new Date().toISOString();
}

function extractCorpusDiffs(
  bundles: CorpusBundle[],
  overrideSource: Map<string, EntryPatch> | undefined,
  canonicalBundles: CorpusBundle[],
): {
  entry_overrides: EntryPatch[];
  custom_corpora: CustomCorpusAddition[];
} {
  const entry_overrides: EntryPatch[] = [];
  const custom_corpora: CustomCorpusAddition[] = [];

  if (overrideSource) {
    for (const ov of overrideSource.values()) {
      entry_overrides.push(JSON.parse(JSON.stringify(ov)) as EntryPatch);
    }
  } else {
    const canonicalEntryMap = new Map<
      string,
      ReturnType<typeof toEntrySnapshot>
    >();
    for (const cb of canonicalBundles) {
      for (const ce of cb.entries) {
        canonicalEntryMap.set(ce.id, toEntrySnapshot(ce));
      }
    }
    for (const bundle of bundles) {
      for (const entry of bundle.entries) {
        const canonSnap = canonicalEntryMap.get(entry.id);
        if (canonSnap && !snapshotsEqual(canonSnap, toEntrySnapshot(entry))) {
          entry_overrides.push({
            id: entry.id,
            lemma_native: entry.lemma_native,
            lemma_translit: entry.lemma_translit,
            pos: entry.pos || null,
            gender: entry.gender || null,
            definitions: entry.definitions.map((d) => ({ ...d })),
            tags: [...(entry.tags || [])],
          });
        }
      }
    }
  }

  const canonicalById = new Map(
    canonicalBundles.map((c) => [c.corpus.id, c] as const),
  );
  for (const bundle of bundles) {
    const canon = canonicalById.get(bundle.corpus.id);
    if (!canon) {
      custom_corpora.push({
        corpus_id: bundle.corpus.id,
        corpus_meta: { ...bundle.corpus },
        volumes: bundle.volumes.map((v) => ({ ...v })),
        lessons: bundle.lessons.map((l) => ({ ...l })),
        entries: bundle.entries.map(
          (e) =>
            JSON.parse(JSON.stringify(e)) as CorpusBundle["entries"][number],
        ),
      });
      continue;
    }

    const canonVolIds = new Set(canon.volumes.map((v) => v.id));
    const canonLessonIds = new Set(canon.lessons.map((l) => l.id));
    const canonEntryIds = new Set(canon.entries.map((e) => e.id));
    const extraVolumes = bundle.volumes.filter((v) => !canonVolIds.has(v.id));
    const extraLessons = bundle.lessons.filter(
      (l) => !canonLessonIds.has(l.id),
    );
    const extraEntries = bundle.entries.filter((e) => !canonEntryIds.has(e.id));
    if (
      extraVolumes.length > 0 ||
      extraLessons.length > 0 ||
      extraEntries.length > 0
    ) {
      custom_corpora.push({
        corpus_id: bundle.corpus.id,
        volumes: extraVolumes.map((v) => ({ ...v })),
        lessons: extraLessons.map((l) => ({ ...l })),
        entries: extraEntries.map(
          (e) =>
            JSON.parse(JSON.stringify(e)) as CorpusBundle["entries"][number],
        ),
      });
    }
  }

  return { entry_overrides, custom_corpora };
}

class StorageService {
  private memoryBundles: CorpusBundle[] = [];
  private localStudyState: Map<
    string,
    {
      box: number;
      interval: number;
      successes: number;
      nextDue: string;
      userNote?: string;
    }
  > = new Map();
  private entryOverrides: Map<string, EntryPatch> = new Map();
  private dbPromise: Promise<IDBDatabase> | null = null;
  private initPromise: Promise<void> | null = null;
  private tauriCanonicalSyncPromise: Promise<void> | null = null;

  constructor() {
    if (!isTauriEnvironment() && typeof window !== "undefined") {
      void this.ensureInitialized();
    }
  }

  private openAndHydrateIndexedDB(): Promise<IDBDatabase> {
    this.dbPromise = new Promise((resolve, reject) => {
      const request = indexedDB.open("alexis_db", 3);
      request.onupgradeneeded = (e: any) => {
        const db = e.target.result;
        if (!db.objectStoreNames.contains("study_state")) {
          db.createObjectStore("study_state", { keyPath: "entryId" });
        }
        if (!db.objectStoreNames.contains("corpus_bundles")) {
          db.createObjectStore("corpus_bundles", { keyPath: "corpusId" });
        }
        if (!db.objectStoreNames.contains("entry_overrides")) {
          db.createObjectStore("entry_overrides", { keyPath: "id" });
        }
      };
      request.onsuccess = async () => {
        const db = request.result;
        const loadPromises: Promise<void>[] = [];

        // load initial study state into memory cache
        if (db.objectStoreNames.contains("study_state")) {
          loadPromises.push(
            new Promise<void>((resState) => {
              const tx = db.transaction("study_state", "readonly");
              const store = tx.objectStore("study_state");
              const getAll = store.getAll();
              getAll.onsuccess = () => {
                for (const item of getAll.result) {
                  this.localStudyState.set(item.entryId, item);
                }
                resState();
              };
              getAll.onerror = () => resState();
            }),
          );
        }

        // load persisted custom/imported corpus bundles without shadowing canonical built-in updates
        if (db.objectStoreNames.contains("corpus_bundles")) {
          loadPromises.push(
            new Promise<void>((resBundles) => {
              const txBundles = db.transaction("corpus_bundles", "readonly");
              const storeBundles = txBundles.objectStore("corpus_bundles");
              const getAllBundles = storeBundles.getAll();
              getAllBundles.onsuccess = () => {
                for (const item of getAllBundles.result) {
                  const idx = this.memoryBundles.findIndex(
                    (b) => b.corpus.id === item.corpusId,
                  );
                  if (idx >= 0) {
                    const base = this.memoryBundles[idx];
                    const persisted = item.bundle as CorpusBundle;
                    const baseVolIds = new Set(base.volumes.map((v) => v.id));
                    for (const vol of persisted.volumes || []) {
                      if (!baseVolIds.has(vol.id)) {
                        base.volumes.push(vol);
                      }
                    }
                    const baseLessonIds = new Set(
                      base.lessons.map((l) => l.id),
                    );
                    for (const les of persisted.lessons || []) {
                      if (!baseLessonIds.has(les.id)) {
                        base.lessons.push(les);
                      }
                    }
                    const baseEntryIds = new Set(base.entries.map((e) => e.id));
                    for (const entry of persisted.entries || []) {
                      if (!baseEntryIds.has(entry.id)) {
                        base.entries.push(entry);
                      }
                    }
                  } else {
                    this.memoryBundles.push(item.bundle);
                  }
                }
                resBundles();
              };
              getAllBundles.onerror = () => resBundles();
            }),
          );
        }

        await Promise.all(loadPromises);

        // apply per-entry user/audit overrides on top of canonical and imported bundles
        if (db.objectStoreNames.contains("entry_overrides")) {
          await new Promise<void>((resOverrides) => {
            const txOv = db.transaction("entry_overrides", "readonly");
            const storeOv = txOv.objectStore("entry_overrides");
            const getAllOv = storeOv.getAll();
            getAllOv.onsuccess = () => {
              const entryById = new Map<
                string,
                CorpusBundle["entries"][number]
              >();
              for (const bundle of this.memoryBundles) {
                for (const entry of bundle.entries) {
                  entryById.set(entry.id, entry);
                }
              }
              for (const ov of getAllOv.result as EntryPatch[]) {
                this.entryOverrides.set(ov.id, ov);
                const target = entryById.get(ov.id);
                if (target) {
                  applyPatchToEntry(target, ov);
                }
              }
              resOverrides();
            };
            getAllOv.onerror = () => resOverrides();
          });
        }

        resolve(db);
      };
      request.onerror = () => reject(request.error);
    });
    return this.dbPromise;
  }

  private async initializeBrowserStore(): Promise<void> {
    const canonical = await loadCanonicalBundles();
    this.memoryBundles = canonical.map(cloneBundle);
    if (typeof window !== "undefined" && "indexedDB" in window) {
      await this.openAndHydrateIndexedDB();
    }
  }

  private async ensureInitialized(): Promise<void> {
    if (isTauriEnvironment()) return;
    if (!this.initPromise) {
      this.initPromise = this.initializeBrowserStore().catch((err) => {
        this.initPromise = null;
        throw err;
      });
    }
    await this.initPromise;
  }

  private async persistStudyState(
    entryId: string,
    state: {
      box: number;
      interval: number;
      successes: number;
      nextDue: string;
      userNote?: string;
    },
  ) {
    this.localStudyState.set(entryId, state);
    if (this.dbPromise) {
      try {
        const db = await this.dbPromise;
        if (db.objectStoreNames.contains("study_state")) {
          const tx = db.transaction("study_state", "readwrite");
          const store = tx.objectStore("study_state");
          store.put({ entryId, ...state });
        }
      } catch (err) {
        console.warn("Could not persist to IndexedDB:", err);
      }
    }
  }

  private async persistCorpusBundle(corpusId: string, bundle: CorpusBundle) {
    if (!this.dbPromise) return;
    const db = await this.dbPromise;
    if (!db.objectStoreNames.contains("corpus_bundles")) return;
    const serialized = JSON.parse(JSON.stringify(bundle));
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction("corpus_bundles", "readwrite");
      tx.oncomplete = () => resolve();
      tx.onerror = () =>
        reject(tx.error ?? new Error("IndexedDB-Transaktion fehlgeschlagen."));
      tx.onabort = () =>
        reject(tx.error ?? new Error("IndexedDB-Transaktion abgebrochen."));
      const store = tx.objectStore("corpus_bundles");
      store.put({
        corpusId,
        bundle: serialized,
      });
    });
  }

  private async persistEntryOverrides(patches: EntryPatch[]) {
    if (patches.length === 0) return;
    const toPersist: EntryPatch[] = [];
    const toClear: string[] = [];

    const canonicalBundles = await loadCanonicalBundles();
    const canonById = new Map<string, CorpusBundle["entries"][number]>();
    for (const cb of canonicalBundles) {
      for (const ce of cb.entries) {
        canonById.set(ce.id, ce);
      }
    }
    const liveById = new Map<string, CorpusBundle["entries"][number]>();
    for (const lb of this.memoryBundles) {
      for (const le of lb.entries) {
        liveById.set(le.id, le);
      }
    }

    for (const patch of patches) {
      const prev = this.entryOverrides.get(patch.id);
      const reviewer_comment =
        patch.reviewer_comment !== undefined
          ? patch.reviewer_comment.trim() || undefined
          : prev?.reviewer_comment;

      const canonEntry = canonById.get(patch.id);
      const liveEntry = liveById.get(patch.id);

      if (
        canonEntry &&
        liveEntry &&
        !reviewer_comment &&
        snapshotsEqual(toEntrySnapshot(canonEntry), toEntrySnapshot(liveEntry))
      ) {
        toClear.push(patch.id);
        continue;
      }

      const merged: EntryPatch = {
        ...prev,
        ...patch,
        definitions: patch.definitions ?? prev?.definitions,
        tags: patch.tags ?? prev?.tags,
        reviewer_comment,
      };
      this.entryOverrides.set(patch.id, merged);
      toPersist.push(merged);
    }

    if (toClear.length > 0) {
      await this.clearEntryOverrides(toClear);
    }
    if (toPersist.length === 0) return;

    if (this.dbPromise) {
      try {
        const db = await this.dbPromise;
        if (db.objectStoreNames.contains("entry_overrides")) {
          const tx = db.transaction("entry_overrides", "readwrite");
          const store = tx.objectStore("entry_overrides");
          for (const merged of toPersist) {
            store.put(JSON.parse(JSON.stringify(merged)));
          }
        }
      } catch (err) {
        console.warn("Could not persist entry overrides to IndexedDB:", err);
      }
    }
  }

  private async syncDevCorpusToDisk(
    payload: Record<string, unknown>,
  ): Promise<boolean> {
    const isReviewUrl =
      typeof window !== "undefined" &&
      new URLSearchParams(window.location.search).get("review") === "1";
    if (!import.meta.env.DEV || isTauriEnvironment() || isReviewUrl) {
      return false;
    }
    try {
      const res = await fetch("/__alexis_dev/corpus", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "X-Alexis-Dev": "1",
        },
        body: JSON.stringify(payload),
      });
      return res.ok;
    } catch {
      return false;
    }
  }

  private async clearEntryOverrides(ids: string[]) {
    if (ids.length === 0) return;
    for (const id of ids) {
      this.entryOverrides.delete(id);
    }
    if (this.dbPromise) {
      try {
        const db = await this.dbPromise;
        if (db.objectStoreNames.contains("entry_overrides")) {
          const tx = db.transaction("entry_overrides", "readwrite");
          const store = tx.objectStore("entry_overrides");
          for (const id of ids) {
            store.delete(id);
          }
        }
      } catch (err) {
        console.warn("Could not clear entry overrides from IndexedDB:", err);
      }
    }
  }

  private async clearPersistedCorpusBundle(corpusId: string) {
    if (this.dbPromise) {
      try {
        const db = await this.dbPromise;
        if (db.objectStoreNames.contains("corpus_bundles")) {
          await new Promise<void>((resolve, reject) => {
            const tx = db.transaction("corpus_bundles", "readwrite");
            tx.oncomplete = () => resolve();
            tx.onerror = () =>
              reject(
                tx.error ?? new Error("IndexedDB-Transaktion fehlgeschlagen."),
              );
            tx.onabort = () =>
              reject(
                tx.error ?? new Error("IndexedDB-Transaktion abgebrochen."),
              );
            const store = tx.objectStore("corpus_bundles");
            store.delete(corpusId);
          });
        }
      } catch (err) {
        console.warn("Could not clear bundle from IndexedDB:", err);
      }
    }
  }

  private async ensureTauriCorpusBundle(
    corpusId: string,
  ): Promise<CorpusBundle | undefined> {
    if (!isTauriEnvironment()) {
      return this.memoryBundles.find((b) => b.corpus.id === corpusId);
    }
    try {
      const { invoke } = await import("@tauri-apps/api/core");
      const all = await invoke<CorpusBundle[]>("export_corpus_bundles");
      return all.find((item) => item.corpus.id === corpusId);
    } catch (err) {
      console.warn("Could not hydrate Tauri corpus bundle:", err);
      return undefined;
    }
  }

  async listCorpora(): Promise<CorpusMeta[]> {
    if (isTauriEnvironment()) {
      const { invoke } = await import("@tauri-apps/api/core");
      if (!this.tauriCanonicalSyncPromise) {
        this.tauriCanonicalSyncPromise = (async () => {
          const canonicalBundles = await loadCanonicalBundles();
          for (const bundle of canonicalBundles) {
            await invoke<number>("sync_canonical_corpus_bundle", { bundle });
          }
        })().catch((err) => {
          this.tauriCanonicalSyncPromise = null;
          throw err;
        });
      }
      await this.tauriCanonicalSyncPromise;
      return invoke<CorpusMeta[]>("list_corpora");
    }
    await this.ensureInitialized();
    return this.memoryBundles.map((b) => b.corpus);
  }

  async listVolumes(corpusId: string): Promise<VolumeData[]> {
    if (isTauriEnvironment()) {
      const { invoke } = await import("@tauri-apps/api/core");
      return invoke<VolumeData[]>("list_volumes", { corpusId });
    }
    await this.ensureInitialized();
    const bundle = this.memoryBundles.find((b) => b.corpus.id === corpusId);
    if (!bundle) return [];
    const countsByVol = new Map<string, number>();
    for (const e of bundle.entries) {
      countsByVol.set(e.volume_id, (countsByVol.get(e.volume_id) ?? 0) + 1);
    }
    return bundle.volumes.map((v) => ({
      ...v,
      entry_count: countsByVol.get(v.id) ?? 0,
    }));
  }

  async listLessons(
    corpusId: string,
    volumeId?: string,
  ): Promise<LessonData[]> {
    if (isTauriEnvironment()) {
      const { invoke } = await import("@tauri-apps/api/core");
      return invoke<LessonData[]>("list_lessons", {
        corpusId,
        volumeId: volumeId || null,
      });
    }
    await this.ensureInitialized();
    const bundle = this.memoryBundles.find((b) => b.corpus.id === corpusId);
    if (!bundle) return [];
    const countsByLesson = new Map<string, number>();
    for (const e of bundle.entries) {
      if (e.lesson_id) {
        countsByLesson.set(
          e.lesson_id,
          (countsByLesson.get(e.lesson_id) ?? 0) + 1,
        );
      }
    }
    const lessons = volumeId
      ? bundle.lessons.filter((l) => l.volume_id === volumeId)
      : bundle.lessons;
    return lessons.map((l) => ({
      ...l,
      entry_count: countsByLesson.get(l.id) ?? 0,
    }));
  }

  async getStudyQueue(query: StudyQueueQuery): Promise<StudyCardItem[]> {
    if (isTauriEnvironment()) {
      const { invoke } = await import("@tauri-apps/api/core");
      return invoke<StudyCardItem[]>("get_study_queue", { query });
    }
    await this.ensureInitialized();

    // Web / Browser fallback logic:
    const bundle = this.memoryBundles.find(
      (b) => b.corpus.id === query.corpus_id,
    );
    if (!bundle) return [];

    let filtered = bundle.entries;
    if (query.volume_ids && query.volume_ids.length > 0) {
      filtered = filtered.filter((e) =>
        query.volume_ids!.includes(e.volume_id),
      );
    }
    if (query.lesson_ids && query.lesson_ids.length > 0) {
      filtered = filtered.filter(
        (e) => e.lesson_id && query.lesson_ids!.includes(e.lesson_id),
      );
    }
    if (query.tags && query.tags.length > 0) {
      filtered = filtered.filter((e) =>
        e.tags?.some((t) => query.tags!.includes(t)),
      );
    }

    const now = new Date().toISOString();

    const items: StudyCardItem[] = filtered.map((e) => {
      const vol = bundle.volumes.find((v) => v.id === e.volume_id);
      const state = this.localStudyState.get(e.id) || {
        box: 1,
        interval: 1,
        successes: 0,
        nextDue: now,
      };

      return {
        entry_id: e.id,
        corpus_id: e.corpus_id,
        volume_id: e.volume_id,
        volume_title: vol ? vol.title : e.volume_id,
        lesson_id: e.lesson_id,
        lemma_native: e.lemma_native,
        lemma_translit: e.lemma_translit,
        pos: e.pos,
        gender: e.gender,
        grammar_metadata: e.grammar_metadata,
        definitions: e.definitions.map((d) => ({ ...d })),
        tags: [...(e.tags || [])],
        box_number: state.box,
        interval_days: state.interval,
        consecutive_successes: state.successes,
        next_due: state.nextDue,
        user_note: state.userNote,
      };
    });

    // Deduplicate across selected volumes/lessons by lemma_native
    const seen = new Map<string, StudyCardItem>();
    for (const item of items) {
      const key = item.lemma_native.trim();
      if (!seen.has(key)) {
        seen.set(key, item);
      } else {
        const existing = seen.get(key)!;
        // Merge definitions if distinct (or backfill notes)
        for (const def of item.definitions) {
          const matchDef = existing.definitions.find(
            (d) => d.meaning.trim() === def.meaning.trim(),
          );
          if (!matchDef) {
            existing.definitions.push(def);
          } else if (def.notes && !matchDef.notes) {
            matchDef.notes = def.notes;
          }
        }
        // Merge tags
        for (const t of item.tags) {
          if (!existing.tags.includes(t)) {
            existing.tags.push(t);
          }
        }
        if (!existing.user_note && item.user_note) {
          existing.user_note = item.user_note;
        }
        // Prioritize lower/more urgent Leitner box
        if (
          item.box_number < existing.box_number ||
          (item.box_number === existing.box_number &&
            item.next_due < existing.next_due)
        ) {
          existing.box_number = item.box_number;
          existing.interval_days = item.interval_days;
          existing.next_due = item.next_due;
        }
      }
    }
    const deduplicated = Array.from(seen.values());

    let result = query.due_only
      ? deduplicated.filter((item) => item.next_due <= now)
      : deduplicated;

    if (query.shuffle) {
      for (let i = result.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [result[i], result[j]] = [result[j], result[i]];
      }
    }

    if (query.limit && query.limit > 0) {
      result = result.slice(0, query.limit);
    }

    return result;
  }

  async recordReview(
    review: ReviewSubmission,
  ): Promise<{ box: number; interval: number; nextDue: string }> {
    if (isTauriEnvironment()) {
      const { invoke } = await import("@tauri-apps/api/core");
      const res = await invoke<[number, number, string]>("record_review", {
        review,
      });
      return { box: res[0], interval: res[1], nextDue: res[2] };
    }
    await this.ensureInitialized();

    // Web fallback: Leitner calculation
    const current = this.localStudyState.get(review.entry_id) || {
      box: 1,
      interval: 1,
      successes: 0,
      nextDue: new Date().toISOString(),
    };

    let newBox = current.box;
    let newInterval = current.interval;
    let newSuccesses = current.successes;

    switch (review.rating) {
      case 1: // Again
        newBox = 1;
        newInterval = 1;
        newSuccesses = 0;
        break;
      case 2: // Hard
        newInterval = 1;
        break;
      case 3: // Good
        newBox = Math.min(5, current.box + 1);
        newInterval = [1, 3, 7, 14, 30][newBox - 1];
        newSuccesses += 1;
        break;
      case 4: // Easy
        newBox = Math.min(5, current.box + 1);
        newInterval = [2, 5, 10, 21, 45][newBox - 1];
        newSuccesses += 2;
        break;
    }

    const nextDueDate = new Date();
    nextDueDate.setDate(nextDueDate.getDate() + newInterval);
    const nextDue = nextDueDate.toISOString();

    const updated = {
      box: newBox,
      interval: newInterval,
      successes: newSuccesses,
      nextDue,
      userNote: current.userNote,
    };

    await this.persistStudyState(review.entry_id, updated);
    return updated;
  }

  async saveUserNote(
    entryId: string,
    note: string,
  ): Promise<string | undefined> {
    const cleaned = note.trim() || undefined;
    if (isTauriEnvironment()) {
      const { invoke } = await import("@tauri-apps/api/core");
      await invoke("save_user_note", { entryId, note: cleaned ?? null });
      return cleaned;
    }
    await this.ensureInitialized();
    const current = this.localStudyState.get(entryId) || {
      box: 1,
      interval: 1,
      successes: 0,
      nextDue: new Date().toISOString(),
    };
    const updated = {
      ...current,
      userNote: cleaned,
    };
    await this.persistStudyState(entryId, updated);
    return cleaned;
  }

  async getDeckStats(corpusId?: string): Promise<DeckStats> {
    if (isTauriEnvironment()) {
      const { invoke } = await import("@tauri-apps/api/core");
      return invoke<DeckStats>("get_deck_stats", {
        corpusId: corpusId || null,
      });
    }
    await this.ensureInitialized();

    let entries = this.memoryBundles.flatMap((b) => b.entries);
    if (corpusId) {
      entries = entries.filter((e) => e.corpus_id === corpusId);
    }

    const now = new Date().toISOString();
    let b1 = 0;
    let b2 = 0;
    let b3 = 0;
    let b4 = 0;
    let b5 = 0;
    let due = 0;

    for (const e of entries) {
      const state = this.localStudyState.get(e.id);
      const box = state ? state.box : 1;
      const nextDue = state ? state.nextDue : now;

      if (box === 1) b1++;
      else if (box === 2) b2++;
      else if (box === 3) b3++;
      else if (box === 4) b4++;
      else if (box === 5) b5++;

      if (nextDue <= now) due++;
    }

    return {
      total_entries: entries.length,
      box_1: b1,
      box_2: b2,
      box_3: b3,
      box_4: b4,
      box_5: b5,
      due_today: due,
    };
  }

  async createCorpus(input: CreateCorpusInput): Promise<CorpusMeta> {
    const cleanTitle = input.title.trim();
    if (!cleanTitle) {
      throw new Error(
        msg(
          "Bitte einen Titel für das Korpus angeben.",
          "Please enter a title for the corpus.",
        ),
      );
    }
    const profile = getLanguageProfile(input.lang_code);
    const cleanLang = profile.code;
    const rawSlug = cleanTitle
      .toLowerCase()
      .normalize("NFKD")
      .replace(/\p{Mn}/gu, "")
      .replace(/[^a-z0-9]+/g, "_")
      .replace(/^_+|_+$/g, "")
      .slice(0, 32);
    const baseSlug = `usr_${cleanLang}_${rawSlug || "korpus"}`;

    const existingIds = new Set((await this.listCorpora()).map((c) => c.id));
    let corpusId = baseSlug;
    let suffix = 2;
    while (existingIds.has(corpusId)) {
      corpusId = `${baseSlug}_${suffix}`;
      suffix += 1;
    }

    const volId = `${corpusId}_v1`;
    const lessonId = `${volId}_l01`;
    const bundle: CorpusBundle = {
      corpus: {
        id: corpusId,
        title: cleanTitle,
        lang_code: cleanLang,
        script: profile.script,
        target_lang: "de",
        description:
          input.description?.trim() ||
          msg(
            `${profile.label}-Korpus (benutzerdefiniert).`,
            `${profile.label} corpus (custom).`,
          ),
      },
      volumes: [
        {
          id: volId,
          corpus_id: corpusId,
          title:
            input.initial_volume_title?.trim() || msg("Band 1", "Volume 1"),
          sort_order: 1,
        },
      ],
      lessons: [
        {
          id: lessonId,
          volume_id: volId,
          lesson_number: 1,
          title: msg("Lektion 1", "Lesson 1"),
          sort_order: 1,
        },
      ],
      entries: [],
    };

    await this.importBundle(bundle);
    if (
      !isTauriEnvironment() &&
      !this.memoryBundles.some((b) => b.corpus.id === corpusId)
    ) {
      this.memoryBundles.push(cloneBundle(bundle));
    }
    return bundle.corpus;
  }

  async deleteCorpus(corpusId: string): Promise<void> {
    if (isCanonicalCorpus(corpusId)) {
      throw new Error(
        msg(
          "Mitgelieferte Standard-Korpora können nicht gelöscht werden.",
          "Built-in canonical corpora cannot be deleted.",
        ),
      );
    }

    if (isTauriEnvironment()) {
      const { invoke } = await import("@tauri-apps/api/core");
      await invoke<number>("delete_corpus", { corpusId });
      return;
    }

    await this.ensureInitialized();
    const target = this.memoryBundles.find((b) => b.corpus.id === corpusId);
    const entryIds = target ? target.entries.map((e) => e.id) : [];

    this.memoryBundles = this.memoryBundles.filter(
      (b) => b.corpus.id !== corpusId,
    );
    await this.clearPersistedCorpusBundle(corpusId);

    if (entryIds.length > 0) {
      await this.clearEntryOverrides(entryIds);
      for (const id of entryIds) {
        this.localStudyState.delete(id);
      }
      if (this.dbPromise) {
        const db = await this.dbPromise;
        if (db.objectStoreNames.contains("study_state")) {
          await new Promise<void>((resolve, reject) => {
            const tx = db.transaction("study_state", "readwrite");
            tx.oncomplete = () => resolve();
            tx.onerror = () =>
              reject(
                tx.error ??
                  new Error(
                    msg(
                      "IndexedDB-Löschung fehlgeschlagen.",
                      "IndexedDB deletion failed.",
                    ),
                  ),
              );
            tx.onabort = () =>
              reject(
                tx.error ??
                  new Error(
                    msg(
                      "IndexedDB-Löschung abgebrochen.",
                      "IndexedDB deletion aborted.",
                    ),
                  ),
              );
            const store = tx.objectStore("study_state");
            for (const id of entryIds) {
              store.delete(id);
            }
          });
        }
      }
    }
  }

  async importBundle(bundle: CorpusBundle): Promise<number> {
    if (isTauriEnvironment()) {
      const { invoke } = await import("@tauri-apps/api/core");
      return invoke<number>("import_corpus_bundle", { bundle });
    }
    await this.ensureInitialized();
    const idx = this.memoryBundles.findIndex(
      (b) => b.corpus.id === bundle.corpus.id,
    );
    const prevBundle = idx >= 0 ? this.memoryBundles[idx] : undefined;
    if (idx >= 0) {
      this.memoryBundles[idx] = bundle;
    } else {
      this.memoryBundles.push(bundle);
    }
    try {
      await this.persistCorpusBundle(bundle.corpus.id, bundle);
    } catch (err) {
      if (prevBundle) {
        this.memoryBundles[idx] = prevBundle;
      } else {
        this.memoryBundles.pop();
      }
      throw err;
    }
    return bundle.entries.length;
  }

  async updateEntries(
    corpusId: string,
    patches: EntryPatch[],
  ): Promise<number> {
    if (patches.length === 0) return 0;
    if (isTauriEnvironment()) {
      const { invoke } = await import("@tauri-apps/api/core");
      return invoke<number>("update_corpus_entries", { patches });
    }
    await this.ensureInitialized();
    const bundle = this.memoryBundles.find((b) => b.corpus.id === corpusId);
    const patchMap = new Map(patches.map((p) => [p.id, p]));
    let updated = 0;
    if (bundle) {
      for (const entry of bundle.entries) {
        const patch = patchMap.get(entry.id);
        if (!patch) continue;
        applyPatchToEntry(entry, patch);
        updated++;
      }
    }
    if (updated > 0) {
      const syncedToDisk = await this.syncDevCorpusToDisk({
        action: "patch",
        corpusId,
        patches,
      });
      if (syncedToDisk) {
        await this.clearEntryOverrides(patches.map((p) => p.id));
      } else {
        await this.persistEntryOverrides(patches);
      }
    }
    return updated;
  }

  private isDevGitSyncEnabled(): boolean {
    return (
      import.meta.env.DEV &&
      !isTauriEnvironment() &&
      !(
        typeof window !== "undefined" &&
        new URLSearchParams(window.location.search).get("review") === "1"
      )
    );
  }

  private ensureVolumeAndLesson(
    bundle: CorpusBundle,
    volumeId: string,
    lessonNumber: number,
  ): {
    volume: VolumeData;
    lesson: LessonData;
    lessonId: string;
    createdVolume: boolean;
    createdLesson: boolean;
  } {
    const cleanVol = volumeId.trim() || bundle.volumes[0]?.id || "v1";
    const lesNum = Math.max(1, Math.trunc(lessonNumber) || 1);
    let createdVolume = false;
    let volume = bundle.volumes.find((v) => v.id === cleanVol);
    if (!volume) {
      const volNum = cleanVol.replace(/^[a-zA-Z_]+/, "");
      const volTitle = `Band ${volNum || cleanVol}`;
      volume = {
        id: cleanVol,
        corpus_id: bundle.corpus.id,
        title: volTitle,
        sort_order: bundle.volumes.length + 1,
      };
      bundle.volumes.push(volume);
      createdVolume = true;
    }

    const lessonId = `${cleanVol}_l${String(lesNum).padStart(2, "0")}`;
    let createdLesson = false;
    let lesson = bundle.lessons.find((l) => l.id === lessonId);
    if (!lesson) {
      lesson = {
        id: lessonId,
        volume_id: cleanVol,
        lesson_number: lesNum,
        title: `Lektion ${lesNum}`,
        sort_order: lesNum,
      };
      bundle.lessons.push(lesson);
      createdLesson = true;
    }

    return { volume, lesson, lessonId, createdVolume, createdLesson };
  }

  private buildNextEntryId(
    bundle: CorpusBundle,
    lessonId: string,
    isDevGitSync: boolean,
    usedIds?: Set<string>,
    lessonCounts?: Map<string, number>,
  ): string {
    const knownIds = usedIds ?? new Set(bundle.entries.map((e) => e.id));
    let seq =
      (lessonCounts
        ? (lessonCounts.get(lessonId) ?? 0)
        : bundle.entries.filter((e) => e.lesson_id === lessonId).length) + 1;
    const idPrefix = isDevGitSync ? lessonId : `usr_${lessonId}`;
    let id = `${idPrefix}_${String(seq).padStart(3, "0")}`;
    while (knownIds.has(id)) {
      seq++;
      id = `${idPrefix}_${String(seq).padStart(3, "0")}`;
    }
    knownIds.add(id);
    if (lessonCounts) {
      lessonCounts.set(lessonId, (lessonCounts.get(lessonId) ?? 0) + 1);
    }
    return id;
  }

  async addEntry(
    corpusId: string,
    input: NewEntryInput,
  ): Promise<CorpusBundle["entries"][number]> {
    await this.ensureInitialized();
    const bundle = await this.ensureTauriCorpusBundle(corpusId);
    if (!bundle) {
      throw new Error(
        msg(
          `Korpus „${corpusId}“ nicht gefunden.`,
          `Corpus “${corpusId}” not found.`,
        ),
      );
    }

    const cleanNative = input.lemma_native.trim();
    const cleanTranslit = input.lemma_translit.trim();
    const meanings = input.meaning_de
      .split(";")
      .map((m) => m.trim())
      .filter(Boolean);
    if (!cleanNative || !cleanTranslit || meanings.length === 0) {
      throw new Error(
        msg(
          "Pflichtfelder (Originalschrift, Umschrift, deutsche Bedeutung) fehlen.",
          "Required fields (native script, transliteration, meaning) are missing.",
        ),
      );
    }

    const cleanNotes = input.notes?.trim() || "";
    const cleanPos = input.pos?.trim() || undefined;
    const normalizedPos = (cleanPos ?? "").toLowerCase();

    const isTauri = isTauriEnvironment();
    let usedIds: Set<string> | undefined;
    let lessonCounts: Map<string, number> | undefined;

    if (isTauri) {
      // Reads live SQLite corpus entries (O(n)) instead of unhydrated memoryBundles so restarts never collide IDs or miss duplicates.
      const liveEntries = await this.getStudyQueue({
        corpus_id: corpusId,
        due_only: false,
        shuffle: false,
      });
      const tauriDup = liveEntries.find(
        (e) =>
          e.lemma_native.trim() === cleanNative &&
          (e.pos ?? "").trim().toLowerCase() === normalizedPos,
      );
      if (tauriDup) {
        throw new Error(
          msg(
            `Eintrag „${cleanNative}“${cleanPos ? ` (${cleanPos})` : ""} existiert in diesem Korpus bereits.`,
            `Entry “${cleanNative}”${cleanPos ? ` (${cleanPos})` : ""} already exists in this corpus.`,
          ),
        );
      }
      usedIds = new Set(liveEntries.map((e) => e.entry_id));
      lessonCounts = new Map<string, number>();
      for (const e of liveEntries) {
        if (e.lesson_id) {
          lessonCounts.set(
            e.lesson_id,
            (lessonCounts.get(e.lesson_id) ?? 0) + 1,
          );
        }
      }
    } else {
      const duplicate = bundle.entries.find(
        (e) =>
          e.lemma_native.trim() === cleanNative &&
          (e.pos ?? "").trim().toLowerCase() === normalizedPos,
      );
      if (duplicate) {
        throw new Error(
          msg(
            `Eintrag „${cleanNative}“${cleanPos ? ` (${cleanPos})` : ""} existiert in diesem Korpus bereits.`,
            `Entry “${cleanNative}”${cleanPos ? ` (${cleanPos})` : ""} already exists in this corpus.`,
          ),
        );
      }
    }

    const rawGender = input.gender?.trim() || "";
    const cleanGender = rawGender && rawGender !== "-" ? rawGender : undefined;
    const cleanTags = (input.tags ?? []).map((t) => t.trim()).filter(Boolean);

    const isDevGitSync = this.isDevGitSyncEnabled();
    // In Tauri, derive metadata on a transient clone without mutating stale static memoryBundles
    const targetBundle = isTauri ? cloneBundle(bundle) : bundle;
    const { volume, lesson, lessonId, createdVolume, createdLesson } =
      this.ensureVolumeAndLesson(
        targetBundle,
        input.volume_id,
        input.lesson_number,
      );
    const id = this.buildNextEntryId(
      targetBundle,
      lessonId,
      isDevGitSync,
      usedIds,
      lessonCounts,
    );

    const newEntry: CorpusBundle["entries"][number] = {
      id,
      corpus_id: corpusId,
      volume_id: volume.id,
      lesson_id: lessonId,
      lemma_native: cleanNative,
      lemma_translit: cleanTranslit,
      pos: cleanPos,
      gender: cleanGender,
      definitions: meanings.map((m, idx) => ({
        lang: "de",
        meaning: m,
        ...(idx === 0 && cleanNotes ? { notes: cleanNotes } : {}),
      })),
      tags: cleanTags,
    };

    targetBundle.entries.push(newEntry);

    try {
      if (isTauri) {
        const { invoke } = await import("@tauri-apps/api/core");
        const deltaBundle: CorpusBundle = {
          corpus: targetBundle.corpus,
          volumes: [volume],
          lessons: [lesson],
          entries: [newEntry],
        };
        await invoke<number>("import_corpus_bundle", { bundle: deltaBundle });
      } else {
        const syncedToDisk = isDevGitSync
          ? await this.syncDevCorpusToDisk({
              action: "save_bundle",
              corpusId,
              bundle: targetBundle,
            })
          : false;
        if (syncedToDisk) {
          await this.clearPersistedCorpusBundle(corpusId);
        } else {
          await this.persistCorpusBundle(corpusId, targetBundle);
        }
      }
    } catch (err) {
      if (!isTauri) {
        const entryIdx = bundle.entries.lastIndexOf(newEntry);
        if (entryIdx >= 0) bundle.entries.splice(entryIdx, 1);
        if (createdLesson) {
          const lesIdx = bundle.lessons.lastIndexOf(lesson);
          if (lesIdx >= 0) bundle.lessons.splice(lesIdx, 1);
        }
        if (createdVolume) {
          const volIdx = bundle.volumes.lastIndexOf(volume);
          if (volIdx >= 0) bundle.volumes.splice(volIdx, 1);
        }
      }
      throw err;
    }

    return newEntry;
  }

  private mergeIntoExistingEntry(
    existing: CorpusBundle["entries"][number],
    incomingDefs: EntryDefinition[],
    incomingTags: string[],
    pos: string,
    gender: string,
    extraNotes: string,
  ): boolean {
    let changed = false;
    const splitNoteParts = (val?: string | null) =>
      (val ? val.split(" · ") : []).map((p) => p.trim()).filter(Boolean);
    const knownNoteParts = new Set(
      existing.definitions.flatMap((d) => splitNoteParts(d.notes)),
    );
    const incomingNoteParts = splitNoteParts(extraNotes);
    const getRemainingNotes = () =>
      incomingNoteParts.filter((p) => !knownNoteParts.has(p)).join(" · ");

    for (const rawDef of incomingDefs) {
      const lang = (rawDef.lang || "de").toLowerCase().trim() || "de";
      const meaning = rawDef.meaning.trim();
      if (!meaning) continue;
      const defNote = rawDef.notes?.trim() || "";
      const matchingDef = existing.definitions.find(
        (d) =>
          (d.lang || "de").toLowerCase().trim() === lang &&
          d.meaning.trim() === meaning,
      );
      if (!matchingDef) {
        const noteToUse = defNote || getRemainingNotes();
        existing.definitions.push({
          lang,
          meaning,
          ...(noteToUse ? { notes: noteToUse } : {}),
        });
        for (const part of splitNoteParts(noteToUse)) {
          knownNoteParts.add(part);
        }
        changed = true;
      } else if (!matchingDef.notes) {
        const noteToUse = defNote || getRemainingNotes();
        if (noteToUse) {
          matchingDef.notes = noteToUse;
          for (const part of splitNoteParts(noteToUse)) {
            knownNoteParts.add(part);
          }
          changed = true;
        }
      }
    }

    const remainingNotes = getRemainingNotes();
    if (remainingNotes && existing.definitions.length > 0) {
      const first = existing.definitions[0];
      first.notes = first.notes
        ? `${first.notes} · ${remainingNotes}`
        : remainingNotes;
      changed = true;
    }

    for (const tag of incomingTags) {
      if (tag && !existing.tags?.includes(tag)) {
        existing.tags = existing.tags || [];
        existing.tags.push(tag);
        changed = true;
      }
    }
    if (!existing.pos && pos) {
      existing.pos = pos;
      changed = true;
    }
    if (!existing.gender && gender && gender !== "-") {
      existing.gender = gender;
      changed = true;
    }
    return changed;
  }

  private toEntryPatch(entry: CorpusBundle["entries"][number]): EntryPatch {
    return {
      id: entry.id,
      lemma_native: entry.lemma_native,
      lemma_translit: entry.lemma_translit,
      pos: entry.pos ?? null,
      gender: entry.gender ?? null,
      definitions: entry.definitions.map((d) => ({ ...d })),
      tags: [...(entry.tags ?? [])],
    };
  }

  private async persistBundleMutation(
    isTauri: boolean,
    targetCorpusId: string,
    bundle: CorpusBundle,
    bundleIdx: number,
    bundleSnapshot: CorpusBundle | undefined,
    deltaVolumesMap: Map<string, VolumeData>,
    deltaLessonsMap: Map<string, LessonData>,
    deltaEntriesMap: Map<string, CorpusBundle["entries"][number]>,
    mergedExistingMap: Map<string, EntryPatch>,
  ): Promise<void> {
    try {
      if (isTauri) {
        if (
          deltaVolumesMap.size > 0 ||
          deltaLessonsMap.size > 0 ||
          deltaEntriesMap.size > 0
        ) {
          const { invoke } = await import("@tauri-apps/api/core");
          const deltaBundle: CorpusBundle = {
            corpus: bundle.corpus,
            volumes: Array.from(deltaVolumesMap.values()),
            lessons: Array.from(deltaLessonsMap.values()),
            entries: Array.from(deltaEntriesMap.values()),
          };
          await invoke("import_corpus_bundle", { bundle: deltaBundle });
        }
      } else {
        const syncedToDisk = await this.syncDevCorpusToDisk({
          action: "save_bundle",
          corpusId: targetCorpusId,
          bundle,
        });
        if (syncedToDisk) {
          await this.clearPersistedCorpusBundle(targetCorpusId);
          if (mergedExistingMap.size > 0) {
            await this.clearEntryOverrides(
              Array.from(mergedExistingMap.keys()),
            );
          }
        } else {
          await this.persistCorpusBundle(targetCorpusId, bundle);
          if (mergedExistingMap.size > 0) {
            await this.persistEntryOverrides(
              Array.from(mergedExistingMap.values()),
            );
          }
        }
      }
    } catch (err) {
      if (bundleSnapshot && bundleIdx >= 0) {
        this.memoryBundles[bundleIdx] = bundleSnapshot;
      }
      throw err;
    }
  }

  async copyEntriesToCorpus(
    targetCorpusId: string,
    items: CopyEntryRequest[],
  ): Promise<{ added: number; merged: number }> {
    if (items.length === 0) return { added: 0, merged: 0 };
    await this.ensureInitialized();

    const isTauri = isTauriEnvironment();
    let bundleIdx = -1;
    let bundle: CorpusBundle | undefined;
    let bundleSnapshot: CorpusBundle | undefined;
    if (isTauri) {
      bundle = await this.ensureTauriCorpusBundle(targetCorpusId);
    } else {
      bundleIdx = this.memoryBundles.findIndex(
        (b) => b.corpus.id === targetCorpusId,
      );
      bundle = bundleIdx >= 0 ? this.memoryBundles[bundleIdx] : undefined;
      bundleSnapshot = bundle ? cloneBundle(bundle) : undefined;
    }
    if (!bundle) {
      throw new Error(
        msg(
          `Zielkorpus „${targetCorpusId}“ nicht gefunden.`,
          `Target corpus “${targetCorpusId}” not found.`,
        ),
      );
    }

    const defaultVolId = bundle.volumes[0]?.id || "v1";
    const mergedExistingMap = new Map<string, EntryPatch>();
    const deltaVolumesMap = new Map<string, VolumeData>();
    const deltaLessonsMap = new Map<string, LessonData>();
    const deltaEntriesMap = new Map<string, CorpusBundle["entries"][number]>();
    const isDevGitSync = this.isDevGitSyncEnabled();
    const usedIds = new Set(bundle.entries.map((e) => e.id));
    const lessonCounts = new Map<string, number>();
    for (const e of bundle.entries) {
      if (e.lesson_id) {
        lessonCounts.set(e.lesson_id, (lessonCounts.get(e.lesson_id) ?? 0) + 1);
      }
    }

    let added = 0;
    let merged = 0;

    for (const req of items) {
      const cleanNat = req.sourceEntry.lemma_native.trim();
      if (!cleanNat) continue;
      const cleanTrn = req.sourceEntry.lemma_translit.trim();
      const pos = req.sourceEntry.pos?.trim() || "";
      const posNorm = pos.toLowerCase();
      const gen = req.sourceEntry.gender?.trim() || "";
      const cleanNotes = req.extraNotes?.trim() || "";
      const vol = req.volumeId.trim() || defaultVolId;
      const lesNum = Math.max(1, Math.trunc(req.lessonNumber) || 1);

      const {
        volume: targetVol,
        lesson: targetLesson,
        lessonId,
        createdVolume,
        createdLesson,
      } = this.ensureVolumeAndLesson(bundle, vol, lesNum);
      if (createdVolume) {
        deltaVolumesMap.set(targetVol.id, targetVol);
      }
      if (createdLesson) {
        deltaLessonsMap.set(targetLesson.id, targetLesson);
      }

      const incomingTags = Array.from(
        new Set(
          [...(req.sourceEntry.tags ?? []), ...(req.extraTags ?? [])]
            .map((t) => t.trim())
            .filter(Boolean),
        ),
      );
      const clonedDefs: EntryDefinition[] = req.sourceEntry.definitions.map(
        (d) => ({
          lang: (d.lang || "de").toLowerCase().trim() || "de",
          meaning: d.meaning,
          ...(d.notes ? { notes: d.notes } : {}),
        }),
      );

      const existing = bundle.entries.find((e) => {
        if (e.lemma_native.trim() !== cleanNat || e.volume_id !== targetVol.id)
          return false;
        const ePos = (e.pos ?? "").trim().toLowerCase();
        return !ePos || !posNorm || ePos === posNorm;
      });

      if (existing) {
        if (
          this.mergeIntoExistingEntry(
            existing,
            clonedDefs,
            incomingTags,
            pos,
            gen,
            cleanNotes,
          )
        ) {
          deltaEntriesMap.set(existing.id, existing);
          mergedExistingMap.set(existing.id, this.toEntryPatch(existing));
          merged++;
        }
      } else {
        if (cleanNotes && clonedDefs.length > 0) {
          const existingNote = clonedDefs[0].notes?.trim() || "";
          if (!existingNote) {
            clonedDefs[0].notes = cleanNotes;
          } else if (existingNote !== cleanNotes) {
            clonedDefs[0].notes = `${existingNote} · ${cleanNotes}`;
          }
        }
        const id = this.buildNextEntryId(
          bundle,
          lessonId,
          isDevGitSync,
          usedIds,
          lessonCounts,
        );
        const createdEntry: CorpusBundle["entries"][number] = {
          id,
          corpus_id: targetCorpusId,
          volume_id: targetVol.id,
          lesson_id: lessonId,
          lemma_native: cleanNat,
          lemma_translit: cleanTrn,
          pos: pos || undefined,
          gender: gen && gen !== "-" ? gen : undefined,
          definitions: clonedDefs,
          tags: incomingTags,
        };
        bundle.entries.push(createdEntry);
        deltaEntriesMap.set(createdEntry.id, createdEntry);
        added++;
      }
    }

    await this.persistBundleMutation(
      isTauri,
      targetCorpusId,
      bundle,
      bundleIdx,
      bundleSnapshot,
      deltaVolumesMap,
      deltaLessonsMap,
      deltaEntriesMap,
      mergedExistingMap,
    );

    return { added, merged };
  }

  async importTSV(
    tsvContent: string,
    targetCorpusId = "hi-core",
  ): Promise<number> {
    await this.ensureInitialized();
    const lines = tsvContent.trim().split("\n");
    if (lines.length < 2) return 0;
    const header = lines[0].split("\t").map((h) => h.trim().toLowerCase());

    const colVol = header.indexOf("volume");
    const colLes = header.indexOf("lesson");
    const colNat = header.indexOf("native");
    const colTrn = header.indexOf("transliteration");
    const colPos = header.indexOf("pos");
    const colGen = header.indexOf("gender");
    const meaningCols: Array<{ index: number; lang: string }> = [];
    for (let idx = 0; idx < header.length; idx++) {
      const col = header[idx];
      const langMatch = col.match(/^meaning[_-]([a-z]{2,3})$/);
      if (langMatch) {
        meaningCols.push({ index: idx, lang: langMatch[1] });
      } else if (col.includes("meaning")) {
        meaningCols.push({ index: idx, lang: "de" });
      }
    }
    const colTag = header.indexOf("tags");
    const colNotes = header.findIndex(
      (h) => h === "notes" || h === "note" || h === "notiz" || h === "notizen",
    );

    const isTauri = isTauriEnvironment();
    let bundleIdx = -1;
    let bundle: CorpusBundle | undefined;
    let bundleSnapshot: CorpusBundle | undefined;
    if (isTauri) {
      bundle = await this.ensureTauriCorpusBundle(targetCorpusId);
    } else {
      bundleIdx = this.memoryBundles.findIndex(
        (b) => b.corpus.id === targetCorpusId,
      );
      bundle = bundleIdx >= 0 ? this.memoryBundles[bundleIdx] : undefined;
      bundleSnapshot = bundle ? cloneBundle(bundle) : undefined;
    }
    if (!bundle) return 0;
    const defaultVolId = bundle.volumes[0]?.id || "v1";

    const mergedExistingMap = new Map<string, EntryPatch>();
    const deltaVolumesMap = new Map<string, VolumeData>();
    const deltaLessonsMap = new Map<string, LessonData>();
    const deltaEntriesMap = new Map<string, CorpusBundle["entries"][number]>();
    const isDevGitSync = this.isDevGitSyncEnabled();
    const usedIds = new Set(bundle.entries.map((e) => e.id));
    const lessonCounts = new Map<string, number>();
    for (const e of bundle.entries) {
      if (e.lesson_id) {
        lessonCounts.set(e.lesson_id, (lessonCounts.get(e.lesson_id) ?? 0) + 1);
      }
    }

    let count = 0;
    for (let i = 1; i < lines.length; i++) {
      const parts = lines[i].split("\t");
      if (parts.length < 2) continue;
      const vol =
        colVol >= 0
          ? unescapeTsvCell(parts[colVol]) || defaultVolId
          : defaultVolId;
      const les = colLes >= 0 ? unescapeTsvCell(parts[colLes]) || "1" : "1";
      const cleanNat = colNat >= 0 ? unescapeTsvCell(parts[colNat]) : "";
      const cleanTrn = colTrn >= 0 ? unescapeTsvCell(parts[colTrn]) : "";
      const pos = colPos >= 0 ? unescapeTsvCell(parts[colPos]) : "";
      const gen = colGen >= 0 ? unescapeTsvCell(parts[colGen]) : "";
      const cleanNotes = colNotes >= 0 ? unescapeTsvCell(parts[colNotes]) : "";

      const byLang = new Map<string, string[]>();
      for (const mc of meaningCols) {
        const val = unescapeTsvCell(parts[mc.index]);
        if (val) {
          const list = byLang.get(mc.lang) ?? [];
          if (!list.includes(val)) list.push(val);
          byLang.set(mc.lang, list);
        }
      }
      const parsedDefs: Array<{ lang: string; meaning: string }> = [];
      for (const [lang, meanings] of byLang.entries()) {
        parsedDefs.push({ lang, meaning: meanings.join("; ") });
      }

      if (!cleanNat || parsedDefs.length === 0) continue;
      const rawTags = colTag >= 0 ? unescapeTsvCell(parts[colTag]) : "";
      const cleanTags = rawTags
        ? rawTags
            .split(";")
            .map((t) => t.trim())
            .filter(Boolean)
        : [];

      const lesNum = Number.parseInt(les, 10) || 1;
      const {
        volume: targetVol,
        lesson: targetLesson,
        lessonId,
        createdVolume,
        createdLesson,
      } = this.ensureVolumeAndLesson(bundle, vol, lesNum);
      if (createdVolume) {
        deltaVolumesMap.set(targetVol.id, targetVol);
      }
      if (createdLesson) {
        deltaLessonsMap.set(targetLesson.id, targetLesson);
      }

      const existing = bundle.entries.find(
        (e) =>
          e.lemma_native.trim() === cleanNat &&
          (e.volume_id === targetVol.id || !vol),
      );

      if (existing) {
        const incomingDefs: EntryDefinition[] = parsedDefs.map((def) => ({
          lang: def.lang,
          meaning: def.meaning,
        }));
        if (
          this.mergeIntoExistingEntry(
            existing,
            incomingDefs,
            cleanTags,
            pos,
            gen,
            cleanNotes,
          )
        ) {
          deltaEntriesMap.set(existing.id, existing);
          mergedExistingMap.set(existing.id, this.toEntryPatch(existing));
          count++;
        }
      } else {
        const id = this.buildNextEntryId(
          bundle,
          lessonId,
          isDevGitSync,
          usedIds,
          lessonCounts,
        );
        const createdEntry: CorpusBundle["entries"][number] = {
          id,
          corpus_id: targetCorpusId,
          volume_id: targetVol.id,
          lesson_id: lessonId,
          lemma_native: cleanNat,
          lemma_translit: cleanTrn,
          pos: pos || undefined,
          gender: gen && gen !== "-" ? gen : undefined,
          definitions: parsedDefs.map((def, idx) => ({
            lang: def.lang,
            meaning: def.meaning,
            ...(idx === 0 && cleanNotes ? { notes: cleanNotes } : {}),
          })),
          tags: cleanTags,
        };
        bundle.entries.push(createdEntry);
        deltaEntriesMap.set(createdEntry.id, createdEntry);
        count++;
      }
    }

    await this.persistBundleMutation(
      isTauri,
      targetCorpusId,
      bundle,
      bundleIdx,
      bundleSnapshot,
      deltaVolumesMap,
      deltaLessonsMap,
      deltaEntriesMap,
      mergedExistingMap,
    );
    return count;
  }

  async exportSelectionTSV(
    corpusId: string,
    volumeIds?: string[],
    lessonIds?: string[],
  ): Promise<string> {
    await this.ensureInitialized();
    const bundle = await this.ensureTauriCorpusBundle(corpusId);
    if (!bundle) return "";

    let userNoteMap: Record<string, { userNote?: string }> = {};
    if (isTauriEnvironment()) {
      try {
        const { invoke } = await import("@tauri-apps/api/core");
        userNoteMap =
          await invoke<Record<string, { userNote?: string }>>(
            "export_study_state",
          );
      } catch {
        userNoteMap = {};
      }
    } else {
      for (const [key, val] of this.localStudyState.entries()) {
        if (val.userNote) {
          userNoteMap[key] = { userNote: val.userNote };
        }
      }
    }

    let entries = bundle.entries;
    if (volumeIds && volumeIds.length > 0) {
      entries = entries.filter((e) => volumeIds.includes(e.volume_id));
    }
    if (lessonIds && lessonIds.length > 0) {
      entries = entries.filter(
        (e) => e.lesson_id && lessonIds.includes(e.lesson_id),
      );
    }

    const lessonById = new Map(bundle.lessons.map((l) => [l.id, l] as const));
    const header = TSV_EXPORT_HEADER;
    const rows = entries.map((e) => {
      const les = e.lesson_id ? lessonById.get(e.lesson_id) : undefined;
      const lesNum = les
        ? les.lesson_number
        : e.lesson_id
          ? e.lesson_id.replace(/^.*_l0?/, "")
          : "1";
      return formatStandardTsvRow(e, lesNum, userNoteMap[e.id]?.userNote);
    });

    return [header, ...rows].join("\n");
  }

  async getCorpusBundleAsync(
    corpusId: string,
  ): Promise<CorpusBundle | undefined> {
    await this.ensureInitialized();
    return this.ensureTauriCorpusBundle(corpusId);
  }

  getEntryOverride(entryId: string): EntryPatch | undefined {
    return this.entryOverrides.get(entryId);
  }

  async getReviewDelta(
    corpusId: string,
    liveItems?: StudyCardItem[],
  ): Promise<ReviewDeltaDocument> {
    await this.ensureInitialized();
    const canonicalBundle = await loadCanonicalBundle(corpusId);
    const liveBundle = isTauriEnvironment()
      ? (canonicalBundle ?? (await this.ensureTauriCorpusBundle(corpusId)))
      : this.memoryBundles.find((b) => b.corpus.id === corpusId);
    const canonicalMap = new Map(
      (canonicalBundle?.entries ?? []).map((e) => [e.id, e]),
    );
    const changes: ReviewDeltaItem[] = [];

    if (!isTauriEnvironment()) {
      for (const entry of liveBundle?.entries ?? []) {
        const ov = this.entryOverrides.get(entry.id);
        if (!ov) continue;
        const base = canonicalMap.get(entry.id);
        const before = base ? toEntrySnapshot(base) : toEntrySnapshot(entry);
        const after = toEntrySnapshot(entry);
        const comment = ov.reviewer_comment?.trim() || undefined;
        if (!snapshotsEqual(before, after) || comment) {
          changes.push({
            id: entry.id,
            volume_id: entry.volume_id,
            lesson_id: entry.lesson_id ?? null,
            before,
            after,
            ...(comment ? { reviewer_comment: comment } : {}),
          });
        }
      }
    } else {
      const lemmaCounts = new Map<string, number>();
      for (const ce of canonicalBundle?.entries ?? []) {
        const k = ce.lemma_native.trim();
        lemmaCounts.set(k, (lemmaCounts.get(k) ?? 0) + 1);
      }
      for (const item of liveItems ?? []) {
        const base = canonicalMap.get(item.entry_id);
        if (!base) continue;
        if ((lemmaCounts.get(base.lemma_native.trim()) ?? 0) > 1) continue;
        const before = toEntrySnapshot(base);
        const after = toEntrySnapshot(item);
        if (!snapshotsEqual(before, after)) {
          changes.push({
            id: item.entry_id,
            volume_id: item.volume_id,
            lesson_id: item.lesson_id ?? null,
            before,
            after,
          });
        }
      }
    }

    return {
      schema: "alexis-review-delta-v1",
      corpus_id: corpusId,
      corpus_title:
        liveBundle?.corpus.title ?? canonicalBundle?.corpus.title ?? corpusId,
      exported_at: new Date().toISOString(),
      changes,
    };
  }

  async resetCorpusOverrides(corpusId: string): Promise<void> {
    await this.ensureInitialized();
    const canonicalBundle = await loadCanonicalBundle(corpusId);
    const liveBundle = this.memoryBundles.find((b) => b.corpus.id === corpusId);
    if (!liveBundle) return;

    const canonicalMap = new Map(
      (canonicalBundle?.entries ?? []).map((e) => [e.id, e]),
    );
    const idsToClear: string[] = [];

    for (let i = 0; i < liveBundle.entries.length; i++) {
      const entry = liveBundle.entries[i];
      if (this.entryOverrides.has(entry.id)) {
        idsToClear.push(entry.id);
        const base = canonicalMap.get(entry.id);
        if (base) {
          liveBundle.entries[i] = JSON.parse(JSON.stringify(base));
        }
      }
    }

    await this.clearEntryOverrides(idsToClear);
  }

  getLastBackupMeta(): LastBackupMeta | null {
    if (typeof localStorage === "undefined") return null;
    try {
      const raw = localStorage.getItem(LAST_BACKUP_STORAGE_KEY);
      if (!raw) return null;
      const parsed = JSON.parse(raw) as Partial<LastBackupMeta>;
      if (
        typeof parsed?.timestamp !== "string" ||
        typeof parsed?.filename !== "string"
      ) {
        return null;
      }
      return {
        timestamp: parsed.timestamp,
        filename: parsed.filename,
        studyEntriesCount: Number(parsed.studyEntriesCount) || 0,
        overridesCount: Number(parsed.overridesCount) || 0,
        customEntriesCount: Number(parsed.customEntriesCount) || 0,
      };
    } catch {
      return null;
    }
  }

  setLastBackupMeta(meta: LastBackupMeta): void {
    if (typeof localStorage === "undefined") return;
    try {
      localStorage.setItem(LAST_BACKUP_STORAGE_KEY, JSON.stringify(meta));
    } catch {
      // ignore storage quota restrictions
    }
  }

  async exportStudyBackup(): Promise<FullStudyBackupDocument> {
    const study_state: Record<string, StudyStateBackupEntry> = {};
    let entry_overrides: EntryPatch[] = [];
    let custom_corpora: CustomCorpusAddition[] = [];

    const canonicalBundles = await loadCanonicalBundles();

    if (isTauriEnvironment()) {
      const { invoke } = await import("@tauri-apps/api/core");
      const rawStates =
        await invoke<Record<string, StudyStateBackupEntry>>(
          "export_study_state",
        );
      for (const [key, val] of Object.entries(rawStates)) {
        study_state[key] = {
          box: val.box,
          interval: val.interval,
          successes: val.successes,
          nextDue: normalizeToIsoTimestamp(val.nextDue),
          ...(typeof val.reviewCount === "number"
            ? { reviewCount: val.reviewCount }
            : {}),
          ...(val.userNote ? { userNote: val.userNote } : {}),
        };
      }
      const sqliteBundles = await invoke<CorpusBundle[]>(
        "export_corpus_bundles",
      );
      const diffs = extractCorpusDiffs(
        sqliteBundles,
        undefined,
        canonicalBundles,
      );
      entry_overrides = diffs.entry_overrides;
      custom_corpora = diffs.custom_corpora;
    } else {
      await this.ensureInitialized();
      for (const [key, val] of this.localStudyState.entries()) {
        study_state[key] = {
          box: val.box,
          interval: val.interval,
          successes: val.successes,
          nextDue: normalizeToIsoTimestamp(val.nextDue),
          ...(val.userNote ? { userNote: val.userNote } : {}),
        };
      }
      const diffs = extractCorpusDiffs(
        this.memoryBundles,
        this.entryOverrides,
        canonicalBundles,
      );
      entry_overrides = diffs.entry_overrides;
      custom_corpora = diffs.custom_corpora;
    }

    const custom_dictionary_links = exportCustomDictionaryLinks();

    return {
      schema: "alexis-backup-v2",
      created_at: new Date().toISOString(),
      study_state,
      ...(entry_overrides.length > 0 ? { entry_overrides } : {}),
      ...(custom_corpora.length > 0 ? { custom_corpora } : {}),
      ...(Object.keys(custom_dictionary_links).length > 0
        ? { custom_dictionary_links }
        : {}),
    };
  }

  async inspectStudyBackup(rawPayload: unknown): Promise<BackupInspection> {
    if (!isPlainObject(rawPayload)) {
      throw new Error(
        msg(
          "Ungültiges Backup-Format (JSON-Objekt erwartet).",
          "Invalid backup format (JSON object expected).",
        ),
      );
    }

    const obj = rawPayload;
    if (obj.schema === "alexis-review-delta-v1") {
      throw new Error(
        msg(
          "Dies ist ein Gutachter-Delta, kein Lernstand-Backup. Bitte „📥 Delta prüfen“ in der Vokabelliste nutzen.",
          "This is a review delta file, not a study backup. Use “📥 Check Delta” in the vocabulary list.",
        ),
      );
    }

    if ("corpus" in obj && ("volumes" in obj || "entries" in obj)) {
      throw new Error(
        msg(
          "Dies ist eine Korpus-Datei, kein Lernstand-Backup. Bitte über „Korpus hochladen“ oder die Vokabelliste importieren.",
          "This is a corpus file, not a study backup. Please import it via the corpus or vocabulary view.",
        ),
      );
    }

    const isV2 = obj.schema === "alexis-backup-v2";
    if (!isV2 && obj.schema !== undefined) {
      throw new Error(
        msg(
          `Unbekanntes Backup-Schema: ${String(obj.schema)}.`,
          `Unknown backup schema: ${String(obj.schema)}.`,
        ),
      );
    }

    if (isV2 && !isPlainObject(obj.study_state)) {
      throw new Error(
        msg(
          "Ungültiges v2-Backup: 'study_state' fehlt oder ist ungültig.",
          "Invalid v2 backup: 'study_state' is missing or invalid.",
        ),
      );
    }

    const rawStudyState: Record<string, unknown> = isV2
      ? (obj.study_state as Record<string, unknown>)
      : obj;

    const studyEntries = Object.entries(rawStudyState);
    if (!isV2 && studyEntries.length === 0) {
      throw new Error(
        msg(
          "Die Backup-Datei enthält keine Lernstände.",
          "The backup file does not contain any study state.",
        ),
      );
    }

    const studyState: Record<string, StudyStateBackupEntry> = {};
    for (const [entryId, val] of studyEntries) {
      if (!entryId.trim() || !isPlainObject(val)) {
        throw new Error(
          msg(
            `Ungültiger Lernstand-Eintrag für ID '${entryId || "?"}'.`,
            `Invalid study-state entry for ID '${entryId || "?"}'.`,
          ),
        );
      }
      if (typeof val.box !== "number" || !Number.isFinite(val.box)) {
        throw new Error(
          msg(
            `Ungültiger Leitner-Status für ID '${entryId}': numerisches Feld 'box' fehlt.`,
            `Invalid Leitner status for ID '${entryId}': numeric 'box' field is missing.`,
          ),
        );
      }
      const box = Math.min(5, Math.max(1, Math.round(val.box)));
      const interval =
        typeof val.interval === "number" && Number.isFinite(val.interval)
          ? Math.max(1, Math.round(val.interval))
          : 1;
      const successes =
        typeof val.successes === "number" && Number.isFinite(val.successes)
          ? Math.max(0, Math.round(val.successes))
          : 0;
      const reviewCount =
        typeof val.reviewCount === "number" && Number.isFinite(val.reviewCount)
          ? Math.max(0, Math.round(val.reviewCount))
          : undefined;
      const nextDue = normalizeToIsoTimestamp(val.nextDue);
      const userNote =
        typeof val.userNote === "string" && val.userNote.trim()
          ? val.userNote.trim()
          : undefined;

      studyState[entryId] = {
        box,
        interval,
        successes,
        nextDue,
        ...(reviewCount !== undefined ? { reviewCount } : {}),
        ...(userNote ? { userNote } : {}),
      };
    }

    const entryOverrides: EntryPatch[] = [];
    if (isV2 && obj.entry_overrides !== undefined) {
      if (!Array.isArray(obj.entry_overrides)) {
        throw new Error(
          msg(
            "Ungültiges v2-Backup: 'entry_overrides' muss ein Array sein.",
            "Invalid v2 backup: 'entry_overrides' must be an array.",
          ),
        );
      }
      for (const patch of obj.entry_overrides) {
        if (
          !isPlainObject(patch) ||
          typeof patch.id !== "string" ||
          !patch.id.trim() ||
          typeof patch.lemma_native !== "string" ||
          typeof patch.lemma_translit !== "string"
        ) {
          throw new Error(
            msg(
              "Ungültiges v2-Backup: 'entry_overrides' enthält ungültige Einträge.",
              "Invalid v2 backup: 'entry_overrides' contains invalid entries.",
            ),
          );
        }
        entryOverrides.push(patch as EntryPatch);
      }
    }

    const customCorpora: CustomCorpusAddition[] = [];
    if (isV2 && obj.custom_corpora !== undefined) {
      if (!Array.isArray(obj.custom_corpora)) {
        throw new Error(
          msg(
            "Ungültiges v2-Backup: 'custom_corpora' muss ein Array sein.",
            "Invalid v2 backup: 'custom_corpora' must be an array.",
          ),
        );
      }
      for (const addition of obj.custom_corpora) {
        if (
          !isPlainObject(addition) ||
          typeof addition.corpus_id !== "string" ||
          !addition.corpus_id.trim()
        ) {
          throw new Error(
            msg(
              "Ungültiges v2-Backup: 'custom_corpora' ist beschädigt.",
              "Invalid v2 backup: 'custom_corpora' is malformed.",
            ),
          );
        }
        const volumes = addition.volumes ?? [];
        const lessons = addition.lessons ?? [];
        const entries = addition.entries ?? [];
        if (
          !Array.isArray(volumes) ||
          !Array.isArray(lessons) ||
          !Array.isArray(entries) ||
          volumes.some((v) => !isPlainObject(v) || typeof v.id !== "string") ||
          lessons.some((l) => !isPlainObject(l) || typeof l.id !== "string") ||
          entries.some(
            (e) =>
              !isPlainObject(e) ||
              typeof e.id !== "string" ||
              typeof e.lemma_native !== "string",
          )
        ) {
          throw new Error(
            msg(
              `Ungültiges v2-Backup: ungültige Struktur in custom_corpora ('${addition.corpus_id}').`,
              `Invalid v2 backup: invalid structure in custom_corpora ('${addition.corpus_id}').`,
            ),
          );
        }
        if (
          addition.corpus_meta !== undefined &&
          (!isPlainObject(addition.corpus_meta) ||
            typeof addition.corpus_meta.id !== "string" ||
            typeof addition.corpus_meta.title !== "string")
        ) {
          throw new Error(
            msg(
              `Ungültiges v2-Backup: ungültige Metadaten für '${addition.corpus_id}'.`,
              `Invalid v2 backup: invalid metadata for '${addition.corpus_id}'.`,
            ),
          );
        }
        customCorpora.push({
          corpus_id: addition.corpus_id,
          ...(addition.corpus_meta
            ? { corpus_meta: addition.corpus_meta as CorpusMeta }
            : {}),
          volumes: volumes as VolumeData[],
          lessons: lessons as LessonData[],
          entries: entries as CorpusBundle["entries"],
        });
      }
    }

    const customDictionaryLinks: CustomDictionaryLinksMap = {};
    if (isV2 && obj.custom_dictionary_links !== undefined) {
      if (!isPlainObject(obj.custom_dictionary_links)) {
        throw new Error(
          msg(
            "Ungültiges v2-Backup: 'custom_dictionary_links' muss ein Objekt sein.",
            "Invalid v2 backup: 'custom_dictionary_links' must be an object.",
          ),
        );
      }
      for (const [langCode, list] of Object.entries(
        obj.custom_dictionary_links,
      )) {
        const cleanLang = langCode.toLowerCase().trim();
        if (!cleanLang || !Array.isArray(list)) {
          throw new Error(
            msg(
              `Ungültiges v2-Backup: ungültige Wörterbuch-Links für '${langCode}'.`,
              `Invalid v2 backup: invalid dictionary links for '${langCode}'.`,
            ),
          );
        }
        customDictionaryLinks[cleanLang] =
          sanitizeDictionaryLinkTemplates(list);
      }
    }

    await this.ensureInitialized();
    const knownEntryIds = new Set<string>();
    if (isTauriEnvironment()) {
      const { invoke } = await import("@tauri-apps/api/core");
      const sqliteBundles = await invoke<CorpusBundle[]>(
        "export_corpus_bundles",
      );
      for (const b of sqliteBundles) {
        for (const e of b.entries) knownEntryIds.add(e.id);
      }
    } else {
      for (const b of this.memoryBundles) {
        for (const e of b.entries) knownEntryIds.add(e.id);
      }
    }
    let customEntriesCount = 0;
    for (const c of customCorpora) {
      for (const e of c.entries) {
        if (!knownEntryIds.has(e.id)) {
          knownEntryIds.add(e.id);
          customEntriesCount++;
        }
      }
    }

    const totalStudyCount = Object.keys(studyState).length;
    let applicableStudyCount = 0;
    for (const entryId of Object.keys(studyState)) {
      if (knownEntryIds.has(entryId)) applicableStudyCount++;
    }

    return {
      schemaVersion: isV2 ? "v2" : "v1",
      createdAt: typeof obj.created_at === "string" ? obj.created_at : null,
      totalStudyCount,
      applicableStudyCount,
      skippedStudyCount: totalStudyCount - applicableStudyCount,
      overridesCount: entryOverrides.length,
      customCorporaCount: customCorpora.length,
      customEntriesCount,
      studyState,
      entryOverrides,
      customCorpora,
      customDictionaryLinks,
    };
  }

  async importStudyBackup(rawPayload: unknown): Promise<{
    restoredStudyCount: number;
    restoredOverridesCount: number;
    restoredCustomEntriesCount: number;
  }> {
    const inspected = await this.inspectStudyBackup(rawPayload);
    const isTauri = isTauriEnvironment();

    let restoredCustomEntriesCount = 0;
    let restoredOverridesCount = 0;

    // 1. Restore custom corpora / custom TSV entries (delta-only so canonical overrides stay untouched)
    const tauriBundleMap = isTauri
      ? new Map(
          (
            await (
              await import("@tauri-apps/api/core")
            ).invoke<CorpusBundle[]>("export_corpus_bundles")
          ).map((b) => [b.corpus.id, b] as const),
        )
      : null;

    for (const addition of inspected.customCorpora) {
      let bundle = isTauri
        ? tauriBundleMap?.get(addition.corpus_id)
        : this.memoryBundles.find((b) => b.corpus.id === addition.corpus_id);
      let isNewCorpus = false;
      if (!bundle && addition.corpus_meta) {
        bundle = {
          corpus: addition.corpus_meta,
          volumes: [],
          lessons: [],
          entries: [],
        };
        if (isTauri) {
          tauriBundleMap?.set(addition.corpus_id, bundle);
        } else {
          this.memoryBundles.push(bundle);
        }
        isNewCorpus = true;
      }
      if (!bundle) continue;
      const bundleSnapshot =
        !isTauri && !isNewCorpus ? cloneBundle(bundle) : null;

      const deltaVolumes: VolumeData[] = [];
      const volIds = new Set(bundle.volumes.map((v) => v.id));
      for (const v of addition.volumes) {
        if (!volIds.has(v.id)) {
          bundle.volumes.push(v);
          volIds.add(v.id);
          deltaVolumes.push(v);
        }
      }

      const deltaLessons: LessonData[] = [];
      const lesIds = new Set(bundle.lessons.map((l) => l.id));
      for (const l of addition.lessons) {
        if (!lesIds.has(l.id)) {
          bundle.lessons.push(l);
          lesIds.add(l.id);
          deltaLessons.push(l);
        }
      }

      const deltaEntries: CorpusBundle["entries"] = [];
      const entryIds = new Set(bundle.entries.map((e) => e.id));
      for (const entry of addition.entries) {
        if (!entryIds.has(entry.id)) {
          bundle.entries.push(entry);
          entryIds.add(entry.id);
          deltaEntries.push(entry);
          restoredCustomEntriesCount++;
        }
      }

      if (
        isNewCorpus ||
        deltaVolumes.length > 0 ||
        deltaLessons.length > 0 ||
        deltaEntries.length > 0
      ) {
        try {
          if (isTauri) {
            const { invoke } = await import("@tauri-apps/api/core");
            const deltaBundle: CorpusBundle = {
              corpus: addition.corpus_meta ?? bundle.corpus,
              volumes: deltaVolumes,
              lessons: deltaLessons,
              entries: deltaEntries,
            };
            await invoke("import_corpus_bundle", { bundle: deltaBundle });
          } else {
            await this.persistCorpusBundle(bundle.corpus.id, bundle);
          }
        } catch (err) {
          if (!isTauri) {
            if (isNewCorpus) {
              this.memoryBundles.pop();
            } else if (bundleSnapshot) {
              Object.assign(bundle, bundleSnapshot);
            }
          }
          throw err;
        }
      }
    }

    // 2. Restore entry overrides
    if (inspected.entryOverrides.length > 0) {
      if (isTauri) {
        const { invoke } = await import("@tauri-apps/api/core");
        restoredOverridesCount = await invoke<number>("update_corpus_entries", {
          patches: inspected.entryOverrides,
        });
      } else {
        const patchMap = new Map(
          inspected.entryOverrides.map((p) => [p.id, p]),
        );
        for (const bundle of this.memoryBundles) {
          for (const entry of bundle.entries) {
            const p = patchMap.get(entry.id);
            if (p) {
              applyPatchToEntry(entry, p);
              restoredOverridesCount++;
            }
          }
        }
        await this.persistEntryOverrides(inspected.entryOverrides);
      }
    }

    // 3. Restore Leitner study state & user notes
    let restoredStudyCount = 0;
    if (Object.keys(inspected.studyState).length > 0) {
      if (isTauriEnvironment()) {
        const { invoke } = await import("@tauri-apps/api/core");
        restoredStudyCount = await invoke<number>("import_study_state", {
          states: inspected.studyState,
        });
      } else {
        const validEntryIds = new Set(
          this.memoryBundles.flatMap((b) => b.entries.map((e) => e.id)),
        );
        for (const [entryId, state] of Object.entries(inspected.studyState)) {
          if (!validEntryIds.has(entryId)) continue;
          const existing = this.localStudyState.get(entryId);
          const mergedNote = state.userNote ?? existing?.userNote;
          await this.persistStudyState(entryId, {
            box: state.box,
            interval: state.interval,
            successes: state.successes,
            nextDue: normalizeToIsoTimestamp(state.nextDue),
            ...(mergedNote ? { userNote: mergedNote } : {}),
          });
          restoredStudyCount++;
        }
      }
    }

    // 4. Restore custom dictionary link overrides
    if (Object.keys(inspected.customDictionaryLinks).length > 0) {
      importCustomDictionaryLinks(inspected.customDictionaryLinks);
    }

    return {
      restoredStudyCount,
      restoredOverridesCount,
      restoredCustomEntriesCount,
    };
  }
}

export const TSV_EXPORT_HEADER = LOOKUP_TSV_TEMPLATE_HEADER;

export { formatTsvCell, sanitizeTsvField, unescapeTsvCell };

export function formatDefinitionsForTsvLang(
  definitions: EntryDefinition[],
  targetLang: string,
): string {
  const langNorm = targetLang.toLowerCase().trim();
  return definitions
    .filter((d) => (d.lang || "de").toLowerCase().trim() === langNorm)
    .map((d) => sanitizeTsvField(d.meaning))
    .filter(Boolean)
    .join("; ");
}

export function formatStandardTsvRow(
  entry: {
    volume_id: string;
    lesson_id?: string | null;
    lemma_native: string;
    lemma_translit: string;
    pos?: string | null;
    gender?: string | null;
    definitions: EntryDefinition[];
    tags?: string[];
  },
  lessonNumber: string | number,
  userNote?: string | null,
): string {
  const meanDe = formatDefinitionsForTsvLang(entry.definitions, "de");
  const meanEn = formatDefinitionsForTsvLang(entry.definitions, "en");
  const tags = (entry.tags || [])
    .map((t) => sanitizeTsvField(t))
    .filter(Boolean)
    .join(";");
  const notes = formatCombinedNotes(entry.definitions, userNote);
  return [
    entry.volume_id,
    String(lessonNumber),
    entry.lemma_native,
    entry.lemma_translit,
    entry.pos || "",
    entry.gender || "-",
    meanDe,
    meanEn,
    tags,
    notes,
  ]
    .map((cell) => formatTsvCell(cell))
    .join("\t");
}

export function formatCombinedNotes(
  definitions: EntryDefinition[],
  userNote?: string | null,
): string {
  const parts: string[] = [];
  for (const d of definitions) {
    const clean = sanitizeTsvField(d.notes);
    if (clean && !parts.includes(clean)) {
      parts.push(clean);
    }
  }
  const cleanUser = sanitizeTsvField(userNote);
  if (cleanUser && !parts.includes(cleanUser)) {
    parts.push(cleanUser);
  }
  return parts.join(" · ");
}

export function downloadBlob(
  content: BlobPart,
  filename: string,
  mimeType: string,
) {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function downloadTSV(content: string, filename: string) {
  downloadBlob(
    content,
    filename.endsWith(".tsv") ? filename : `${filename}.tsv`,
    "text/tab-separated-values;charset=utf-8",
  );
}

export const storage = new StorageService();
