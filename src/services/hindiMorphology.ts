import { type UiLocale, getUiLocale } from "../i18n";

export interface NounDeclensionRow {
  kasus: string;
  kasusHelp: string;
  sgNative: string;
  sgTranslit: string;
  plNative: string;
  plTranslit: string;
}

export interface HindiNounDeclension {
  declensionType: string;
  ruleExplanation: string;
  rows: NounDeclensionRow[];
  postpositionNote: string;
}

export interface HindiVerbParadigm {
  isTransitive: boolean;
  neBadge: string;
  neBadgeClass: "badge-transitive" | "badge-intransitive" | "badge-special";
  neExplanation: string;
  rootNative: string;
  rootTranslit: string;
  perfNative: string;
  perfTranslit: string;
  habitNative: string;
  habitTranslit: string;
  futNative: string;
  futTranslit: string;
  impNative: string;
  impTranslit: string;
}

/**
 * Returns a 3-case noun declension paradigm (Direktus, Obliquus, Vokativ)
 * for Hindi nouns based on gender and stem ending.
 */
export function getHindiNounDeclension(
  native: string,
  translit: string,
  genderInput?: string,
  locale: UiLocale = getUiLocale(),
): HindiNounDeclension {
  const isEn = locale === "en";
  const cases = isEn
    ? {
        dir: { name: "Direct", help: "Unmarked subject" },
        obl: {
          name: "Oblique",
          help: "Before postpositions [+ ko, se, meṃ...]",
        },
        voc: { name: "Vocative", help: "Direct address" },
      }
    : {
        dir: { name: "Direktus", help: "Unmarkiertes Subjekt" },
        obl: {
          name: "Obliquus",
          help: "Vor Postpositionen [+ ko, se, meṃ...]",
        },
        voc: { name: "Vokativ", help: "Anrede" },
      };

  const g = (genderInput || "m").toLowerCase();
  const isFem = g === "f" || g === "fem" || g.includes("fem");

  const cleanNative = native.trim();
  const cleanTranslit = translit.trim();

  const endsWithAaNative =
    cleanNative.endsWith("ा") || cleanNative.endsWith("आ");
  const endsWithAaTranslit =
    cleanTranslit.endsWith("ā") ||
    cleanTranslit.endsWith("aa") ||
    cleanTranslit.endsWith("a");

  const endsWithIiNative =
    cleanNative.endsWith("ी") || cleanNative.endsWith("ई");
  const endsWithIiTranslit =
    cleanTranslit.endsWith("ī") ||
    cleanTranslit.endsWith("ee") ||
    cleanTranslit.endsWith("i");

  const endsWithIyaNative = cleanNative.endsWith("िया");
  const endsWithIyaTranslit = cleanTranslit.endsWith("iyā");

  const endsWithUuNative = cleanNative.endsWith("ू") || cleanNative.endsWith("ु");
  const endsWithUuTranslit =
    cleanTranslit.endsWith("ū") ||
    cleanTranslit.endsWith("u") ||
    cleanTranslit.endsWith("oo");

  const postpositionNote = isEn
    ? "The oblique case is mandatory before all postpositions: को (ko), से (se), में (meṃ), पर (par), का/के/की (kā/ke/kī), ने (ne), लिए (lie)."
    : "Der Obliquus wird zwingend vor allen Postpositionen verwendet: को (ko), से (se), में (meṃ), पर (par), का/के/की (kā/ke/kī), ने (ne), लिए (lie).";

  // Invariable family terms on -ā that do not decline in Sg. Obl.
  const familyAaExceptions = [
    "पिता",
    "राजा",
    "चाचा",
    "दादा",
    "नाना",
    "मामा",
    "योद्धा",
    "नेता",
  ];
  const isFamilyException = familyAaExceptions.includes(cleanNative);

  if (!isFem) {
    // MASCULINE

    // 1. Marked masculine on -ā (Typ लड़का)
    if ((endsWithAaNative || endsWithAaTranslit) && !isFamilyException) {
      const stemN = endsWithAaNative ? cleanNative.slice(0, -1) : cleanNative;
      const stemT = cleanTranslit.replace(/[āa]$/, "");

      return {
        declensionType: isEn
          ? "Marked masculine in -ā (लड़का type)"
          : "Maskulinum markiert auf -ā (लड़का-Typ)",
        ruleExplanation: isEn
          ? "Ending -ā shifts to -e in Sg. Oblique and Pl. Direct (e.g. लड़के). Pl. Oblique ends in -oṃ (-ओं, e.g. लड़कों)."
          : "Endung -ā wechselt im Sg. Obliquus und im Pl. Direktus zu -e (z.B. लड़के). Plural Obliquus endet auf -oṃ (-ओं, z.B. लड़कों).",
        postpositionNote,
        rows: [
          {
            kasus: cases.dir.name,
            kasusHelp: cases.dir.help,
            sgNative: cleanNative,
            sgTranslit: cleanTranslit,
            plNative: `${stemN}े`,
            plTranslit: `${stemT}e`,
          },
          {
            kasus: cases.obl.name,
            kasusHelp: cases.obl.help,
            sgNative: `${stemN}े`,
            sgTranslit: `${stemT}e`,
            plNative: `${stemN}ों`,
            plTranslit: `${stemT}oṃ`,
          },
          {
            kasus: cases.voc.name,
            kasusHelp: cases.voc.help,
            sgNative: `${stemN}े!`,
            sgTranslit: `${stemT}e!`,
            plNative: `${stemN}ो!`,
            plTranslit: `${stemT}o!`,
          },
        ],
      };
    }

    // 2. Marked family/invariable masculine on -ā (Typ पिता)
    if (isFamilyException) {
      const stemN = cleanNative;
      const stemT = cleanTranslit;
      return {
        declensionType: isEn
          ? "Kinship / title masculine in -ā (पिता/राजा type)"
          : "Maskulinum Familie/Titel auf -ā (पिता/राजा-Typ)",
        ruleExplanation: isEn
          ? "Kinship terms and titles in -ā remain unchanged in Sg. Oblique and Pl. Direct (e.g. पिता). Pl. Oblique ends in -āoṃ (-ओं, e.g. पिताओं)."
          : "Familienbezeichnungen und Titel auf -ā bleiben im Sg. Obliquus und Pl. Direktus unverändert (z.B. पिता). Plural Obliquus endet auf -āoṃ (-ओं, z.B. पिताओं).",
        postpositionNote,
        rows: [
          {
            kasus: cases.dir.name,
            kasusHelp: cases.dir.help,
            sgNative: cleanNative,
            sgTranslit: cleanTranslit,
            plNative: cleanNative,
            plTranslit: cleanTranslit,
          },
          {
            kasus: cases.obl.name,
            kasusHelp: cases.obl.help,
            sgNative: cleanNative,
            sgTranslit: cleanTranslit,
            plNative: `${stemN}ओं`,
            plTranslit: `${stemT}oṃ`,
          },
          {
            kasus: cases.voc.name,
            kasusHelp: cases.voc.help,
            sgNative: `${cleanNative}!`,
            sgTranslit: `${cleanTranslit}!`,
            plNative: `${stemN}ओ!`,
            plTranslit: `${stemT}o!`,
          },
        ],
      };
    }

    // 3. Masculine on -ī (Typ आदमी)
    if (endsWithIiNative || endsWithIiTranslit) {
      const stemN = endsWithIiNative ? cleanNative.slice(0, -1) : cleanNative;
      const stemT = cleanTranslit.replace(/[īie]$/, "");
      return {
        declensionType: isEn
          ? "Unmarked masculine in -ī (आदमी type)"
          : "Maskulinum unmarkiert auf -ī (आदमी-Typ)",
        ruleExplanation: isEn
          ? "Unchanged in Sg. Oblique and Pl. Direct (e.g. आदमी). In Pl. Oblique, -ī shortens to -iyoṃ (-यों, e.g. आदमियों)."
          : "Bleibt im Sg. Obliquus und Pl. Direktus unverändert (z.B. आदमी). Im Plural Obliquus wird -ī verkürzt zu -iyoṃ (-यों, z.B. आदमियों).",
        postpositionNote,
        rows: [
          {
            kasus: cases.dir.name,
            kasusHelp: cases.dir.help,
            sgNative: cleanNative,
            sgTranslit: cleanTranslit,
            plNative: cleanNative,
            plTranslit: cleanTranslit,
          },
          {
            kasus: cases.obl.name,
            kasusHelp: cases.obl.help,
            sgNative: cleanNative,
            sgTranslit: cleanTranslit,
            plNative: `${stemN}ियों`,
            plTranslit: `${stemT}iyoṃ`,
          },
          {
            kasus: cases.voc.name,
            kasusHelp: cases.voc.help,
            sgNative: `${cleanNative}!`,
            sgTranslit: `${cleanTranslit}!`,
            plNative: `${stemN}ियो!`,
            plTranslit: `${stemT}iyo!`,
          },
        ],
      };
    }

    // 4. Masculine on -ū / -u (Typ चाकू)
    if (endsWithUuNative || endsWithUuTranslit) {
      const stemN = endsWithUuNative ? cleanNative.slice(0, -1) : cleanNative;
      const stemT = cleanTranslit.replace(/[ūu]$/, "");
      return {
        declensionType: isEn
          ? "Unmarked masculine in -ū (चाकू type)"
          : "Maskulinum unmarkiert auf -ū (चाकू-Typ)",
        ruleExplanation: isEn
          ? "Same form in Sg. and Pl. Direct (e.g. चाकू). Pl. Oblique shortens to -uoṃ (-ओं, e.g. चाकुओं)."
          : "Form bleibt im Sg. und Pl. Direktus gleich (z.B. चाकू). Im Plural Obliquus Verkürzung zu -uoṃ (-ओं, z.B. चाकुओं).",
        postpositionNote,
        rows: [
          {
            kasus: cases.dir.name,
            kasusHelp: cases.dir.help,
            sgNative: cleanNative,
            sgTranslit: cleanTranslit,
            plNative: cleanNative,
            plTranslit: cleanTranslit,
          },
          {
            kasus: cases.obl.name,
            kasusHelp: cases.obl.help,
            sgNative: cleanNative,
            sgTranslit: cleanTranslit,
            plNative: `${stemN}ुओं`,
            plTranslit: `${stemT}uoṃ`,
          },
          {
            kasus: cases.voc.name,
            kasusHelp: cases.voc.help,
            sgNative: `${cleanNative}!`,
            sgTranslit: `${cleanTranslit}!`,
            plNative: `${stemN}ुओ!`,
            plTranslit: `${stemT}uo!`,
          },
        ],
      };
    }

    // 5. Unmarked consonant masculine (Typ अध्यापक / घर)
    return {
      declensionType: isEn
        ? "Unmarked consonant masculine (घर/अध्यापक type)"
        : "Maskulinum unmarkiert konsonantisch (घर/अध्यापक-Typ)",
      ruleExplanation: isEn
        ? "Sg. Direct, Sg. Oblique, and Pl. Direct are identical (e.g. अध्यापक). Pl. Oblique ends in -oṃ (-ओं, e.g. अध्यापकों, घरों)."
        : "Sg. Direktus, Sg. Obliquus und Pl. Direktus sind identisch (z.B. अध्यापक). Plural Obliquus endet auf -oṃ (-ओं, z.B. अध्यापकों, घरों).",
      postpositionNote,
      rows: [
        {
          kasus: cases.dir.name,
          kasusHelp: cases.dir.help,
          sgNative: cleanNative,
          sgTranslit: cleanTranslit,
          plNative: cleanNative,
          plTranslit: cleanTranslit,
        },
        {
          kasus: cases.obl.name,
          kasusHelp: cases.obl.help,
          sgNative: cleanNative,
          sgTranslit: cleanTranslit,
          plNative: `${cleanNative}ों`,
          plTranslit: `${cleanTranslit}oṃ`,
        },
        {
          kasus: cases.voc.name,
          kasusHelp: cases.voc.help,
          sgNative: `${cleanNative}!`,
          sgTranslit: `${cleanTranslit}!`,
          plNative: `${cleanNative}ो!`,
          plTranslit: `${cleanTranslit}o!`,
        },
      ],
    };
  }

  // FEMININE

  // 1. Feminine on -iyā (Typ चिड़िया)
  if (endsWithIyaNative || endsWithIyaTranslit) {
    const stemN = cleanNative.slice(0, -1);
    const stemT = cleanTranslit.replace(/ā$/, "");
    return {
      declensionType: isEn
        ? "Feminine in -iyā (चिड़िया type)"
        : "Femininum auf -iyā (चिड़िया-Typ)",
      ruleExplanation: isEn
        ? "Pl. Direct nasalizes the final vowel with Candrabindu: -iyā̃ (-इयाँ, e.g. चिड़ियाँ). Pl. Oblique ends in -iyoṃ (-यों, e.g. चिड़ियों)."
        : "Plural Direktus erhält Vokalnasalierung mit Candrabindu: -iyā̃ (-इयाँ, z.B. चिड़ियाँ). Plural Obliquus endet auf -iyoṃ (-यों, z.B. चिड़ियों).",
      postpositionNote,
      rows: [
        {
          kasus: cases.dir.name,
          kasusHelp: cases.dir.help,
          sgNative: cleanNative,
          sgTranslit: cleanTranslit,
          plNative: `${cleanNative}ँ`,
          plTranslit: `${cleanTranslit}̃`,
        },
        {
          kasus: cases.obl.name,
          kasusHelp: cases.obl.help,
          sgNative: cleanNative,
          sgTranslit: cleanTranslit,
          plNative: `${stemN}ों`,
          plTranslit: `${stemT}oṃ`,
        },
        {
          kasus: cases.voc.name,
          kasusHelp: cases.voc.help,
          sgNative: `${cleanNative}!`,
          sgTranslit: `${cleanTranslit}!`,
          plNative: `${stemN}ो!`,
          plTranslit: `${stemT}o!`,
        },
      ],
    };
  }

  // 2. Feminine on -ī (Typ लड़की / अलमारी)
  if (endsWithIiNative || endsWithIiTranslit) {
    const stemN = endsWithIiNative ? cleanNative.slice(0, -1) : cleanNative;
    const stemT = cleanTranslit.replace(/[īi]$/, "");
    return {
      declensionType: isEn
        ? "Feminine in -ī (लड़की type)"
        : "Femininum auf -ī (लड़की-Typ)",
      ruleExplanation: isEn
        ? "Ending -ī shortens in Pl. Direct to -iyā̃ (-इयाँ with Candrabindu, e.g. लड़कियाँ) and in Pl. Oblique to -iyoṃ (-यों, e.g. लड़कियों)."
        : "Endung -ī verkürzt sich im Plural Direktus zu -iyā̃ (-इयाँ mit Candrabindu, z.B. लड़कियाँ) und im Plural Obliquus zu -iyoṃ (-यों, z.B. लड़कियों).",
      postpositionNote,
      rows: [
        {
          kasus: cases.dir.name,
          kasusHelp: cases.dir.help,
          sgNative: cleanNative,
          sgTranslit: cleanTranslit,
          plNative: `${stemN}ियाँ`,
          plTranslit: `${stemT}iyā̃`,
        },
        {
          kasus: cases.obl.name,
          kasusHelp: cases.obl.help,
          sgNative: cleanNative,
          sgTranslit: cleanTranslit,
          plNative: `${stemN}ियों`,
          plTranslit: `${stemT}iyoṃ`,
        },
        {
          kasus: cases.voc.name,
          kasusHelp: cases.voc.help,
          sgNative: `${cleanNative}!`,
          sgTranslit: `${cleanTranslit}!`,
          plNative: `${stemN}ियो!`,
          plTranslit: `${stemT}iyo!`,
        },
      ],
    };
  }

  // 3. Feminine on -ā / -u / -ū (Typ भाषा / वस्तु)
  if (
    endsWithAaNative ||
    endsWithAaTranslit ||
    endsWithUuNative ||
    endsWithUuTranslit
  ) {
    return {
      declensionType: isEn
        ? "Feminine in vowel -ā/-u (भाषा/माता type)"
        : "Femininum auf Vokal -ā/-u (भाषा/माता-Typ)",
      ruleExplanation: isEn
        ? "Pl. Direct takes nasal ending -ẽ (-एँ with Candrabindu, e.g. भाषाएँ, माताएँ). Pl. Oblique takes -oṃ (-ओं, e.g. भाषाओं)."
        : "Plural Direktus erhält die Nasalendung -ẽ (-एँ mit Candrabindu, z.B. भाषाएँ, माताएँ). Plural Obliquus erhält -oṃ (-ओं, z.B. भाषाओं).",
      postpositionNote,
      rows: [
        {
          kasus: cases.dir.name,
          kasusHelp: cases.dir.help,
          sgNative: cleanNative,
          sgTranslit: cleanTranslit,
          plNative: `${cleanNative}एँ`,
          plTranslit: `${cleanTranslit}ẽ`,
        },
        {
          kasus: cases.obl.name,
          kasusHelp: cases.obl.help,
          sgNative: cleanNative,
          sgTranslit: cleanTranslit,
          plNative: `${cleanNative}ओं`,
          plTranslit: `${cleanTranslit}oṃ`,
        },
        {
          kasus: cases.voc.name,
          kasusHelp: cases.voc.help,
          sgNative: `${cleanNative}!`,
          sgTranslit: `${cleanTranslit}!`,
          plNative: `${cleanNative}ओ!`,
          plTranslit: `${cleanTranslit}o!`,
        },
      ],
    };
  }

  // 4. Consonant feminine (Typ किताब / औरत)
  return {
    declensionType: isEn
      ? "Consonant feminine (किताब type)"
      : "Femininum konsonantisch (किताब-Typ)",
    ruleExplanation: isEn
      ? "Pl. Direct ends in nasalized -ẽ / -eṃ (-एं, e.g. किताबें, रातें). Pl. Oblique ends in -oṃ (-ओं, e.g. किताबों, रातों)."
      : "Plural Direktus endet auf nasaliertes -ẽ / -eṃ (-एं, z.B. किताबें, रातें). Plural Obliquus endet auf -oṃ (-ओं, z.B. किताबों, रातों).",
    postpositionNote,
    rows: [
      {
        kasus: cases.dir.name,
        kasusHelp: cases.dir.help,
        sgNative: cleanNative,
        sgTranslit: cleanTranslit,
        plNative: `${cleanNative}ें`,
        plTranslit: `${cleanTranslit}eṃ`,
      },
      {
        kasus: cases.obl.name,
        kasusHelp: cases.obl.help,
        sgNative: cleanNative,
        sgTranslit: cleanTranslit,
        plNative: `${cleanNative}ों`,
        plTranslit: `${cleanTranslit}oṃ`,
      },
      {
        kasus: cases.voc.name,
        kasusHelp: cases.voc.help,
        sgNative: `${cleanNative}!`,
        sgTranslit: `${cleanTranslit}!`,
        plNative: `${cleanNative}ो!`,
        plTranslit: `${cleanTranslit}o!`,
      },
    ],
  };
}

