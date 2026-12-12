#!/usr/bin/env python3
"""Build scripts for Alexis' neutral Ancient Greek corpus (`grc_core.json`).

Sources (all openly licensed):
- Dickinson College Commentaries Greek Core (CC BY-SA 3.0)
- Nabu / GLAUx Ancient Greek lemma frequencies (CC BY-SA 4.0)
- Wiktionary Ancient Greek & German extracts via Kaikki.org (CC BY-SA 4.0)
"""

from __future__ import annotations

import argparse
import collections
import csv
import gzip
import json
import re
import subprocess
import unicodedata
import urllib.request
from pathlib import Path
from typing import Any

ROOT_DIR = Path(__file__).resolve().parent.parent
OUT_PATH = ROOT_DIR / "data" / "corpora" / "grc_core.json"
DEFAULT_CACHE_DIR = Path("/tmp/alexis-build-cache")

SOURCES = {
    "greek-core-list.csv": "https://dcc.dickinson.edu/greek-core-list.csv",
    "nabu-grc-lemmas.csv": "https://raw.githubusercontent.com/arvicco/nabu-data/main/grc/form-lemma/lemmas.csv",
    "kaikki-AncientGreek.jsonl": "https://kaikki.org/dictionary/Ancient%20Greek/kaikki.org-dictionary-AncientGreek.jsonl",
    "de-extract.jsonl.gz": "https://kaikki.org/dictionary/downloads/de/de-extract.jsonl.gz",
}

PURE_GREEK_RE = re.compile(r"^[\u0370-\u03FF\u1F00-\u1FFF]+$")
WHITESPACE_RE = re.compile(r"\s+")
WIKI_PAREN_RE = re.compile(r"\s*\[[^\]]*\]|\^\([^)]*\)|\^☆")
COMBINING_LENGTH_RE = re.compile(r"[\u0304\u0306]")

FORM_OF_PREFIXES = (
    "inflection of ",
    "alternative form of ",
    "alternative spelling of ",
    "plural of ",
    "nominative ",
    "genitive ",
    "dative ",
    "accusative ",
    "vocative ",
    "aorist ",
    "imperfect ",
    "future ",
    "perfect ",
    "pluperfect ",
    "participle of ",
    "feminine of ",
    "neuter of ",
    "masculine of ",
    "comparative degree of ",
    "superlative degree of ",
    "ionic form of ",
    "doric form of ",
    "aeolic form of ",
    "epic form of ",
    "attic form of ",
    "contraction of ",
    "koine form of ",
    "minuskel des ",
    "majuskel des ",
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
    "contraction",
    "letter",
    "syllable",
    "phrase",
    "proverb",
}

POS_MAP = {
    "noun": "noun",
    "verb": "verb",
    "adj": "adj",
    "adv": "adv",
    "pron": "pron",
    "det": "pron",
    "prep": "prep",
    "conj": "conj",
    "particle": "part",
    "part": "part",
    "num": "num",
    "intj": "interj",
    "article": "ind",
}


def to_swiss_german(text: str) -> str:
    """Enforce Swiss German orthography (no Eszett)."""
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


def normalize_greek_word(text: str) -> str:
    cleaned = COMBINING_LENGTH_RE.sub("", unicodedata.normalize("NFD", text))
    return unicodedata.normalize("NFC", cleaned).strip()


def clean_gloss(raw: str, is_german: bool = False, max_len: int = 135) -> str:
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
        if acc and len(acc) >= 12:
            return acc
    cut = txt[: max_len - 1].rsplit(" ", 1)[0].strip(" ;,.")
    return f"{cut}…" if cut else txt[:max_len]


def join_glosses(items: list[str], is_german: bool = False, max_items: int = 3, max_len: int = 135) -> str:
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


