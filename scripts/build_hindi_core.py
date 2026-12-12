#!/usr/bin/env python3
"""Build script for Alexis' neutral Hindi corpus (`hi_core.json`, Proposal 3).

Sources (all openly licensed):
- Curated thematic Band 1 core vocabulary (276 entries, bilingual DE/EN, POS & gender checked against Kaikki)
- Leipzig Corpora Collection Hindi (hin_mixed_2019_100K, CC BY 4.0) for Band 2 & 3 frequency ranking
- Wiktionary Hindi & German extracts via Kaikki.org (CC BY-SA 4.0)
"""

from __future__ import annotations

import argparse
import collections
import gzip
import json
import re
import subprocess
import tarfile
import unicodedata
import urllib.request
from pathlib import Path
from typing import Any

ROOT_DIR = Path(__file__).resolve().parent.parent
OUT_PATH = ROOT_DIR / "data" / "corpora" / "hi_core.json"
DEFAULT_CACHE_DIR = Path("/tmp/alexis-build-cache")

SOURCES = {
    "hin_mixed_2019_100K.tar.gz": "https://downloads.wortschatz-leipzig.de/corpora/hin_mixed_2019_100K.tar.gz",
    "kaikki-Hindi.jsonl": "https://kaikki.org/dictionary/Hindi/kaikki.org-dictionary-Hindi.jsonl",
    "de-extract.jsonl.gz": "https://kaikki.org/dictionary/downloads/de/de-extract.jsonl.gz",
}

PURE_DEVA_RE = re.compile(r"^[\u0900-\u097F]+$")
WHITESPACE_RE = re.compile(r"\s+")
WIKI_PAREN_RE = re.compile(r"\s*\[[^\]]*\]|\^\([^)]*\)|\^☆")

FORM_OF_PREFIXES = (
    "inflection of ",
    "alternative form of ",
    "alternative spelling of ",
    "plural of ",
    "oblique ",
    "vocative ",
    "feminine of ",
    "masculine of ",
    "imperative of ",
    "participle of ",
    "nuqtaless form of ",
    "misspelling of ",
    "synonym of ",
    "dated form of ",
    "archaic form of ",
    "flexion ",
)

SKIP_KAIKKI_POS = {
    "name",
    "character",
    "suffix",
    "prefix",
    "punct",
    "symbol",
    "interfix",
    "infix",
    "letter",
    "syllable",
    "phrase",
    "proverb",
    "article",
}

POS_MAP = {
    "noun": "noun",
    "verb": "verb",
    "adj": "adj",
    "adv": "adv",
    "pron": "pron",
    "det": "pron",
    "postp": "postp",
    "prep": "prep",
    "conj": "conj",
    "particle": "part",
    "part": "part",
    "num": "num",
    "intj": "interj",
}