interface IrregularVerbSpec extends Partial<HindiVerbParadigm> {
  neBadgeEn?: string;
  neExplanationEn?: string;
}

/**
 * Irregular Hindi verbs repository
 */
const IRREGULAR_VERBS: Record<string, IrregularVerbSpec> = {
  होना: {
    isTransitive: false,
    neBadge: "[-ne] Intransitiv",
    neBadgeEn: "[-ne] Intransitive",
    neBadgeClass: "badge-intransitive",
    neExplanation:
      "Kein ne im Perfekt. Das Verb richtet sich in Person/Numerus immer nach dem Subjekt.",
    neExplanationEn:
      "No ne in perfective tenses. The verb always agrees in person, gender, and number with the subject.",
    rootNative: "हो",
    rootTranslit: "ho",
    perfNative: "हुआ / हुई (Pl. हुए / हुईं)",
    perfTranslit: "huā / huī (Pl. hue / huīṃ)",
    habitNative: "होता/होती है (Pl. होते/होती हैं)",
    habitTranslit: "hotā/hotī hai (Pl. hote/hotī haiṃ)",
    futNative: "होगा / होगी (Pl. होंगे / होंगी)",
    futTranslit: "hogā / hogī (Pl. hoṅge / hoṅgī)",
    impNative: "तू हो · तुम हो · आप होइए",
    impTranslit: "tū ho · tum ho · āp hoie",
  },
  जाना: {
    isTransitive: false,
    neBadge: "[-ne] Intransitiv",
    neBadgeEn: "[-ne] Intransitive",
    neBadgeClass: "badge-intransitive",
    neExplanation:
      "Bewegungsverb, niemals ne im Perfekt. Stark unregelmässiger Perfektstamm gaya-.",
    neExplanationEn:
      "Verb of motion, never takes ne in perfective tenses. Suppletive perfect stem gaya-.",
    rootNative: "जा",
    rootTranslit: "jā",
    perfNative: "गया / गई (Pl. गए / गईं)",
    perfTranslit: "gayā / gaī (Pl. gae / gaīṃ)",
    habitNative: "जाता/जाती है (Pl. जाते/जाती हैं)",
    habitTranslit: "jātā/jātī hai (Pl. jāte/jātī haiṃ)",
    futNative: "जाएगा / जाएगी (Pl. जाएंगे / जाएंगी)",
    futTranslit: "jāegā / jāegī (Pl. jāeṅge / jāeṅgī)",
    impNative: "तू जा · तुम जाओ · आप जाइए",
    impTranslit: "tū jā · tum jāo · āp jāie",
  },
  करना: {
    isTransitive: true,
    neBadge: "[+ne] Transitiv",
    neBadgeEn: "[+ne] Transitive",
    neBadgeClass: "badge-transitive",
    neExplanation:
      "Zwingend mit ne im Perfekt: Subjekt steht mit ne, Verb richtet sich nach dem direkten Objekt (oder maskulin Sg. neutral).",
    neExplanationEn:
      "Mandatory ne in perfective tenses: subject takes ne and verb agrees with the direct object (or defaults to masc. sg.).",
    rootNative: "कर",
    rootTranslit: "kar",
    perfNative: "किया / की (Pl. किए / कीं)",
    perfTranslit: "kiyā / kī (Pl. kie / kīṃ)",
    habitNative: "करता/करती है (Pl. करते/करती हैं)",
    habitTranslit: "kartā/kartī hai (Pl. karte/kartī haiṃ)",
    futNative: "करेगा / करेगी (Pl. करेंगे / करेंगी)",
    futTranslit: "karegā / karegī (Pl. kareṅge / kareṅgī)",
    impNative: "तू कर · तुम करो · आप कीजिए",
    impTranslit: "tū kar · tum karo · āp kījie",
  },
  लेना: {
    isTransitive: true,
    neBadge: "[+ne] Transitiv",
    neBadgeEn: "[+ne] Transitive",
    neBadgeClass: "badge-transitive",
    neExplanation:
      "Subjekt im Perfekt zwingend mit ne. Unregelmässiger Imperativ für आप: लीजिए (lījie).",
    neExplanationEn:
      "Subject takes ne in perfective tenses. Irregular polite imperative for आप: लीजिए (lījie).",
    rootNative: "ले",
    rootTranslit: "le",
    perfNative: "लिया / ली (Pl. लिए / लीं)",
    perfTranslit: "liyā / lī (Pl. lie / līṃ)",
    habitNative: "लेता/लेती है (Pl. लेते/लेती हैं)",
    habitTranslit: "letā/letī hai (Pl. lete/letī haiṃ)",
    futNative: "लेगा / लेगी (Pl. लेंगे / लेंगी)",
    futTranslit: "legā / legī (Pl. leṅge / leṅgī)",
    impNative: "तू ले · तुम लो · आप लीजिए",
    impTranslit: "tū le · tum lo · āp lījie",
  },
  देना: {
    isTransitive: true,
    neBadge: "[+ne] Transitiv",
    neBadgeEn: "[+ne] Transitive",
    neBadgeClass: "badge-transitive",
    neExplanation:
      "Subjekt im Perfekt zwingend mit ne. Unregelmässiger Imperativ für आप: दीजिए (dījie).",
    neExplanationEn:
      "Subject takes ne in perfective tenses. Irregular polite imperative for आप: दीजिए (dījie).",
    rootNative: "दे",
    rootTranslit: "de",
    perfNative: "दिया / दी (Pl. दिए / दीं)",
    perfTranslit: "diyā / dī (Pl. die / dīṃ)",
    habitNative: "देता/देती है (Pl. देते/देती हैं)",
    habitTranslit: "detā/detī hai (Pl. dete/detī haiṃ)",
    futNative: "देगा / देगी (Pl. देंगे / देंगी)",
    futTranslit: "degā / degī (Pl. deṅge / deṅgī)",
    impNative: "तू दे · तुम दो · आप दीजिए",
    impTranslit: "tū de · tum do · āp dījie",
  },
  पीना: {
    isTransitive: true,
    neBadge: "[+ne] Transitiv",
    neBadgeEn: "[+ne] Transitive",
    neBadgeClass: "badge-transitive",
    neExplanation:
      "Subjekt im Perfekt mit ne. Vokalverkürzung im Perfekt und Imperativ: पिया (piyā), पीजिए (pījie).",
    neExplanationEn:
      "Subject takes ne in perfective tenses. Stem vowel shortening in perfective & imperative: पिया (piyā), पीजिए (pījie).",
    rootNative: "पी",
    rootTranslit: "pī",
    perfNative: "पिया / पी (Pl. पिए / पीं)",
    perfTranslit: "piyā / pī (Pl. pie / pīṃ)",
    habitNative: "पीता/पीती है (Pl. पीते/पीती हैं)",
    habitTranslit: "pītā/pītī hai (Pl. pīte/pītī haiṃ)",
    futNative: "पिएगा / पिएगी (Pl. पिएंगे / पिएंगी)",
    futTranslit: "piegā / piegī (Pl. pieṅge / pieṅgī)",
    impNative: "तू पी · तुम पियो · आप पीजिए",
    impTranslit: "tū pī · tum piyo · āp pījie",
  },
  बोलना: {
    isTransitive: false,
    neBadge: "[-ne] Intransitiv bezügl. ne",
    neBadgeEn: "[-ne] Exception regarding ne",
    neBadgeClass: "badge-special",
    neExplanation:
      "Wichtigste Ausnahme: Obwohl sprechen oft transitiv erscheint, nimmt बोलना im Perfekt NIEMALS ne! (वह बोला / vah bolā, nicht *usne bolā).",
    neExplanationEn:
      "Key exception: although it means ‘to speak’, बोलना NEVER takes ne in perfective tenses (वह बोला / vah bolā, never *usne bolā).",
    rootNative: "बोल",
    rootTranslit: "bol",
    perfNative: "बोला / बोली (Pl. बोले / बोलीं)",
    perfTranslit: "bolā / bolī (Pl. bole / bolīṃ)",
    habitNative: "बोलता/बोलती है (Pl. बोलते/बोलती हैं)",
    habitTranslit: "boltā/boltī hai (Pl. bolte/boltī haiṃ)",
    futNative: "बोलेगा / बोलेगी (Pl. बोलेंगे / बोलेंगी)",
    futTranslit: "bolegā / bolegī (Pl. boleṅge / boleṅgī)",
    impNative: "तू बोल · तुम बोलो · आप बोलिए",
    impTranslit: "tū bol · tum bolo · āp bolie",
  },
  लाना: {
    isTransitive: false,
    neBadge: "[-ne] Intransitiv bezügl. ne",
    neBadgeEn: "[-ne] Exception regarding ne",
    neBadgeClass: "badge-special",
    neExplanation:
      "Historisch aus le-ānā (nehmen und kommen) verschmolzen; konstruiert im Perfekt NIEMALS mit ne! (वह लाया / vah lāyā).",
    neExplanationEn:
      "Historically fused from le-ānā (‘take and come’); NEVER takes ne in perfective tenses (वह लाया / vah lāyā).",
    rootNative: "ला",
    rootTranslit: "lā",
    perfNative: "लाया / लाई (Pl. लाए / लाईं)",
    perfTranslit: "lāyā / lāī (Pl. lāe / lāīṃ)",
    habitNative: "लाता/लाती है (Pl. लाते/लाती हैं)",
    habitTranslit: "lātā/lātī hai (Pl. lāte/lātī haiṃ)",
    futNative: "लाएगा / लाएगी (Pl. लाएंगे / लाएंगी)",
    futTranslit: "lāegā / lāegī (Pl. lāeṅge / lāeṅgī)",
    impNative: "तू ला · तुम लाओ · आप लाइए",
    impTranslit: "tū lā · tum lāo · āp lāie",
  },
  खाना: {
    isTransitive: true,
    neBadge: "[+ne] Transitiv",
    neBadgeEn: "[+ne] Transitive",
    neBadgeClass: "badge-transitive",
    neExplanation: "Subjekt im Perfekt zwingend mit ne (usne khānā khāyā).",
    neExplanationEn:
      "Subject takes ne in perfective tenses (usne khānā khāyā).",
    rootNative: "खा",
    rootTranslit: "khā",
    perfNative: "खाया / खाई (Pl. खाए / खाईं)",
    perfTranslit: "khāyā / khāī (Pl. khāe / khāīṃ)",
    habitNative: "खाता/खाती है (Pl. खाते/खाती हैं)",
    habitTranslit: "khātā/khātī hai (Pl. khāte/khātī haiṃ)",
    futNative: "खाएगा / खाएगी (Pl. खाएंगे / खाएगीं)",
    futTranslit: "khāegā / khāegī (Pl. khāeṅge / khāeṅgī)",
    impNative: "तू खा · तुम खाओ · आप खाइए",
    impTranslit: "tū khā · tum khāo · āp khāie",
  },
};