def load_de_glosses(de_path: Path) -> tuple[dict[tuple[str, str], list[str]], dict[str, list[str]]]:
    """Load German glosses from direct de.wiktionary grc entries and de->grc translation tables."""
    direct_by_pos: dict[tuple[str, str], list[str]] = collections.defaultdict(list)
    direct_any: dict[str, list[str]] = collections.defaultdict(list)
    rev_any: dict[str, list[str]] = collections.defaultdict(list)

    with gzip.open(de_path, "rt", encoding="utf-8") as fh:
        for line in fh:
            try:
                doc = json.loads(line)
            except json.JSONDecodeError:
                continue
            lc = (doc.get("lang_code") or "").lower()
            if lc == "grc":
                word = normalize_greek_word(doc.get("word") or "")
                if not word or not PURE_GREEK_RE.match(word):
                    continue
                pos = POS_MAP.get((doc.get("pos") or "").lower(), "")
                glosses: list[str] = []
                for sense in doc.get("senses") or []:
                    if sense.get("form_of") or sense.get("alt_of"):
                        continue
                    for g in sense.get("glosses") or []:
                        gl = clean_gloss(g, is_german=True, max_len=110)
                        if gl and not gl.lower().startswith(FORM_OF_PREFIXES):
                            glosses.append(gl)
                if glosses:
                    key_w = word.lower()
                    if pos:
                        direct_by_pos[(key_w, pos)].extend(glosses)
                    direct_any[key_w].extend(glosses)
            elif lc == "de":
                de_word = to_swiss_german((doc.get("word") or "").strip())
                if not de_word or len(de_word) > 48:
                    continue
                trs = list(doc.get("translations") or [])
                for sense in doc.get("senses") or []:
                    trs.extend(sense.get("translations") or [])
                for tr in trs:
                    tc = (tr.get("lang_code") or tr.get("code") or "").lower()
                    if tc != "grc":
                        continue
                    raw_tw = tr.get("word") or ""
                    for part in re.split(r"[/,;]", raw_tw):
                        tw = normalize_greek_word(re.sub(r"\([^)]*\)", "", part))
                        if tw and PURE_GREEK_RE.match(tw):
                            rev_any[tw.lower()].append(de_word)

    merged_any: dict[str, list[str]] = collections.defaultdict(list)
    for k, vals in direct_any.items():
        merged_any[k].extend(vals)
    for k, vals in rev_any.items():
        merged_any[k].extend(vals)
    return direct_by_pos, merged_any


def extract_kaikki_gender(doc: dict[str, Any]) -> str | None:
    tags: set[str] = set()
    for s in doc.get("senses") or []:
        tags.update(t.lower() for t in (s.get("tags") or []))
    heads = " ".join((h.get("expansion") or "") for h in (doc.get("head_templates") or []))
    has_m = "masculine" in tags or bool(re.search(r"\)\s*(?:or\s*)?\bm\b", heads))
    has_f = "feminine" in tags or bool(re.search(r"\)\s*(?:or\s*)?\bf\b", heads))
    has_n = "neuter" in tags or bool(re.search(r"\)\s*(?:or\s*)?\bn\b", heads))
    if "m or f" in heads or (has_m and has_f and not has_n):
        return "m/f"
    if has_m:
        return "m"
    if has_f:
        return "f"
    if has_n:
        return "n"
    return None


def load_kaikki_grc(path: Path) -> tuple[dict[tuple[str, str], dict[str, Any]], dict[str, list[dict[str, Any]]]]:
    by_word_pos: dict[tuple[str, str], dict[str, Any]] = {}
    by_word: dict[str, list[dict[str, Any]]] = collections.defaultdict(list)

    with open(path, encoding="utf-8") as fh:
        for line in fh:
            doc = json.loads(line)
            raw_word = doc.get("word") or ""
            word = normalize_greek_word(raw_word)
            raw_pos = (doc.get("pos") or "").lower()
            if not word or not PURE_GREEK_RE.match(word) or raw_pos in SKIP_KAIKKI_POS:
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

            gender = extract_kaikki_gender(doc) if pos == "noun" else None
            if pos == "noun" and not gender:
                continue

            record = {
                "word": word,
                "pos": pos,
                "gender": gender,
                "glosses": glosses,
            }
            key = word.lower()
            if (key, pos) not in by_word_pos:
                by_word_pos[(key, pos)] = record
            by_word[key].append(record)

    return by_word_pos, by_word


def map_dcc_pos(raw_pos: str, has_article: bool, ka_records: list[dict[str, Any]]) -> str:
    p = raw_pos.lower().strip()
    if "noun" in p:
        if not has_article:
            for rec in ka_records:
                if rec["pos"] in ("adj", "pron"):
                    return rec["pos"]
            return "adj"
        return "noun"
    if "verb" in p:
        return "verb"
    if "adjective" in p or "numeral" in p:
        return "num" if "numeral" in p and "adjective" not in p else "adj"
    if "adverb" in p:
        return "adv"
    if "pronoun" in p:
        return "pron"
    if "preposition" in p:
        return "prep"
    if "conjunction" in p:
        return "conj"
    if "particle" in p:
        return "part"
    if "interjection" in p:
        return "interj"
    if "article" in p:
        return "ind"
    return "ind"