# Curated neutral Band 1 (6 thematic units, textbook-independent).
# Tuple: (lemma_native_nfc, pos, explicit_gender_or_None, de_meaning_swiss, fallback_en_meaning, extra_tags)
BAND1_UNITS: list[tuple[str, str, str, list[tuple[str, str, str | None, str, str, list[str]]]]] = [
    (
        "hi_core_v1_l01",
        "Pronomen, Fragewörter & Konjunktionen",
        [
            ("मैं", "pron", None, "ich", "I", ["pronomen"]),
            ("तू", "pron", None, "du (vertraut)", "you (intimate)", ["pronomen"]),
            ("तुम", "pron", None, "du; ihr (vertraut)", "you (informal)", ["pronomen"]),
            ("आप", "pron", None, "Sie (höflich)", "you (formal)", ["pronomen"]),
            ("हम", "pron", None, "wir", "we", ["pronomen"]),
            ("यह", "pron", None, "dieser, diese, dieses; er, sie, es (nah)", "this; he, she, it (proximal)", ["pronomen"]),
            ("वह", "pron", None, "jener, jene, jenes; er, sie, es (fern)", "that; he, she, it (distal)", ["pronomen"]),
            ("ये", "pron", None, "diese (Pl.); sie (Pl., nah)", "these; they (proximal)", ["pronomen"]),
            ("वे", "pron", None, "jene (Pl.); sie (Pl., fern)", "those; they (distal)", ["pronomen"]),
            ("जो", "pron", None, "welcher, der, wer (Relativpronomen)", "who, which, that (relative)", ["pronomen"]),
            ("कौन", "pron", None, "wer? welcher?", "who? which?", ["fragewort"]),
            ("क्या", "pron", None, "was? (auch Fragepartikel)", "what? (also interrogative particle)", ["fragewort"]),
            ("कब", "adv", None, "wann?", "when?", ["fragewort"]),
            ("कहाँ", "adv", None, "wo? wohin?", "where?", ["fragewort"]),
            ("कैसे", "adv", None, "wie?", "how?", ["fragewort"]),
            ("क्यों", "adv", None, "warum? weshalb?", "why?", ["fragewort"]),
            ("कितना", "adj", None, "wie viel? wie gross?", "how much? how many?", ["fragewort"]),
            ("कोई", "pron", None, "jemand; irgendein; (mit Verneinung) niemand", "someone, anyone; some", ["pronomen"]),
            ("कुछ", "pron", None, "etwas; einige; ein wenig", "something; some; a little", ["pronomen"]),
            ("अपना", "adj", None, "eigen; mein/dein/sein/ihr (reflexiv)", "one's own", ["pronomen"]),
            ("ख़ुद", "pron", None, "selbst, selber", "oneself, self", ["pronomen"]),
            ("सब", "pron", None, "alle; alles", "all, everyone, everything", ["pronomen"]),
            ("हर", "adj", None, "jeder, jede, jedes", "each, every", ["pronomen"]),
            ("और", "conj", None, "und; noch, mehr", "and; more", ["konjunktion"]),
            ("या", "conj", None, "oder", "or", ["konjunktion"]),
            ("लेकिन", "conj", None, "aber, jedoch", "but, however", ["konjunktion"]),
            ("पर", "conj", None, "aber, doch", "but, yet", ["konjunktion"]),
            ("क्योंकि", "conj", None, "weil, denn", "because", ["konjunktion"]),
            ("अगर", "conj", None, "wenn, falls", "if", ["konjunktion"]),
            ("तो", "part", None, "dann; ja, doch (Partikel)", "then; indeed (particle)", ["partikel"]),
            ("कि", "conj", None, "dass", "that (conjunction)", ["konjunktion"]),
            ("भी", "part", None, "auch; sogar", "also, too, even", ["partikel"]),
            ("ही", "part", None, "gerade, eben, genau (Betonungspartikel)", "only, just, indeed (emphatic)", ["partikel"]),
            ("हाँ", "part", None, "ja", "yes", ["partikel"]),
            ("नहीं", "adv", None, "nein; nicht", "no; not", ["partikel"]),
            ("मत", "part", None, "nicht! (beim Imperativ)", "do not (prohibitive)", ["partikel"]),
            ("नमस्ते", "interj", None, "guten Tag; Gruss; auf Wiedersehen", "hello; greetings", ["gruss"]),
            ("धन्यवाद", "interj", None, "danke; Dank", "thank you", ["gruss"]),
            ("ज़रूर", "adv", None, "bestimmt, sicher, unbedingt", "certainly, surely", ["adverb"]),
            ("शायद", "adv", None, "vielleicht, möglicherweise", "perhaps, maybe", ["adverb"]),
        ],
    ),
    (
        "hi_core_v1_l02",
        "Zahlen, Zeit & Masse",
        [
            ("शून्य", "num", None, "null", "zero", ["zahl"]),
            ("एक", "num", None, "eins; ein", "one; a, an", ["zahl"]),
            ("दो", "num", None, "zwei", "two", ["zahl"]),
            ("तीन", "num", None, "drei", "three", ["zahl"]),
            ("चार", "num", None, "vier", "four", ["zahl"]),
            ("पाँच", "num", None, "fünf", "five", ["zahl"]),
            ("छह", "num", None, "sechs", "six", ["zahl"]),
            ("सात", "num", None, "sieben", "seven", ["zahl"]),
            ("आठ", "num", None, "acht", "eight", ["zahl"]),
            ("नौ", "num", None, "neun", "nine", ["zahl"]),
            ("दस", "num", None, "zehn", "ten", ["zahl"]),
            ("ग्यारह", "num", None, "elf", "eleven", ["zahl"]),
            ("बारह", "num", None, "zwölf", "twelve", ["zahl"]),
            ("पंद्रह", "num", None, "fünfzehn", "fifteen", ["zahl"]),
            ("बीस", "num", None, "zwanzig", "twenty", ["zahl"]),
            ("तीस", "num", None, "dreissig", "thirty", ["zahl"]),
            ("चालीस", "num", None, "vierzig", "forty", ["zahl"]),
            ("पचास", "num", None, "fünfzig", "fifty", ["zahl"]),
            ("सौ", "num", None, "hundert", "hundred", ["zahl"]),
            ("हज़ार", "num", None, "tausend", "thousand", ["zahl"]),
            ("पहला", "adj", None, "erster, erste, erstes", "first", ["ordinal"]),
            ("दूसरा", "adj", None, "zweiter; anderer", "second; other", ["ordinal"]),
            ("आधा", "adj", None, "halb; die Hälfte", "half", ["mass"]),
            ("समय", "noun", "m", "Zeit; Zeitpunkt", "time", ["zeit"]),
            ("दिन", "noun", "m", "Tag", "day", ["zeit"]),
            ("रात", "noun", "f", "Nacht", "night", ["zeit"]),
            ("सुबह", "noun", "f", "Morgen; morgens", "morning", ["zeit"]),
            ("शाम", "noun", "f", "Abend", "evening", ["zeit"]),
            ("सप्ताह", "noun", "m", "Woche", "week", ["zeit"]),
            ("महीना", "noun", "m", "Monat", "month", ["zeit"]),
            ("साल", "noun", "m", "Jahr", "year", ["zeit"]),
            ("घंटा", "noun", "m", "Stunde", "hour", ["zeit"]),
            ("मिनट", "noun", "m", "Minute", "minute", ["zeit"]),
            ("बार", "noun", "f", "Mal", "time, occasion", ["zeit"]),
            ("आज", "adv", None, "heute", "today", ["zeit"]),
            ("कल", "adv", None, "gestern; morgen", "yesterday; tomorrow", ["zeit"]),
            ("अभी", "adv", None, "jetzt gleich, noch", "right now, still", ["zeit"]),
            ("अब", "adv", None, "jetzt, nun", "now", ["zeit"]),
            ("तब", "adv", None, "dann, damals", "then", ["zeit"]),
            ("फिर", "adv", None, "dann; wieder", "then; again", ["zeit"]),
            ("हमेशा", "adv", None, "immer, stets", "always", ["zeit"]),
            ("कभी", "adv", None, "jemals, einmal", "ever, sometimes", ["zeit"]),
            ("जल्दी", "adv", None, "schnell, früh, bald", "quickly, early, soon", ["zeit"]),
            ("देर", "noun", "f", "Verspätung, Dauer, lange Zeit", "delay, lateness", ["zeit"]),
            ("ज़्यादा", "adj", None, "mehr; viel", "more, much, many", ["mass"]),
            ("कम", "adj", None, "wenig; weniger", "less, few, little", ["mass"]),
            ("बहुत", "adj", None, "sehr; viel", "much, many; very", ["mass"]),
            ("थोड़ा", "adj", None, "ein wenig, etwas, wenig", "a little, some, few", ["mass"]),
        ],
    ),
    (
        "hi_core_v1_l03",
        "Kernverben",
        [
            ("होना", "verb", None, "sein; werden; geschehen", "to be; to become; to happen", ["verb"]),
            ("करना", "verb", None, "tun, machen", "to do, to make", ["verb"]),
            ("जाना", "verb", None, "gehen; weggehen", "to go", ["verb"]),
            ("आना", "verb", None, "kommen", "to come", ["verb"]),
            ("देना", "verb", None, "geben", "to give", ["verb"]),
            ("लेना", "verb", None, "nehmen", "to take", ["verb"]),
            ("कहना", "verb", None, "sagen", "to say, to tell", ["verb"]),
            ("बोलना", "verb", None, "sprechen, reden", "to speak, to talk", ["verb"]),
            ("सुनना", "verb", None, "hören, zuhören", "to hear, to listen", ["verb"]),
            ("देखना", "verb", None, "sehen, schauen", "to see, to look, to watch", ["verb"]),
            ("पढ़ना", "verb", None, "lesen; lernen, studieren", "to read; to study", ["verb"]),
            ("लिखना", "verb", None, "schreiben", "to write", ["verb"]),
            ("खाना", "verb", None, "essen", "to eat", ["verb"]),
            ("पीना", "verb", None, "trinken", "to drink", ["verb"]),
            ("सोना", "verb", None, "schlafen", "to sleep", ["verb"]),
            ("बैठना", "verb", None, "sitzen; sich setzen", "to sit", ["verb"]),
            ("उठना", "verb", None, "aufstehen; sich erheben", "to get up, to rise", ["verb"]),
            ("चलना", "verb", None, "gehen, sich bewegen, losgehen", "to walk, to move", ["verb"]),
            ("रहना", "verb", None, "wohnen, bleiben, leben", "to live, to stay, to remain", ["verb"]),
            ("मिलना", "verb", None, "treffen, begegnen; erhalten werden", "to meet; to be found/received", ["verb"]),
            ("जानना", "verb", None, "wissen, kennen", "to know", ["verb"]),
            ("समझना", "verb", None, "verstehen", "to understand", ["verb"]),
            ("चाहना", "verb", None, "wollen, wünschen, mögen", "to want, to desire", ["verb"]),
            ("सकना", "verb", None, "können, vermögen", "to be able to, can", ["verb"]),
            ("रखना", "verb", None, "legen, stellen, behalten", "to put, to place, to keep", ["verb"]),
            ("लाना", "verb", None, "bringen, holen", "to bring", ["verb"]),
            ("भेजना", "verb", None, "schicken, senden", "to send", ["verb"]),
            ("पूछना", "verb", None, "fragen", "to ask", ["verb"]),
            ("बताना", "verb", None, "erzählen, erklären, zeigen", "to tell, to explain", ["verb"]),
            ("सीखना", "verb", None, "lernen", "to learn", ["verb"]),
            ("सिखाना", "verb", None, "lehren, beibringen", "to teach", ["verb"]),
            ("खेलना", "verb", None, "spielen", "to play", ["verb"]),
            ("सोचना", "verb", None, "denken, nachdenken", "to think", ["verb"]),
            ("खोलना", "verb", None, "öffnen, aufmachen", "to open", ["verb"]),
            ("बदलना", "verb", None, "wechseln, verändern, sich ändern", "to change", ["verb"]),
            ("रुकना", "verb", None, "anhalten, stehen bleiben", "to stop, to pause", ["verb"]),
            ("दौड़ना", "verb", None, "rennen, laufen", "to run", ["verb"]),
            ("हँसना", "verb", None, "lachen", "to laugh", ["verb"]),
            ("रोना", "verb", None, "weinen", "to cry, to weep", ["verb"]),
            ("जीतना", "verb", None, "siegen, gewinnen", "to win", ["verb"]),
            ("बनाना", "verb", None, "herstellen, bauen, zubereiten", "to make, to build, to prepare", ["verb"]),
            ("धोना", "verb", None, "waschen", "to wash", ["verb"]),
            ("ख़रीदना", "verb", None, "kaufen", "to buy", ["verb"]),
            ("बेचना", "verb", None, "verkaufen", "to sell", ["verb"]),
            ("पहुँचना", "verb", None, "ankommen, erreichen", "to arrive, to reach", ["verb"]),
            ("निकलना", "verb", None, "hinausgehen, herauskommen", "to go out, to emerge", ["verb"]),
            ("निकालना", "verb", None, "herausnehmen, entfernen", "to take out, to remove", ["verb"]),
            ("लगना", "verb", None, "scheinen, sich anfühlen; beginnen", "to seem, to feel; to be attached", ["verb"]),
            ("दिखाना", "verb", None, "zeigen", "to show", ["verb"]),
            ("पड़ना", "verb", None, "fallen; müssen (mit Dativ)", "to fall; to have to", ["verb"]),
        ],
    ),
    (
        "hi_core_v1_l04",
        "Mensch, Familie & Körper",
        [
            ("आदमी", "noun", "m", "Mann; Mensch", "man; human being", ["mensch"]),
            ("औरत", "noun", "f", "Frau", "woman", ["mensch"]),
            ("बच्चा", "noun", "m", "Kind", "child", ["familie"]),
            ("लड़का", "noun", "m", "Junge, Knabe", "boy", ["mensch"]),
            ("लड़की", "noun", "f", "Mädchen", "girl", ["mensch"]),
            ("दोस्त", "noun", "m/f", "Freund, Freundin", "friend", ["mensch"]),
            ("परिवार", "noun", "m", "Familie", "family", ["familie"]),
            ("माँ", "noun", "f", "Mutter", "mother", ["familie"]),
            ("पिता", "noun", "m", "Vater", "father", ["familie"]),
            ("भाई", "noun", "m", "Bruder", "brother", ["familie"]),
            ("बहन", "noun", "f", "Schwester", "sister", ["familie"]),
            ("बेटा", "noun", "m", "Sohn", "son", ["familie"]),
            ("बेटी", "noun", "f", "Tochter", "daughter", ["familie"]),
            ("दादा", "noun", "m", "Grossvater (väterlicherseits)", "paternal grandfather", ["familie"]),
            ("दादी", "noun", "f", "Grossmutter (väterlicherseits)", "paternal grandmother", ["familie"]),
            ("पति", "noun", "m", "Ehemann", "husband", ["familie"]),
            ("पत्नी", "noun", "f", "Ehefrau", "wife", ["familie"]),
            ("लोग", "noun", "m", "Leute, Menschen", "people", ["mensch"]),
            ("नाम", "noun", "m", "Name", "name", ["mensch"]),
            ("शरीर", "noun", "m", "Körper", "body", ["koerper"]),
            ("सिर", "noun", "m", "Kopf", "head", ["koerper"]),
            ("आँख", "noun", "f", "Auge", "eye", ["koerper"]),
            ("कान", "noun", "m", "Ohr", "ear", ["koerper"]),
            ("नाक", "noun", "f", "Nase", "nose", ["koerper"]),
            ("मुँह", "noun", "m", "Mund; Gesicht", "mouth; face", ["koerper"]),
            ("दाँत", "noun", "m", "Zahn", "tooth", ["koerper"]),
            ("हाथ", "noun", "m", "Hand; Arm", "hand", ["koerper"]),
            ("पैर", "noun", "m", "Fuss; Bein", "foot; leg", ["koerper"]),
            ("दिल", "noun", "m", "Herz", "heart", ["koerper"]),
            ("पेट", "noun", "m", "Bauch, Magen", "stomach, belly", ["koerper"]),
            ("बाल", "noun", "m", "Haar", "hair", ["koerper"]),
            ("चेहरा", "noun", "m", "Gesicht", "face", ["koerper"]),
            ("ज़िंदगी", "noun", "f", "Leben", "life", ["mensch"]),
            ("जीवन", "noun", "m", "Leben", "life", ["mensch"]),
            ("उम्र", "noun", "f", "Alter, Lebensalter", "age, lifetime", ["mensch"]),
            ("मन", "noun", "m", "Geist, Sinn, Gemüt", "mind, heart", ["mensch"]),
            ("बात", "noun", "f", "Sache, Angelegenheit, Wort, Rede", "matter, thing, word, talk", ["alltag"]),
            ("मदद", "noun", "f", "Hilfe", "help, assistance", ["alltag"]),
            ("प्यार", "noun", "m", "Liebe, Zuneigung", "love, affection", ["mensch"]),
            ("अध्यापक", "noun", "m", "Lehrer", "teacher", ["beruf"]),
            ("छात्र", "noun", "m", "Schüler, Student", "student, pupil", ["beruf"]),
            ("भाषा", "noun", "f", "Sprache", "language", ["bildung"]),
            ("शब्द", "noun", "m", "Wort", "word", ["bildung"]),
        ],
    ),
    (
        "hi_core_v1_l05",
        "Alltag, Natur & Orte",
        [
            ("घर", "noun", "m", "Haus; Zuhause", "house; home", ["ort"]),
            ("कमरा", "noun", "m", "Zimmer, Raum", "room", ["ort"]),
            ("दरवाज़ा", "noun", "m", "Tür, Tor", "door", ["alltag"]),
            ("खिड़की", "noun", "f", "Fenster", "window", ["alltag"]),
            ("किताब", "noun", "f", "Buch", "book", ["bildung"]),
            ("काग़ज़", "noun", "m", "Papier; Dokument", "paper", ["alltag"]),
            ("क़लम", "noun", "f", "Stift, Schreibfeder", "pen", ["alltag"]),
            ("मेज़", "noun", "f", "Tisch", "table", ["alltag"]),
            ("कुरसी", "noun", "f", "Stuhl", "chair", ["alltag"]),
            ("पैसा", "noun", "m", "Geld; Paisa", "money; coin", ["alltag"]),
            ("रुपया", "noun", "m", "Rupie; Geld", "rupee; money", ["alltag"]),
            ("काम", "noun", "m", "Arbeit, Aufgabe", "work, task, job", ["alltag"]),
            ("शहर", "noun", "m", "Stadt", "city", ["ort"]),
            ("गाँव", "noun", "m", "Dorf", "village", ["ort"]),
            ("देश", "noun", "m", "Land, Staat", "country", ["ort"]),
            ("रास्ता", "noun", "m", "Weg, Pfad", "way, path, road", ["ort"]),
            ("सड़क", "noun", "f", "Strasse", "road, street", ["ort"]),
            ("बाज़ार", "noun", "m", "Markt", "market, bazaar", ["ort"]),
            ("स्कूल", "noun", "m", "Schule", "school", ["ort"]),
            ("अस्पताल", "noun", "m", "Spital, Krankenhaus", "hospital", ["ort"]),
            ("दुकान", "noun", "f", "Laden, Geschäft", "shop, store", ["ort"]),
            ("मंदिर", "noun", "m", "Tempel", "temple", ["ort"]),
            ("पानी", "noun", "m", "Wasser", "water", ["natur"]),
            ("आग", "noun", "f", "Feuer", "fire", ["natur"]),
            ("हवा", "noun", "f", "Luft; Wind", "air; wind", ["natur"]),
            ("ज़मीन", "noun", "f", "Erde, Boden, Land", "land, ground, earth", ["natur"]),
            ("आसमान", "noun", "m", "Himmel", "sky", ["natur"]),
            ("सूरज", "noun", "m", "Sonne", "sun", ["natur"]),
            ("चाँद", "noun", "m", "Mond", "moon", ["natur"]),
            ("तारा", "noun", "m", "Stern", "star", ["natur"]),
            ("पेड़", "noun", "m", "Baum", "tree", ["natur"]),
            ("फूल", "noun", "m", "Blume, Blüte", "flower", ["natur"]),
            ("पहाड़", "noun", "m", "Berg", "mountain", ["natur"]),
            ("नदी", "noun", "f", "Fluss", "river", ["natur"]),
            ("समुद्र", "noun", "m", "Meer, Ozean", "sea, ocean", ["natur"]),
            ("बारिश", "noun", "f", "Regen", "rain", ["natur"]),
            ("मौसम", "noun", "m", "Wetter; Jahreszeit", "weather; season", ["natur"]),
            ("रोटी", "noun", "f", "Brot, Fladenbrot", "bread, flatbread", ["essen"]),
            ("चावल", "noun", "m", "Reis", "rice", ["essen"]),
            ("दाल", "noun", "f", "Linsen, Linsengericht", "lentils, dal", ["essen"]),
            ("दूध", "noun", "m", "Milch", "milk", ["essen"]),
            ("चाय", "noun", "f", "Tee", "tea", ["essen"]),
            ("फल", "noun", "m", "Frucht, Obst", "fruit", ["essen"]),
            ("सब्ज़ी", "noun", "f", "Gemüse", "vegetable", ["essen"]),
            ("नमक", "noun", "m", "Salz", "salt", ["essen"]),
            ("चीनी", "noun", "f", "Zucker", "sugar", ["essen"]),
            ("कपड़ा", "noun", "m", "Kleidung; Stoff", "cloth; clothing", ["alltag"]),
            ("जूता", "noun", "m", "Schuh", "shoe", ["alltag"]),
            ("गाड़ी", "noun", "f", "Wagen, Auto, Zug", "vehicle, car, cart", ["alltag"]),
        ],
    ),
    (
        "hi_core_v1_l06",
        "Eigenschaften & Postpositionen",
        [
            ("में", "postp", None, "in, innerhalb (Postposition)", "in, inside (postposition)", ["postposition"]),
            ("से", "postp", None, "von, aus, seit, mit, durch (Postposition)", "from, by, with, than (postposition)", ["postposition"]),
            ("को", "postp", None, "zu, für, an (Dativ-/Akkusativ-Postposition)", "to, for (postposition)", ["postposition"]),
            ("का", "postp", None, "von, gehörig zu (Genitiv-Postposition)", "of, 's (postposition)", ["postposition"]),
            ("के लिए", "postp", None, "für, wegen (Postposition)", "for (postposition)", ["postposition"]),
            ("के साथ", "postp", None, "mit, zusammen mit", "with, together with", ["postposition"]),
            ("के पास", "postp", None, "bei, neben; haben (Besitz)", "near, beside; in possession of", ["postposition"]),
            ("अंदर", "adv", None, "innen, drinnen", "inside", ["ort"]),
            ("बाहर", "adv", None, "aussen, draussen", "outside", ["ort"]),
            ("ऊपर", "adv", None, "oben, über, hinauf", "above, up, on top", ["ort"]),
            ("नीचे", "adv", None, "unten, unter, hinunter", "below, down, under", ["ort"]),
            ("आगे", "adv", None, "vorne, voraus, weiter", "ahead, forward, in front", ["ort"]),
            ("पीछे", "adv", None, "hinten, hinterher", "behind, back", ["ort"]),
            ("पहले", "adv", None, "zuerst, vorher, früher", "first, before, earlier", ["zeit"]),
            ("बाद", "adv", None, "danach, später", "after, afterwards, later", ["zeit"]),
            ("बीच", "noun", "m", "Mitte, Zwischenraum", "middle, center, between", ["ort"]),
            ("बड़ा", "adj", None, "gross; älter", "big, large, great", ["adjektiv"]),
            ("छोटा", "adj", None, "klein; jünger", "small, little, young", ["adjektiv"]),
            ("नया", "adj", None, "neu", "new", ["adjektiv"]),
            ("पुराना", "adj", None, "alt (Dinge)", "old (non-living)", ["adjektiv"]),
            ("अच्छा", "adj", None, "gut; in Ordnung", "good, fine, nice", ["adjektiv"]),
            ("बुरा", "adj", None, "schlecht, böse", "bad, wicked", ["adjektiv"]),
            ("ख़राब", "adj", None, "schlecht, verdorben, defekt", "bad, spoiled, broken", ["adjektiv"]),
            ("सुंदर", "adj", None, "schön, hübsch", "beautiful, handsome", ["adjektiv"]),
            ("साफ़", "adj", None, "sauber, rein, klar", "clean, clear", ["adjektiv"]),
            ("गंदा", "adj", None, "schmutzig, dreckig", "dirty", ["adjektiv"]),
            ("आसान", "adj", None, "leicht, einfach", "easy, simple", ["adjektiv"]),
            ("मुश्किल", "adj", None, "schwierig, schwer", "difficult, hard", ["adjektiv"]),
            ("तेज़", "adj", None, "schnell; scharf", "fast, sharp, strong", ["adjektiv"]),
            ("धीमा", "adj", None, "langsam; leise", "slow; soft, gentle", ["adjektiv"]),
            ("गर्म", "adj", None, "warm, heiss", "hot, warm", ["adjektiv"]),
            ("ठंडा", "adj", None, "kalt, kühl", "cold, cool", ["adjektiv"]),
            ("लंबा", "adj", None, "lang; hochgewachsen", "long; tall", ["adjektiv"]),
            ("ऊँचा", "adj", None, "hoch, laut", "high, tall; loud", ["adjektiv"]),
            ("गहरा", "adj", None, "tief; intensiv", "deep", ["adjektiv"]),
            ("सस्ता", "adj", None, "billig, preiswert", "cheap, inexpensive", ["adjektiv"]),
            ("महंगा", "adj", None, "teuer", "expensive, costly", ["adjektiv"]),
            ("सही", "adj", None, "richtig, korrekt, wahr", "right, correct, true", ["adjektiv"]),
            ("ग़लत", "adj", None, "falsch, unrichtig", "wrong, incorrect", ["adjektiv"]),
            ("ख़ाली", "adj", None, "leer; frei", "empty; vacant", ["adjektiv"]),
            ("ख़ुश", "adj", None, "glücklich, froh, zufrieden", "happy, glad, pleased", ["adjektiv"]),
            ("उदास", "adj", None, "traurig, niedergeschlagen", "sad, gloomy", ["adjektiv"]),
            ("तैयार", "adj", None, "bereit, fertig", "ready, prepared", ["adjektiv"]),
            ("ज़रूरी", "adj", None, "nötig, wichtig", "necessary, important", ["adjektiv"]),
            ("भारी", "adj", None, "schwer (Gewicht)", "heavy", ["adjektiv"]),
            ("हल्का", "adj", None, "leicht (Gewicht); hell, sanft", "light (weight); mild", ["adjektiv"]),
        ],
    ),
]


