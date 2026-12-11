export type MetadataLocale = "de" | "en";

const CORPUS_TITLE_EN: Record<string, string> = {
  "hindi-bolo": "Hindi bolo!",
  "payer-sanskrit": "Sanskrit Course — Alois Payer",
  kantharos_grc: "Kantharos (Ancient Greek)",
};

const CORPUS_DESCRIPTION_EN: Record<string, string> = {
  "hindi-bolo": "Course in modern colloquial Hindi in three volumes.",
  "payer-sanskrit":
    "Systematic Sanskrit course by Prof. Alois Payer (Lessons 1–61), consolidated from glossary and word lists.",
  kantharos_grc:
    "Ancient Greek course (Kantharos) — starter corpus, expandable via TSV or single-word editor.",
};

const VOLUME_TITLE_EN: Record<string, string> = {
  payer_vol1: "Foundation Course (Lessons 1–20)",
  payer_vol2: "Intermediate Course (Lessons 21–40)",
  payer_vol3: "Advanced Course (Lessons 41–61)",
  kantharos_grc_b1: "Kantharos Foundation Course",
};

const VOLUME_LEVEL_EN: Record<string, string> = {
  Grundstufe: "Beginner",
  Mittelstufe: "Intermediate",
  Oberstufe: "Advanced",
};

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
  const match = title.trim().match(/^Lektion\s+(.+)$/i);
  if (match) {
    return `Lesson ${match[1]}`;
  }
  return title;
}
