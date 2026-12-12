import type { EntryDefinition } from "../types";

export type MetadataLocale = "de" | "en";

const CORPUS_TITLE_EN: Record<string, string> = {
  "hi-core": "Hindi — Core & Intermediate Vocabulary",
  "payer-sanskrit": "Sanskrit Course — Alois Payer",
  "grc-core": "Ancient Greek — Core & Intermediate Vocabulary",
};

const CORPUS_DESCRIPTION_EN: Record<string, string> = {
  "hi-core":
    "Textbook-neutral Hindi vocabulary: thematic foundation (Vol. 1) and frequency-based progression (Vols. 2–3) from open sources (DE/EN).",
  "payer-sanskrit":
    "Systematic Sanskrit course by Prof. Alois Payer (Lessons 1–61), consolidated from glossary and word lists.",
  "grc-core":
    "Textbook-neutral Ancient Greek frequency vocabulary (DCC Core Top 500 + Nabu/GLAUx frequency progression, bilingual DE/EN).",
};

const CORPUS_LICENSE_EN: Record<string, string> = {
  "Persönliche Erlaubnis (nicht-kommerziell)":
    "Personal permission (non-commercial)",
};

const CORPUS_ATTRIBUTION_EN: Record<string, string> = {
  "payer-sanskrit":
    "Prof. Alois Payer & Simone Dünneisen (payer.de) — used with personal permission exclusively for non-commercial educational use in Alexis.",
};

const VOLUME_TITLE_EN: Record<string, string> = {
  payer_vol1: "Foundation Course (Lessons 1–20)",
  payer_vol2: "Intermediate Course (Lessons 21–40)",
  payer_vol3: "Advanced Course (Lessons 41–61)",
  hi_core_v1: "Thematic Core Vocabulary",
  hi_core_v2: "Frequency Progression I",
  hi_core_v3: "Frequency Progression II",
  grc_core_v1: "Core Vocabulary (Top 500)",
  grc_core_v2: "Intermediate Vocabulary I (501–1500)",
  grc_core_v3: "Intermediate Vocabulary II (1501–2500)",
};

const VOLUME_LEVEL_EN: Record<string, string> = {
  Grundstufe: "Beginner",
  Mittelstufe: "Intermediate",
  Aufbaustufe: "Upper Intermediate",
  Oberstufe: "Advanced",
};

const LESSON_TITLE_EN: Record<string, string> = {
  "Pronomen, Fragewörter & Konjunktionen":
    "Pronouns, Question Words & Conjunctions",
  "Zahlen, Zeit & Masse": "Numbers, Time & Quantities",
  Kernverben: "Core Verbs",
  "Mensch, Familie & Körper": "People, Family & Body",
  "Alltag, Natur & Orte": "Everyday Life, Nature & Places",
  "Eigenschaften & Postpositionen": "Qualities & Postpositions",
};

/**
 * Selects definitions matching the active UI locale and falls back to all
 * available definitions when no entry exists in that language.
 */
export function getLocalizedDefinitions(
  definitions: EntryDefinition[] | undefined | null,
  locale: MetadataLocale = "de",
): EntryDefinition[] {
  if (!Array.isArray(definitions) || definitions.length === 0) return [];
  const matching = definitions.filter(
    (d) => (d.lang || "").toLowerCase().trim() === locale,
  );
  return matching.length > 0 ? matching : definitions;
}

export function localizeCorpusTitle(
  corpus: { id: string; title: string },
  locale: MetadataLocale = "de",
): string {
  if (locale !== "en") return corpus.title;
  return CORPUS_TITLE_EN[corpus.id] ?? corpus.title;
}

export function localizeCorpusDescription(
  corpus: { id: string; description?: string | null },
  locale: MetadataLocale = "de",
): string {
  if (locale !== "en") return corpus.description ?? "";
  return CORPUS_DESCRIPTION_EN[corpus.id] ?? corpus.description ?? "";
}

export function localizeCorpusLicense(
  corpus: { license?: string | null },
  locale: MetadataLocale = "de",
): string {
  const raw = corpus.license ?? "";
  if (!raw || locale !== "en") return raw;
  return CORPUS_LICENSE_EN[raw] ?? raw;
}

export function localizeCorpusAttribution(
  corpus: { id: string; source_attribution?: string | null },
  locale: MetadataLocale = "de",
): string {
  const raw = corpus.source_attribution ?? "";
  if (locale !== "en") return raw;
  return CORPUS_ATTRIBUTION_EN[corpus.id] ?? raw;
}

export function localizeVolumeTitle(
  volume: { id: string; title: string },
  locale: MetadataLocale = "de",
): string {
  if (locale !== "en") return volume.title;
  const known = VOLUME_TITLE_EN[volume.id];
  if (known) return known;

  const clean = volume.title.trim();
  const bandMatch = clean.match(/^Band\s+(\d+)$/i);
  if (bandMatch) return `Volume ${bandMatch[1]}`;
  if (/^Grundkurs$/i.test(clean)) return "Foundation Course";
  if (/^Aufbaukurs$/i.test(clean)) return "Intermediate Course";
  if (/^Vertiefung$/i.test(clean)) return "Advanced Course";
  return volume.title;
}

export function localizeVolumeLevel(
  level?: string | null,
  locale: MetadataLocale = "de",
): string {
  if (!level) return "";
  if (locale !== "en") return level;

  const clean = level.trim();
  if (clean in VOLUME_LEVEL_EN) {
    return VOLUME_LEVEL_EN[clean];
  }

  const freqMatch = clean.match(/^Frequenz\s+(.+)$/i);
  if (freqMatch) {
    return `Frequency ${freqMatch[1]}`;
  }

  const pluralMatch = clean.match(/^Lektionen\s+(.+)$/i);
  if (pluralMatch) {
    return `Lessons ${pluralMatch[1]}`;
  }

  const singleOrRangeMatch = clean.match(/^Lektion\s+(.+)$/i);
  if (singleOrRangeMatch) {
    const rest = singleOrRangeMatch[1];
    return /[-–]/.test(rest) ? `Lessons ${rest}` : `Lesson ${rest}`;
  }

  return level;
}

export function localizeLessonTitle(
  title?: string | null,
  locale: MetadataLocale = "de",
): string {
  if (!title) return "";
  if (locale !== "en") return title;
  const clean = title.trim();
  if (clean in LESSON_TITLE_EN) {
    return LESSON_TITLE_EN[clean];
  }
  const rankMatch = clean.match(/^Ränge\s+(.+)$/i);
  if (rankMatch) {
    return `Ranks ${rankMatch[1]}`;
  }
  const freqBlockMatch = clean.match(/^Frequenzblock\s+(.+)$/i);
  if (freqBlockMatch) {
    return `Frequency Block ${freqBlockMatch[1]}`;
  }
  const match = clean.match(/^Lektion\s+(.+)$/i);
  if (match) {
    return `Lesson ${match[1]}`;
  }
  return title;
}