def to_swiss_german(text: str) -> str:
    return text.replace("ß", "ss").replace("ẞ", "SS")


def ensure_cache_file(cache_dir: Path, filename: str) -> Path:
    cache_dir.mkdir(parents=True, exist_ok=True)
    target = cache_dir / filename
    if target.exists() and target.stat().st_size > 0:
        return target
    url = SOURCES[filename]
    tmp_target = cache_dir / f".{filename}.part"
    print(f"Downloading {url} -> {target}")
    req = urllib.request.Request(url, headers={"User-Agent": "Alexis-Build/1.0"})
    try:
        with urllib.request.urlopen(req, timeout=120) as resp, open(tmp_target, "wb") as out:
            while True:
                chunk = resp.read(1024 * 256)
                if not chunk:
                    break
                out.write(chunk)
        tmp_target.replace(target)
    except Exception:
        tmp_target.unlink(missing_ok=True)
        raise
    return target


def strip_nukta_for_dedup(word: str) -> str:
    nfd = unicodedata.normalize("NFD", word)
    return unicodedata.normalize("NFC", nfd.replace("\u093c", ""))


def clean_gloss(raw: str, is_german: bool = False, max_len: int = 130) -> str:
    txt = WIKI_PAREN_RE.sub("", raw)
    txt = WHITESPACE_RE.sub(" ", txt).strip(" ;,.")
    if is_german:
        txt = to_swiss_german(txt)
    if len(txt) <= max_len:
        return txt
    for sep in ("; ", ", "):
        parts = txt.split(sep)
        acc = ""
        for part in parts:
            cand = f"{acc}{sep}{part}" if acc else part
            if len(cand) <= max_len:
                acc = cand
            else:
                break
        if acc and len(acc) >= 10:
            return acc
    cut = txt[: max_len - 1].rsplit(" ", 1)[0].strip(" ;,.")
    return f"{cut}…" if cut else txt[:max_len]


