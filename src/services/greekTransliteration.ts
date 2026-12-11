const GREEK_CHAR_RE = /[\u0370-\u03FF\u1F00-\u1FFF]/u;

const BETA_TO_GREEK_LOWER: Record<string, string> = {
  a: "α",
  b: "β",
  g: "γ",
  d: "δ",
  e: "ε",
  z: "ζ",
  h: "η",
  q: "θ",
  i: "ι",
  k: "κ",
  l: "λ",
  m: "μ",
  n: "ν",
  c: "ξ",
  o: "ο",
  p: "π",
  r: "ρ",
  s: "σ",
  j: "ς",
  t: "τ",
  u: "υ",
  f: "φ",
  x: "χ",
  y: "ψ",
  w: "ω",
};

const BETA_TO_GREEK_UPPER: Record<string, string> = {
  a: "Α",
  b: "Β",
  g: "Γ",
  d: "Δ",
  e: "Ε",
  z: "Ζ",
  h: "Η",
  q: "Θ",
  i: "Ι",
  k: "Κ",
  l: "Λ",
  m: "Μ",
  n: "Ν",
  c: "Ξ",
  o: "Ο",
  p: "Π",
  r: "Ρ",
  s: "Σ",
  j: "Σ",
  t: "Τ",
  u: "Υ",
  f: "Φ",
  x: "Χ",
  y: "Ψ",
  w: "Ω",
};

const GREEK_BASE_TO_BETA: Record<string, { beta: string; upper: boolean }> = {
  α: { beta: "a", upper: false },
  β: { beta: "b", upper: false },
  γ: { beta: "g", upper: false },
  δ: { beta: "d", upper: false },
  ε: { beta: "e", upper: false },
  ζ: { beta: "z", upper: false },
  η: { beta: "h", upper: false },
  θ: { beta: "q", upper: false },
  ι: { beta: "i", upper: false },
  κ: { beta: "k", upper: false },
  λ: { beta: "l", upper: false },
  μ: { beta: "m", upper: false },
  ν: { beta: "n", upper: false },
  ξ: { beta: "c", upper: false },
  ο: { beta: "o", upper: false },
  π: { beta: "p", upper: false },
  ρ: { beta: "r", upper: false },
  σ: { beta: "s", upper: false },
  ς: { beta: "s", upper: false },
  τ: { beta: "t", upper: false },
  υ: { beta: "u", upper: false },
  φ: { beta: "f", upper: false },
  χ: { beta: "x", upper: false },
  ψ: { beta: "y", upper: false },
  ω: { beta: "w", upper: false },
  Α: { beta: "a", upper: true },
  Β: { beta: "b", upper: true },
  Γ: { beta: "g", upper: true },
  Δ: { beta: "d", upper: true },
  Ε: { beta: "e", upper: true },
  Ζ: { beta: "z", upper: true },
  Η: { beta: "h", upper: true },
  Θ: { beta: "q", upper: true },
  Ι: { beta: "i", upper: true },
  Κ: { beta: "k", upper: true },
  Λ: { beta: "l", upper: true },
  Μ: { beta: "m", upper: true },
  Ν: { beta: "n", upper: true },
  Ξ: { beta: "c", upper: true },
  Ο: { beta: "o", upper: true },
  Π: { beta: "p", upper: true },
  Ρ: { beta: "r", upper: true },
  Σ: { beta: "s", upper: true },
  Τ: { beta: "t", upper: true },
  Υ: { beta: "u", upper: true },
  Φ: { beta: "f", upper: true },
  Χ: { beta: "x", upper: true },
  Ψ: { beta: "y", upper: true },
  Ω: { beta: "w", upper: true },
};

const COMBINING_DIACRITIC_RE = /\p{Mn}/u;
const BETA_MODIFIERS = new Set([")", "(", "/", "\\", "=", "|", "+"]);

export function containsGreek(text: string): boolean {
  return GREEK_CHAR_RE.test(text);
}

/**
 * Normalizes Greek text for diacritic-insensitive search and matching
 * (strips breathings, accents, diaeresis, iota subscript; folds final sigma -> σ).
 */
export function stripGreekDiacritics(text: string): string {
  return text
    .normalize("NFD")
    .replace(/\p{Mn}/gu, "")
    .toLowerCase()
    .replace(/ς/g, "σ");
}

function isBetaModifierChar(ch: string): boolean {
  return BETA_MODIFIERS.has(ch);
}

/**
 * Converts Perseus/TLG Beta Code (e.g. `lo/gos`, `a)nh/r`, `*a)qh/nh`, `tw=|`)
 * to NFC polytonic Greek with automatic final sigma (`ς`) at word boundaries.
 */