def parse_dcc_row(
    row: dict[str, str],
    ka_by_word: dict[str, list[dict[str, Any]]],
) -> dict[str, Any] | None:
    hw_raw = unicodedata.normalize("NFC", (row.get("Headword") or "").strip())
    if not hw_raw:
        return None

    # Strip dialect parens at end for parsing article & principal parts
    hw_main = re.sub(r"\s*\([^)]*\)\s*$", "", hw_raw).strip()

    # Check trailing article markers (e.g. "λόγος λόγου, ὁ", "πόλεμος πολέμου ὁ", "θεός θεοῦ, ὁ/ἡ")
    art_match = re.search(
        r"(?:,|\s)+(ὁ/ἡ|ὁ|ἡ|τό|οἱ|αἱ|τά)\s*$",
        hw_main,
    )
    gender: str | None = None
    has_article = False
    if art_match:
        has_article = True
        art = art_match.group(1)
        if art == "ὁ/ἡ":
            gender = "m/f"
        elif art in ("ὁ", "οἱ"):
            gender = "m"
        elif art in ("ἡ", "αἱ"):
            gender = "f"
        elif art in ("τό", "τά"):
            gender = "n"

    # Special multi-word correlative / article patterns
    note: str | None = None
    if hw_raw.startswith("ὁ ἡ τό"):
        lemma = "ὁ"
        note = "ὁ, ἡ, τό"
    elif "..." in hw_raw or "…" in hw_raw:
        correl = hw_raw.replace("...", " … ").replace("…", " … ")
        first = re.split(r"[\s.…]+", hw_raw)[0].strip()
        lemma = normalize_greek_word(first)
        note = correl
    else:
        first_tok = re.split(r"[,(\s]+", hw_main)[0].strip()
        lemma = normalize_greek_word(first_tok)
        if "," in hw_main or " " in hw_main:
            # Store brief citation cue (e.g. "λόγος, λόγου, ὁ") if distinct and concise
            if len(hw_main) <= 72 and hw_main != lemma:
                note = hw_main

    if not lemma or not PURE_GREEK_RE.match(lemma):
        return None

    ka_records = ka_by_word.get(lemma.lower(), [])
    pos = map_dcc_pos(row.get("Part of Speech") or "", has_article, ka_records)
    if pos == "noun" and not gender:
        for rec in ka_records:
            if rec["pos"] == "noun" and rec["gender"]:
                gender = rec["gender"]
                break
        if not gender:
            return None

    en_gloss = clean_gloss(row.get("DEFINITION") or "", is_german=False, max_len=140)
    if not en_gloss:
        return None

    sem_group = (row.get("SEMANTIC GROUP") or "").strip().lower()
    sem_slug = re.sub(r"[^a-z0-9]+", "-", sem_group).strip("-")
    tags = ["dcc-core"]
    if sem_slug:
        tags.append(sem_slug)

    return {
        "lemma_native": lemma,
        "pos": pos,
        "gender": gender if pos == "noun" else None,
        "en_meaning": en_gloss,
        "note": note,
        "tags": tags,
    }