def join_glosses(items: list[str], is_german: bool = False, max_items: int = 3, max_len: int = 130) -> str:
    seen: set[str] = set()
    selected: list[str] = []
    for raw in items:
        c = clean_gloss(raw, is_german=is_german, max_len=max_len)
        if not c:
            continue
        for piece in c.split("; "):
            p = piece.strip(" ;,.")
            if not p:
                continue
            k = p.lower()
            if k in seen:
                continue
            seen.add(k)
            cand = "; ".join([*selected, p])
            if selected and len(cand) > max_len:
                return "; ".join(selected)
            selected.append(p)
            if len(selected) >= max_items:
                return "; ".join(selected)
    return "; ".join(selected)


def load_de_hi_glosses(de_path: Path) -> dict[str, list[str]]:
    direct_hi: dict[str, list[str]] = collections.defaultdict(list)
    rev_hi: dict[str, list[str]] = collections.defaultdict(list)

    with gzip.open(de_path, "rt", encoding="utf-8") as fh:
        for line in fh:
            try:
                doc = json.loads(line)
            except json.JSONDecodeError:
                continue
            lc = (doc.get("lang_code") or "").lower()
            if lc == "hi":
                w = unicodedata.normalize("NFC", (doc.get("word") or "").strip())
                if not w or not PURE_DEVA_RE.match(w):
                    continue
                for s in doc.get("senses") or []:
                    if s.get("form_of") or s.get("alt_of"):
                        continue
                    for g in s.get("glosses") or []:
                        gl = clean_gloss(g, is_german=True, max_len=110)
                        if gl and not gl.lower().startswith(FORM_OF_PREFIXES):
                            direct_hi[w].append(gl)
            elif lc == "de":
                de_word = to_swiss_german((doc.get("word") or "").strip())
                if not de_word or len(de_word) > 48:
                    continue
                trs = list(doc.get("translations") or [])
                for sense in doc.get("senses") or []:
                    trs.extend(sense.get("translations") or [])
                for tr in trs:
                    tc = (tr.get("lang_code") or tr.get("code") or "").lower()
                    if tc != "hi":
                        continue
                    raw_tw = tr.get("word") or ""
                    for part in re.split(r"[/,;]", raw_tw):
                        tw = unicodedata.normalize("NFC", re.sub(r"\([^)]*\)", "", part).strip())
                        if tw and PURE_DEVA_RE.match(tw):
                            rev_hi[tw].append(de_word)

    merged: dict[str, list[str]] = collections.defaultdict(list)
    for k, vals in direct_hi.items():
        merged[k].extend(vals)
    for k, vals in rev_hi.items():
        merged[k].extend(vals)
    return merged