const INTRANSITIVE_SET = new Set([
  "आना",
  "जाना",
  "बैठना",
  "सोना",
  "हँसना",
  "रोना",
  "चलना",
  "दौड़ना",
  "गिरना",
  "रहना",
  "उठना",
  "डरना",
  "बोलना",
  "लाना",
  "भूलना",
]);

/**
 * Returns a complete Hindi verb paradigm with Ergative (ne) rule,
 * root, past participle, habitual, future, and imperative forms.
 */
export function getHindiVerbParadigm(
  native: string,
  translit: string,
  locale: UiLocale = getUiLocale(),
): HindiVerbParadigm {
  const isEn = locale === "en";
  const cleanNative = native.trim();
  const cleanTranslit = translit.trim();

  if (IRREGULAR_VERBS[cleanNative]) {
    const item = IRREGULAR_VERBS[cleanNative];
    return {
      isTransitive: item.isTransitive ?? true,
      neBadge: isEn
        ? (item.neBadgeEn ?? "[+ne] Transitive")
        : (item.neBadge ?? "[+ne] Transitiv"),
      neBadgeClass: item.neBadgeClass ?? "badge-transitive",
      neExplanation: isEn
        ? (item.neExplanationEn ?? item.neExplanation ?? "")
        : (item.neExplanation ?? ""),
      rootNative: item.rootNative ?? cleanNative.slice(0, -2),
      rootTranslit: item.rootTranslit ?? cleanTranslit.replace(/nā$/, ""),
      perfNative: item.perfNative ?? "",
      perfTranslit: item.perfTranslit ?? "",
      habitNative: item.habitNative ?? "",
      habitTranslit: item.habitTranslit ?? "",
      futNative: item.futNative ?? "",
      futTranslit: item.futTranslit ?? "",
      impNative: item.impNative ?? "",
      impTranslit: item.impTranslit ?? "",
    };
  }

  // Regular verb formation
  const rootN = cleanNative.endsWith("ना")
    ? cleanNative.slice(0, -2)
    : cleanNative;
  const rootT = cleanTranslit.endsWith("nā")
    ? cleanTranslit.slice(0, -2)
    : cleanTranslit.replace(/na$/, "");

  const vowelEnding = /[ाोूेीैौआओऊई]$/.test(rootN);

  let perfM = "";
  let perfF = "";
  let perfMPl = "";
  let perfFPl = "";
  let perfTM = "";
  let perfTF = "";
  let perfTMPl = "";
  let perfTFPl = "";

  if (vowelEnding) {
    perfM = `${rootN}या`;
    perfF = `${rootN}ई`;
    perfMPl = `${rootN}ए`;
    perfFPl = `${rootN}ईं`;
    perfTM = `${rootT}yā`;
    perfTF = `${rootT}ī`;
    perfTMPl = `${rootT}e`;
    perfTFPl = `${rootT}īṃ`;
  } else {
    perfM = `${rootN}ा`;
    perfF = `${rootN}ी`;
    perfMPl = `${rootN}े`;
    perfFPl = `${rootN}ीं`;
    perfTM = `${rootT}ā`;
    perfTF = `${rootT}ī`;
    perfTMPl = `${rootT}e`;
    perfTFPl = `${rootT}īṃ`;
  }

  const isIntr = INTRANSITIVE_SET.has(cleanNative);
  const isTr = !isIntr;

  const neBadge = isTr
    ? isEn
      ? "[+ne] Transitive"
      : "[+ne] Transitiv"
    : isEn
      ? "[-ne] Intransitive"
      : "[-ne] Intransitiv";
  const neBadgeClass = isTr ? "badge-transitive" : "badge-intransitive";
  const neExplanation = isTr
    ? isEn
      ? "Subject takes postposition ने (ne) in perfective tenses; the verb agrees with the direct object."
      : "Subjekt steht im Perfekt mit der Postposition ने (ne). Das Verb kongruiert mit dem Objekt."
    : isEn
      ? "No ने (ne) in perfective tenses; the verb always agrees with the subject."
      : "Kein ने (ne) im Perfekt. Das Verb kongruiert stets mit dem handelnden Subjekt.";

  return {
    isTransitive: isTr,
    neBadge,
    neBadgeClass,
    neExplanation,
    rootNative: rootN,
    rootTranslit: rootT,
    perfNative: `${perfM} / ${perfF} (Pl. ${perfMPl} / ${perfFPl})`,
    perfTranslit: `${perfTM} / ${perfTF} (Pl. ${perfTMPl} / ${perfTFPl})`,
    habitNative: `${rootN}ता/${rootN}ती है (Pl. ${rootN}ते/${rootN}ती हैं)`,
    habitTranslit: `${rootT}tā/${rootT}tī hai (Pl. ${rootT}te/${rootT}tī haiṃ)`,
    futNative: vowelEnding
      ? `${rootN}एगा / ${rootN}एगी (Pl. ${rootN}एंगे / ${rootN}ेंगी)`
      : `${rootN}ेगा / ${rootN}एगी (Pl. ${rootN}ेंगे / ${rootN}ेंगी)`,
    futTranslit: vowelEnding
      ? `${rootT}aegā / ${rootT}aegī (Pl. ${rootT}aeṅge / ${rootT}aeṅgī)`
      : `${rootT}egā / ${rootT}egī (Pl. ${rootT}eṅge / ${rootT}eṅgī)`,
    impNative: vowelEnding
      ? `तू ${rootN} · तुम ${rootN}ओ · आप ${rootN}इए`
      : `तू ${rootN} · तुम ${rootN}ो · आप ${rootN}िए`,
    impTranslit: `tū ${rootT} · tum ${rootT}o · āp ${rootT}ie`,
  };
}