def compute_greek_translit_batch(lemmas: list[str], cache_dir: Path = DEFAULT_CACHE_DIR) -> list[str]:
    """Transliterate Ancient Greek lemmas using Alexis' exact greekTransliteration.ts."""
    js_script = r"""
const fs = require("node:fs");
const path = require("node:path");
const ts = require("typescript");

async function main() {
  const root = process.argv[1];
  const inputPath = process.argv[2];
  const src = fs.readFileSync(path.join(root, "src/services/greekTransliteration.ts"), "utf8");
  const compiled = ts.transpileModule(src, {
    compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 },
  }).outputText;
  const mod = await import("data:text/javascript;base64," + Buffer.from(compiled, "utf8").toString("base64"));
  const lemmas = JSON.parse(fs.readFileSync(inputPath, "utf8"));
  process.stdout.write(JSON.stringify(lemmas.map((l) => mod.greekToLatinTranslit(l))));
}
main().catch((err) => { console.error(err); process.exit(1); });
"""
    cache_dir.mkdir(parents=True, exist_ok=True)
    tmp_json = cache_dir / "_grc_lemmas_tmp.json"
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
    parser = argparse.ArgumentParser(description="Build data/corpora/grc_core.json")
    parser.add_argument("--cache-dir", type=Path, default=DEFAULT_CACHE_DIR)
    parser.add_argument("--output", type=Path, default=OUT_PATH)
    args = parser.parse_args()

    dcc_path = ensure_cache_file(args.cache_dir, "greek-core-list.csv")
    nabu_path = ensure_cache_file(args.cache_dir, "nabu-grc-lemmas.csv")
    ka_path = ensure_cache_file(args.cache_dir, "kaikki-AncientGreek.jsonl")
    de_path = ensure_cache_file(args.cache_dir, "de-extract.jsonl.gz")

    print("Loading German Wiktionary glosses...")
    de_by_pos, de_any = load_de_glosses(de_path)
    print(f"  DE entries indexed: pos_keys={len(de_by_pos)}, any_keys={len(de_any)}")

    print("Loading Kaikki Ancient Greek lexicon...")
    ka_by_pos, ka_by_word = load_kaikki_grc(ka_path)
    print(f"  Kaikki clean lemmas: {len(ka_by_word)}")

    with open(dcc_path, encoding="utf-8") as fh:
        dcc_rows = list(csv.DictReader(fh))
    dcc_rows.sort(key=lambda r: int(r["FREQUENCY RANK"]) if (r.get("FREQUENCY RANK") or "").isdigit() else 99999)

    seen_lemmas: set[str] = set()
    dcc_items: list[dict[str, Any]] = []
    for row in dcc_rows:
        parsed = parse_dcc_row(row, ka_by_word)
        if not parsed:
            continue
        k = parsed["lemma_native"].lower()
        if k in seen_lemmas:
            continue
        seen_lemmas.add(k)

        de_list = de_by_pos.get((k, parsed["pos"])) or de_any.get(k) or []
        de_meaning = join_glosses(de_list, is_german=True, max_items=3, max_len=125)
        defs: list[dict[str, str]] = []
        if de_meaning:
            de_def: dict[str, str] = {"lang": "de", "meaning": de_meaning}
            if parsed["note"]:
                de_def["notes"] = parsed["note"]
            defs.append(de_def)
        en_def: dict[str, str] = {"lang": "en", "meaning": parsed["en_meaning"]}
        if parsed["note"]:
            en_def["notes"] = parsed["note"]
        defs.append(en_def)
        parsed["definitions"] = defs
        dcc_items.append(parsed)

    # First 500 -> Band 1 (10 x 50); remaining DCC items start Band 2
    band1_items = dcc_items[:500]
    overflow_dcc = dcc_items[500:]

    print("Ranking Nabu Ancient Greek lemmas...")
    nabu_counts: dict[str, int] = collections.Counter()
    with open(nabu_path, encoding="utf-8") as fh:
        for row in csv.DictReader(fh):
            lem = normalize_greek_word(row.get("Lemma") or "")
            if not lem or not PURE_GREEK_RE.match(lem):
                continue
            try:
                cnt = int(row.get("Count") or 0)
            except ValueError:
                cnt = 0
            if cnt > 0:
                nabu_counts[lem] += cnt

    extension_items: list[dict[str, Any]] = list(overflow_dcc)
    need_total = 2500 - len(band1_items)
    for lem, _cnt in sorted(nabu_counts.items(), key=lambda x: (-x[1], x[0])):
        if len(extension_items) >= need_total:
            break
        k = lem.lower()
        if k in seen_lemmas:
            continue
        records = ka_by_word.get(k)
        if not records:
            continue
        # Pick primary sense (prefer noun/verb/adj/adv over obscure)
        rec = records[0]
        en_meaning = join_glosses(rec["glosses"], is_german=False, max_items=3, max_len=130)
        if not en_meaning:
            continue
        seen_lemmas.add(k)
        de_list = de_by_pos.get((k, rec["pos"])) or de_any.get(k) or []
        de_meaning = join_glosses(de_list, is_german=True, max_items=3, max_len=125)
        defs = []
        if de_meaning:
            defs.append({"lang": "de", "meaning": de_meaning})
        defs.append({"lang": "en", "meaning": en_meaning})
        extension_items.append(
            {
                "lemma_native": rec["word"],
                "pos": rec["pos"],
                "gender": rec["gender"],
                "definitions": defs,
                "tags": ["nabu-glaux"],
            }
        )

    band2_items = extension_items[:1000]
    band3_items = extension_items[1000:2000]
    all_raw = band1_items + band2_items + band3_items

    print(f"Transliterating {len(all_raw)} Greek lemmas via greekTransliteration.ts...")
    translits = compute_greek_translit_batch([x["lemma_native"] for x in all_raw], cache_dir=args.cache_dir)

    volumes = [
        {
            "id": "grc_core_v1",
            "corpus_id": "grc-core",
            "title": "Kernwortschatz (Top 500)",
            "sort_order": 1,
            "level": "Frequenz 1–500",
        },
        {
            "id": "grc_core_v2",
            "corpus_id": "grc-core",
            "title": "Aufbauwortschatz I (501–1500)",
            "sort_order": 2,
            "level": "Frequenz 501–1500",
        },
        {
            "id": "grc_core_v3",
            "corpus_id": "grc-core",
            "title": "Aufbauwortschatz II (1501–2500)",
            "sort_order": 3,
            "level": "Frequenz 1501–2500",
        },
    ]

    lessons: list[dict[str, Any]] = []
    entries: list[dict[str, Any]] = []
    idx = 0

    def emit_band(items: list[dict[str, Any]], vol_id: str, chunk_size: int, rank_offset: int) -> None:
        nonlocal idx
        num_lessons = (len(items) + chunk_size - 1) // chunk_size
        for li in range(num_lessons):
            les_num = li + 1
            les_id = f"{vol_id}_l{les_num:02d}"
            start_r = rank_offset + li * chunk_size + 1
            chunk = items[li * chunk_size : (li + 1) * chunk_size]
            end_r = start_r + len(chunk) - 1
            lessons.append(
                {
                    "id": les_id,
                    "volume_id": vol_id,
                    "lesson_number": les_num,
                    "title": f"Ränge {start_r}–{end_r}",
                    "sort_order": les_num,
                }
            )
            for item in chunk:
                entries.append(
                    {
                        "id": f"grc_core_{idx + 1:04d}",
                        "corpus_id": "grc-core",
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

    emit_band(band1_items, "grc_core_v1", 50, 0)
    emit_band(band2_items, "grc_core_v2", 100, 500)
    emit_band(band3_items, "grc_core_v3", 100, 1500)

    bundle = {
        "corpus": {
            "id": "grc-core",
            "title": "Altgriechisch — Grund- & Aufbauwortschatz",
            "lang_code": "grc",
            "script": "Grek",
            "target_lang": "de",
            "description": "Lehrbuchneutraler altgriechischer Frequenzwortschatz (DCC Kernwortschatz Top 500 + Nabu/GLAUx-Frequenzaufbau, zweisprachig DE/EN).",
            "license": "CC BY-SA 4.0",
            "source_attribution": "Dickinson College Commentaries Greek Core (CC BY-SA 3.0), Nabu / GLAUx Ancient Greek lemma frequencies (CC BY-SA 4.0), Wiktionary via Kaikki.org (CC BY-SA 4.0).",
            "source_url": "https://dcc.dickinson.edu/greek-core-list",
        },
        "volumes": volumes,
        "lessons": lessons,
        "entries": entries,
    }

    args.output.parent.mkdir(parents=True, exist_ok=True)
    args.output.write_text(json.dumps(bundle, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")

    for vid in ("grc_core_v1", "grc_core_v2", "grc_core_v3"):
        sub = [e for e in entries if e["volume_id"] == vid]
        de_cov = sum(1 for e in sub if any(d["lang"] == "de" for d in e["definitions"]))
        en_cov = sum(1 for e in sub if any(d["lang"] == "en" for d in e["definitions"]))
        print(f"  {vid}: {len(sub)} entries | DE={de_cov} ({100*de_cov/len(sub):.1f}%) | EN={en_cov} ({100*en_cov/len(sub):.1f}%)")
    print(f"Wrote {len(entries)} entries to {args.output} ({args.output.stat().st_size / 1024:.1f} KB)")


if __name__ == "__main__":
    main()
