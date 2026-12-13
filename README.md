# Alexis (Ἀλέξις / Lexis)

> Vocabulary trainer, corpus reader, and dictionary hub for Hindi, Sanskrit, and Ancient Greek — built on an extensible core.

Alexis is an offline-capable, corpus-driven vocabulary learning platform tailored for **Hindi**, **Sanskrit**, and **Ancient Greek**, with a modular language-profile architecture that is easy to extend to additional languages. It separates neutral, openly licensed frequency and thematic core corpora (`grc-core`, `hi-core`, `payer-sanskrit`) from external dictionary lookup providers (Wiktionary, Logeion, LSJ, Perseus, Gottwein, DSAL McGregor/Platts, Cologne Monier-Williams & Böhtlingk).

---

## Key Pillars

1. **Pluggable & Neutral Corpora**
   - Built-in openly licensed core corpora for **Ancient Greek** (`grc_core.json`, 2,500 entries, `CC BY-SA 4.0`) and **Hindi** (`hi_core.json`, 1,276 entries, `CC BY-SA 4.0`), generated reproducibly by `scripts/build_greek_core.py` and `scripts/build_hindi_core.py`.
   - Includes the **Sanskrit Course by Prof. Alois Payer** (`payer_sanskrit.json`, 880 entries with offline audio clips, designated as public domain / *gemeinfrei* by the original author).
   - Preserves lesson progress, grammatical metadata (part of speech, root, gender), and bilingual `de`/`en` definitions with automatic language fallback.

2. **Private Textbook & Custom Corpus Workflow (Local-First)**
   - Users can map any personal course or textbook strictly on their own device without publishing copyrighted textbook data: create a private corpus via **➕ New Corpus / Textbook** (e.g. *“My Textbook — Volume 1, Lesson 1”*), select entries directly in **Vocabulary Explorer** (**Copy to Corpus**), import minimal 3-column lookup TSVs (`volume`, `lesson`, `lemma` — matched offline against the language's open core corpus), or import full 10-column TSV lists via **📥 Import TSV** (or **➕ Add Word**).
   - All custom corpora stay locally in `IndexedDB` (PWA) or `SQLite` (Desktop App) and are included in `alexis-backup-v2` JSON backups.

2. **Authoritative Dictionary Hub (Dictionary Providers)**
   - Deep-linking and on-demand entry lookups into authoritative scholarly dictionaries.
   - First-class support for Monier-Williams Sanskrit-English Dictionary (Cologne Digital Sanskrit Dictionaries / local pruned cache).
   - Expandable provider architecture for Apte, Böhtlingk (PW), Lewis & Short, and LSJ.

3. **Philological Spaced Repetition (SRS)**
   - Adaptive scheduling (Leitner / FSRS / SM-2) optimized for inflected languages.
   - Bi-directional drills: Script recognition (e.g. Devanāgarī / Polytonic Greek) ↔ Romanized transcription (IAST) ↔ Target meaning.
   - Grammar-aware flashcards (roots, principal parts, declension patterns).

4. **100% Client-Side & Offline First**
   - Zero-tracking, privacy-first local storage via IndexedDB and Web Storage.
   - Progressive Web App (PWA) ready for mobile and desktop study.

---

## Architecture Overview

```
                      ┌──────────────────────┐
                      │     Alexis UI        │
                      │ (Vue 3 / TypeScript) │
                      └──────────┬───────────┘
                                 │
                 ┌───────────────┴───────────────┐
                 ▼                               ▼
       ┌──────────────────┐            ┌──────────────────┐
       │  Corpus Adapters │            │   Dict Providers │
       └─────────┬────────┘            └─────────┬────────┘
                 │                               │
        ┌────────┴────────┐             ┌────────┴────────┐
        │                 │             │                 │
  Core Corpora       Private TSV     Cologne /       Logeion /
 (GRC, HI, SA)        & Notes       Wiktionary      DSAL Links
```

See [docs/BENUTZERHANDBUCH.md](docs/BENUTZERHANDBUCH.md) for the complete user manual, data sovereignty architecture, and TSV specifications.
See [docs/REDAKTIONSWORKFLOW.md](docs/REDAKTIONSWORKFLOW.md) and [docs/CHEATSHEET_REDAKTION.md](docs/CHEATSHEET_REDAKTION.md) for the editorial validation and import pipeline.
See [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) for technical specifications and schema definitions.
For our UX concept and phased milestones, see [docs/ROADMAP.md](docs/ROADMAP.md).

---

## Quickstart

```bash
# Clone the repository
git clone https://github.com/birchville-org/alexis.git
cd alexis

# Install dependencies
npm install

# Run development server
npm run dev

# Run regression tests (IAST, Greek, i18n, dictionary links, lookup/filter)
npm run test:iast && npm run test:greek && npm run test:i18n && npm run test:dict && npm run test:lookup

# Optional: bundle only selected languages at build time
VITE_ALEXIS_LANGS=grc,hi npm run build
```

---

## Project Structure

```
alexis/
├── data/                  # Sample corpora and dictionary indices
│   └── corpora/           # Standardized corpus manifests
├── docs/                  # Architecture, schemas, and design docs
│   ├── BENUTZERHANDBUCH.md# Vollständiges Benutzerhandbuch & Datensouveränität
│   ├── REDAKTIONSWORKFLOW.md# Lokale Validierungs- & Import-Pipeline
│   ├── CHEATSHEET_REDAKTION.md# Kurzreferenz für Redaktoren
│   ├── ARCHITECTURE.md    # Domain models and provider interfaces
│   ├── METHODIK_LEITNER_SRS.md # Spaced repetition algorithms
│   └── ROADMAP.md         # Phased usability milestones
├── src/
│   ├── adapters/          # Corpus import parsers
│   ├── providers/         # Dictionary lookup providers
│   ├── services/          # Storage, IAST transliteration core, morphology, audit
│   ├── engine/            # Spaced repetition & Leitner logic
│   ├── components/        # Vue UI components
│   └── types/             # TypeScript domain models
├── public/                # Static assets, fonts, icons
└── package.json
```

---

## License

Alexis uses a **per-corpus licensing model** separating code from linguistic datasets (see [LICENSE](LICENSE) for full terms):
- **Software & Source Code**: [MIT License](LICENSE) (c) 2026 Marco Demarmels.
- **Open Core Corpora** (`data/corpora/grc_core.json`, `data/corpora/hi_core.json`): [Creative Commons Attribution-ShareAlike 4.0 International (CC BY-SA 4.0)](https://creativecommons.org/licenses/by-sa/4.0/) (DCC Greek Core `CC BY-SA 3.0`, Nabu/GLAUx `CC BY-SA 4.0`, Leipzig Corpora Collection `CC BY 4.0`, Wiktionary/Kaikki.org `CC BY-SA 4.0`).
- **Payer Sanskrit Corpus** (`data/corpora/payer_sanskrit.json`): Designated as public domain (*"gemeinfrei"*) by the original author **Prof. Alois Payer** (`payer.de`; glossary compiled by Simone Dünneisen); pre-rendered `public/audio/sa/*.m4a` clips synthesized via `ai4bharat/indic-parler-tts` (Apache-2.0).