def extract_kaikki_hi_gender(doc: dict[str, Any]) -> str | None:
    tags: set[str] = set()
    for s in doc.get("senses") or []:
        tags.update(t.lower() for t in (s.get("tags") or []))
    heads = " ".join((h.get("expansion") or "") for h in (doc.get("head_templates") or []))
    has_m = "masculine" in tags or bool(re.search(r"\)\s*\bm\b", heads))
    has_f = "feminine" in tags or bool(re.search(r"\)\s*\bf\b", heads))
    if has_m and has_f:
        return "m/f"
    if has_m:
        return "m"
    if has_f:
        return "f"
    return None


def load_kaikki_hindi(path: Path) -> dict[str, list[dict[str, Any]]]:
    by_word: dict[str, list[dict[str, Any]]] = collections.defaultdict(list)
    with open(path, encoding="utf-8") as fh:
        for line in fh:
            doc = json.loads(line)
            word = unicodedata.normalize("NFC", (doc.get("word") or "").strip())
            raw_pos = (doc.get("pos") or "").lower()
            if not word or raw_pos in SKIP_KAIKKI_POS:
                continue
            pos = POS_MAP.get(raw_pos)
            if not pos:
                continue

            glosses: list[str] = []
            for sense in doc.get("senses") or []:
                tags = set(sense.get("tags") or [])
                if sense.get("form_of") or sense.get("alt_of") or (tags & {"form-of", "alt-of"}):
                    continue
                for g in sense.get("glosses") or []:
                    gl = clean_gloss(g, is_german=False, max_len=125)
                    if gl and not gl.lower().startswith(FORM_OF_PREFIXES):
                        glosses.append(gl)
            if not glosses:
                continue

            gender = extract_kaikki_hi_gender(doc) if pos == "noun" else None
            by_word[word].append(
                {
                    "word": word,
                    "pos": pos,
                    "gender": gender,
                    "glosses": glosses,
                }
            )
    return by_word