export function betaCodeToGreek(input: string): string {
  if (!input) return "";

  const out: string[] = [];
  let i = 0;

  while (i < input.length) {
    const ch = input[i];

    // Check optional '*' uppercase prefix; TLG allows diacritics either before
    // the letter (`*)A`, `*(/A`) or after the letter (`*a)/`, `a)/`).
    let isUpper = false;
    let diaeresis = "";
    let breathing = "";
    let accent = "";
    let iotaSub = "";

    const collectModifier = (mod: string) => {
      if (mod === "+") diaeresis = "\u0308";
      else if (mod === ")") breathing = "\u0313";
      else if (mod === "(") breathing = "\u0314";
      else if (mod === "/") accent = "\u0301";
      else if (mod === "\\") accent = "\u0300";
      else if (mod === "=") accent = "\u0342";
      else if (mod === "|") iotaSub = "\u0345";
    };

    if (ch === "*") {
      let j = i + 1;
      while (j < input.length && isBetaModifierChar(input[j])) {
        collectModifier(input[j]);
        j += 1;
      }
      const letterKey = (input[j] ?? "").toLowerCase();
      if (j < input.length && letterKey in BETA_TO_GREEK_UPPER) {
        isUpper = true;
        i = j;
      } else {
        out.push(ch);
        i += 1;
        continue;
      }
    }

    const lowerKey = input[i].toLowerCase();
    const base = isUpper
      ? BETA_TO_GREEK_UPPER[lowerKey]
      : BETA_TO_GREEK_LOWER[lowerKey];

    if (!base) {
      out.push(input[i]);
      i += 1;
      continue;
    }

    i += 1;
    while (i < input.length && isBetaModifierChar(input[i])) {
      collectModifier(input[i]);
      i += 1;
    }

    // Canonical NFD order so normalize("NFC") composes U+1F00..U+1FFF cleanly:
    // base + diaeresis + breathing + accent + iota subscript.
    out.push(base + diaeresis + breathing + accent + iotaSub);
  }

  // Convert medial σ to final ς when not followed by another Greek letter
  // (ignoring combining diacritics on σ).
  const rawNfc = out.join("").normalize("NFC");
  return rawNfc.replace(/σ(?!\p{Mn}*[\u0370-\u03FF\u1F00-\u1FFF])/gu, "ς");
}

/**
 * Converts polytonic or monotonic Greek to Perseus/TLG Beta Code
 * (e.g. `λόγος` -> `lo/gos`, `Ἀθήνη` -> `*a)qh/nh`).
 */
export function greekToBetaCode(input: string): string {
  if (!input) return "";
  const nfd = input.normalize("NFD");
  const out: string[] = [];
  let i = 0;

  while (i < nfd.length) {
    const ch = nfd[i];
    const mapped = GREEK_BASE_TO_BETA[ch];
    if (!mapped) {
      out.push(ch);
      i += 1;
      continue;
    }

    let breathing = "";
    let accent = "";
    let diaeresis = "";
    let iotaSub = "";
    i += 1;

    while (i < nfd.length && COMBINING_DIACRITIC_RE.test(nfd[i])) {
      const m = nfd[i];
      if (m === "\u0313") breathing = ")";
      else if (m === "\u0314") breathing = "(";
      else if (m === "\u0301") accent = "/";
      else if (m === "\u0300") accent = "\\";
      else if (m === "\u0342" || m === "\u0302") accent = "=";
      else if (m === "\u0308") diaeresis = "+";
      else if (m === "\u0345") iotaSub = "|";
      i += 1;
    }

    const prefix = mapped.upper ? "*" : "";
    out.push(
      `${prefix}${mapped.beta}${diaeresis}${breathing}${accent}${iotaSub}`,
    );
  }

  return out.join("");
}

const GREEK_TRANSLIT_MAP: Record<string, string> = {
  α: "a",
  β: "b",
  γ: "g",
  δ: "d",
  ε: "e",
  ζ: "z",
  η: "ē",
  θ: "th",
  ι: "i",
  κ: "k",
  λ: "l",
  μ: "m",
  ν: "n",
  ξ: "x",
  ο: "o",
  π: "p",
  ρ: "r",
  σ: "s",
  ς: "s",
  τ: "t",
  υ: "y",
  φ: "ph",
  χ: "ch",
  ψ: "ps",
  ω: "ō",
};

const NASAL_GAMMA_FOLLOWERS = new Set(["γ", "κ", "ξ", "χ"]);
const U_DIPHTHONG_FIRST = new Set(["α", "ε", "η", "ο"]);
const VOWELS = new Set(["α", "ε", "η", "ι", "ο", "υ", "ω"]);