def compute_hindi_translit_batch(lemmas: list[str], cache_dir: Path = DEFAULT_CACHE_DIR) -> list[str]:
    """Transliterate Hindi Devanagari lemmas via Alexis' exact iastCore.ts."""
    js_script = r"""
const fs = require("node:fs");
const path = require("node:path");
const ts = require("typescript");

async function main() {
  const root = process.argv[1];
  const inputPath = process.argv[2];
  const src = fs.readFileSync(path.join(root, "src/services/iastCore.ts"), "utf8");
  const compiled = ts.transpileModule(src, {
    compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 },
  }).outputText;
  const mod = await import("data:text/javascript;base64," + Buffer.from(compiled, "utf8").toString("base64"));
  const lemmas = JSON.parse(fs.readFileSync(inputPath, "utf8"));
  process.stdout.write(JSON.stringify(lemmas.map((l) => mod.transliterateDevanagariToIast(l, "hi"))));
}
main().catch((err) => { console.error(err); process.exit(1); });
"""
    cache_dir.mkdir(parents=True, exist_ok=True)
    tmp_json = cache_dir / "_hi_lemmas_tmp.json"
    tmp_json.write_text(json.dumps(lemmas, ensure_ascii=False), encoding="utf-8")
    try:
        proc = subprocess.run(
            ["node", "--input-type=commonjs", "-e", js_script, str(ROOT_DIR), str(tmp_json)],
            check=True,
            capture_output=True,
            text=True,
        )
    finally:
        tmp_json.unlink(missing_ok=True)
    return json.loads(proc.stdout)