interface GreekGrapheme {
  raw: string;
  baseLower: string;
  isUpper: boolean;
  isGreek: boolean;
  rough: boolean;
  accent: string; // \u0301 | \u0300 | \u0302 | ""
  diaeresis: boolean;
  iotaSub: boolean;
}

function segmentGreekGraphemes(input: string): GreekGrapheme[] {
  const nfd = input.normalize("NFD");
  const result: GreekGrapheme[] = [];
  let i = 0;

  while (i < nfd.length) {
    const ch = nfd[i];
    const baseLower = ch.toLowerCase();
    const isGreek = baseLower in GREEK_TRANSLIT_MAP;
    const isUpper = isGreek && ch !== baseLower;
    let rough = false;
    let accent = "";
    let diaeresis = false;
    let iotaSub = false;
    let raw = ch;
    i += 1;

    while (i < nfd.length && COMBINING_DIACRITIC_RE.test(nfd[i])) {
      const m = nfd[i];
      raw += m;
      if (m === "\u0314") rough = true;
      else if (m === "\u0301") accent = "\u0301";
      else if (m === "\u0300") accent = "\u0300";
      else if (m === "\u0342" || m === "\u0302") accent = "\u0302";
      else if (m === "\u0308") diaeresis = true;
      else if (m === "\u0345") iotaSub = true;
      i += 1;
    }

    result.push({
      raw,
      baseLower,
      isUpper,
      isGreek,
      rough,
      accent,
      diaeresis,
      iotaSub,
    });
  }

  return result;
}

/**
 * Converts Ancient Greek (polytonic or monotonic) into academic Latin
 * transliteration (e.g. `λόγος` -> `lógos`, `ἄνθρωπος` -> `ánthrōpos`,
 * `ψυχή` -> `psychḗ`, `ῥυθμός` -> `rhythmós`, `ἅμα` -> `háma`).
 */
export function greekToLatinTranslit(input: string): string {
  if (!input) return "";
  const graphemes = segmentGreekGraphemes(input);
  const out: string[] = [];

  for (let i = 0; i < graphemes.length; i += 1) {
    const g = graphemes[i];
    if (!g.isGreek) {
      out.push(g.raw);
      continue;
    }

    const prev = i > 0 ? graphemes[i - 1] : null;
    const next = i + 1 < graphemes.length ? graphemes[i + 1] : null;

    let latin = GREEK_TRANSLIT_MAP[g.baseLower] ?? g.raw;

    // γ before velar (γ, κ, ξ, χ) -> n
    if (
      g.baseLower === "γ" &&
      next?.isGreek &&
      NASAL_GAMMA_FOLLOWERS.has(next.baseLower)
    ) {
      latin = "n";
    }

    // υ without diaeresis after α, ε, η, ο forms a diphthong -> u
    if (
      g.baseLower === "υ" &&
      !g.diaeresis &&
      prev?.isGreek &&
      U_DIPHTHONG_FIRST.has(prev.baseLower)
    ) {
      latin = "u";
    }

    // Add accent (normalize ē/ō + accent carefully; circumflex over long vowel uses ^)
    if (g.accent) {
      latin = latin + g.accent;
    }
    if (g.iotaSub) {
      latin = `${latin}i`;
    }

    // Apply capitalization
    let token = g.isUpper
      ? latin.charAt(0).toUpperCase() + latin.slice(1)
      : latin;

    // Rough breathing handling
    if (g.rough) {
      if (g.baseLower === "ρ") {
        token = g.isUpper ? "Rh" : "rh";
      } else if (
        prev?.isGreek &&
        VOWELS.has(prev.baseLower) &&
        (!prev.isUpper || out.length > 0)
      ) {
        // Rough breathing written on the second vowel of a diphthong (e.g. αἵρεσις, οἶκος -> h at start)
        const insertAt = Math.max(0, out.length - 1);
        const prevToken = out[insertAt] ?? "";
        const startsUpper = prev.isUpper;
        const loweredPrev = startsUpper
          ? prevToken.charAt(0).toLowerCase() + prevToken.slice(1)
          : prevToken;
        out[insertAt] = `${startsUpper ? "H" : "h"}${loweredPrev}`;
      } else {
        const startsUpper = g.isUpper;
        const lowered = startsUpper
          ? token.charAt(0).toLowerCase() + token.slice(1)
          : token;
        token = `${startsUpper ? "H" : "h"}${lowered}`;
      }
    }

    out.push(token);
  }

  return out.join("").normalize("NFC");
}