def main() -> None:
    parser = argparse.ArgumentParser(description="Build data/corpora/hi_core.json")
    parser.add_argument("--cache-dir", type=Path, default=DEFAULT_CACHE_DIR)
    parser.add_argument("--output", type=Path, default=OUT_PATH)
    args = parser.parse_args()

    leipzig_path = ensure_cache_file(args.cache_dir, "hin_mixed_2019_100K.tar.gz")
    ka_path = ensure_cache_file(args.cache_dir, "kaikki-Hindi.jsonl")
    de_path = ensure_cache_file(args.cache_dir, "de-extract.jsonl.gz")

    print("Loading German Wiktionary Hindi glosses...")
    de_hi_map = load_de_hi_glosses(de_path)
    print(f"  DE Hindi keys: {len(de_hi_map)}")

    print("Loading Kaikki Hindi lexicon...")
    ka_by_word = load_kaikki_hindi(ka_path)
    print(f"  Kaikki Hindi lemmas: {len(ka_by_word)}")

    seen_dedup: set[str] = set()
    band1_lessons_data: list[tuple[str, str, list[dict[str, Any]]]] = []

    for les_id, les_title, rows in BAND1_UNITS:
        les_entries: list[dict[str, Any]] = []
        for raw_lemma, pos, exp_gender, de_gloss, fallback_en, tags in rows:
            lemma = unicodedata.normalize("NFC", raw_lemma.strip())
            dedup_key = strip_nukta_for_dedup(lemma)
            if dedup_key in seen_dedup:
                continue
            seen_dedup.add(dedup_key)

            ka_recs = ka_by_word.get(lemma, [])
            matched = next((r for r in ka_recs if r["pos"] == pos), None) or (ka_recs[0] if ka_recs else None)
            gender = exp_gender
            if pos == "noun" and not gender and matched:
                gender = matched["gender"]
            if pos == "noun" and gender not in ("m", "f", "m/f"):
                raise ValueError(f"Missing gender for Band 1 noun: {lemma}")

            en_meaning = (
                join_glosses(matched["glosses"], is_german=False, max_items=3, max_len=125)
                if matched
                else ""
            ) or fallback_en

            de_clean = to_swiss_german(de_gloss.strip())
            les_entries.append(
                {
                    "lemma_native": lemma,
                    "pos": pos,
                    "gender": gender if pos == "noun" else None,
                    "definitions": [
                        {"lang": "de", "meaning": de_clean},
                        {"lang": "en", "meaning": en_meaning},
                    ],
                    "tags": ["grundstufe", *tags],
                }
            )
        band1_lessons_data.append((les_id, les_title, les_entries))

    print("Ranking Leipzig Hindi words for Bands 2 & 3...")
    freq_items: list[tuple[int, str, dict[str, Any]]] = []
    with tarfile.open(leipzig_path, "r:gz") as tf:
        wf = tf.extractfile("hin_mixed_2019_100K/hin_mixed_2019_100K-words.txt")
        if wf is None:
            raise RuntimeError("Missing words.txt in Leipzig tarball")
        for line in wf:
            parts = line.decode("utf-8", "ignore").strip().split("\t")
            if len(parts) < 3:
                continue
            w = unicodedata.normalize("NFC", parts[1].strip())
            if not PURE_DEVA_RE.match(w) or len(w) <= 1:
                continue
            dedup_key = strip_nukta_for_dedup(w)
            if dedup_key in seen_dedup:
                continue
            recs = ka_by_word.get(w)
            if not recs:
                continue
            # Prefer records that have gender when noun; skip nouns lacking verified gender
            valid_recs = [r for r in recs if r["pos"] != "noun" or r["gender"] in ("m", "f", "m/f")]
            if not valid_recs:
                continue
            rec = valid_recs[0]
            try:
                cnt = int(parts[2])
            except ValueError:
                continue
            seen_dedup.add(dedup_key)
            freq_items.append((cnt, w, rec))

    freq_items.sort(key=lambda x: (-x[0], x[1]))
    top_ext = freq_items[:1000]
    if len(top_ext) < 1000:
        raise RuntimeError(f"Expected >= 1000 Leipzig+Kaikki extension lemmas, got {len(top_ext)}")

    ext_entries: list[dict[str, Any]] = []
    for _cnt, w, rec in top_ext:
        en_meaning = join_glosses(rec["glosses"], is_german=False, max_items=3, max_len=125)
        if not en_meaning:
            continue
        de_list = de_hi_map.get(w) or de_hi_map.get(strip_nukta_for_dedup(w)) or []
        de_meaning = join_glosses(de_list, is_german=True, max_items=3, max_len=120)
        defs: list[dict[str, str]] = []
        if de_meaning:
            defs.append({"lang": "de", "meaning": de_meaning})
        defs.append({"lang": "en", "meaning": en_meaning})
        ext_entries.append(
            {
                "lemma_native": w,
                "pos": rec["pos"],
                "gender": rec["gender"] if rec["pos"] == "noun" else None,
                "definitions": defs,
                "tags": ["frequenz", "leipzig"],
            }
        )

    band2_raw = ext_entries[:500]
    band3_raw = ext_entries[500:1000]

    all_lemmas = (
        [e["lemma_native"] for _, _, rows in band1_lessons_data for e in rows]
        + [e["lemma_native"] for e in band2_raw]
        + [e["lemma_native"] for e in band3_raw]
    )
    print(f"Transliterating {len(all_lemmas)} Hindi lemmas via iastCore.ts...")
    translits = compute_hindi_translit_batch(all_lemmas, cache_dir=args.cache_dir)

    volumes = [
        {
            "id": "hi_core_v1",
            "corpus_id": "hi-core",
            "title": "Thematischer Grundwortschatz",
            "sort_order": 1,
            "level": "Grundstufe",
        },
        {
            "id": "hi_core_v2",
            "corpus_id": "hi-core",
            "title": "Frequenz-Aufbau I",
            "sort_order": 2,
            "level": "Mittelstufe",
        },
        {
            "id": "hi_core_v3",
            "corpus_id": "hi-core",
            "title": "Frequenz-Aufbau II",
            "sort_order": 3,
            "level": "Aufbaustufe",
        },
    ]

    lessons: list[dict[str, Any]] = []
    entries: list[dict[str, Any]] = []
    idx = 0

    for li, (les_id, les_title, rows) in enumerate(band1_lessons_data, start=1):
        lessons.append(
            {
                "id": les_id,
                "volume_id": "hi_core_v1",
                "lesson_number": li,
                "title": les_title,
                "sort_order": li,
            }
        )
        for item in rows:
            entries.append(
                {
                    "id": f"hi_core_{idx + 1:04d}",
                    "corpus_id": "hi-core",
                    "volume_id": "hi_core_v1",
                    "lesson_id": les_id,
                    "lemma_native": item["lemma_native"],
                    "lemma_translit": translits[idx],
                    "pos": item["pos"],
                    "gender": item["gender"],
                    "definitions": item["definitions"],
                    "tags": item["tags"],
                }
            )
            idx += 1

    def emit_freq_band(items: list[dict[str, Any]], vol_id: str, block_offset: int) -> None:
        nonlocal idx
        num_lessons = (len(items) + 49) // 50
        for li in range(num_lessons):
            les_num = li + 1
            block_num = block_offset + les_num
            les_id = f"{vol_id}_l{les_num:02d}"
            lessons.append(
                {
                    "id": les_id,
                    "volume_id": vol_id,
                    "lesson_number": les_num,
                    "title": f"Frequenzblock {block_num}",
                    "sort_order": les_num,
                }
            )
            for item in items[li * 50 : (li + 1) * 50]:
                entries.append(
                    {
                        "id": f"hi_core_{idx + 1:04d}",
                        "corpus_id": "hi-core",
                        "volume_id": vol_id,
                        "lesson_id": les_id,
                        "lemma_native": item["lemma_native"],
                        "lemma_translit": translits[idx],
                        "pos": item["pos"],
                        "gender": item["gender"],
                        "definitions": item["definitions"],
                        "tags": item["tags"],
                    }
                )
                idx += 1

    emit_freq_band(band2_raw, "hi_core_v2", 0)
    emit_freq_band(band3_raw, "hi_core_v3", 10)

    bundle = {
        "corpus": {
            "id": "hi-core",
            "title": "Hindi — Grund- & Aufbauwortschatz",
            "lang_code": "hi",
            "script": "Deva",
            "target_lang": "de",
            "description": "Lehrbuchneutraler Hindi-Wortschatz: thematischer Einstieg (Band 1) und frequenzbasierter Aufbau (Bände 2–3) aus offenen Quellen (DE/EN).",
            "license": "CC BY-SA 4.0",
            "source_attribution": "Leipzig Corpora Collection Hindi (CC BY 4.0), Wiktionary via Kaikki.org (CC BY-SA 4.0).",
            "source_url": "https://corpora.uni-leipzig.de/",
        },
        "volumes": volumes,
        "lessons": lessons,
        "entries": entries,
    }

    args.output.parent.mkdir(parents=True, exist_ok=True)
    args.output.write_text(json.dumps(bundle, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")

    for vid in ("hi_core_v1", "hi_core_v2", "hi_core_v3"):
        sub = [e for e in entries if e["volume_id"] == vid]
        de_cov = sum(1 for e in sub if any(d["lang"] == "de" for d in e["definitions"]))
        en_cov = sum(1 for e in sub if any(d["lang"] == "en" for d in e["definitions"]))
        print(f"  {vid}: {len(sub)} entries | DE={de_cov} ({100*de_cov/len(sub):.1f}%) | EN={en_cov} ({100*en_cov/len(sub):.1f}%)")
    print(f"Wrote {len(entries)} entries to {args.output} ({args.output.stat().st_size / 1024:.1f} KB)")


if __name__ == "__main__":
    main()
