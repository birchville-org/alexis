# Release Notes — Alexis (Ἀλέξις / Lexis)

## v1.0.2 (2026-12-15)

- **`STIX Two Text` & `Inter` für IAST-Diakritika (`index.html`, `src/styles/birchville.css`):** Lädt neu `STIX Two Text` (`400`, `600`, `700`, kursiv `400`) zusammen mit `Inter` (`400`, `500`, `600`) und richtet die Typografie-Stacks konsequent auf einheitliche IAST-Sonderzeichen (`ṣ`, `ṭ`, `ḍ`, `ṇ`, `ṛ`, `ṃ`, `ḥ`) aus: `--font-serif` und `--font-deva` priorisieren `STIX Two Text` (vor Devanāgarī-Schriften), `--font-sans` setzt `Inter` vor `-apple-system`, sodass Suchfeld (`.dict-input`) und Kartenüberschriften (`.dict-head`) keine abweichenden Fallback-Glyphen mehr mischen.
- **Dokumentation (`docs/ROADMAP.md`):** Backlog-Eintrag zum Webfont-Self-Hosting von `Newsreader` auf `STIX Two Text` aktualisiert.

## v1.0.1 (2026-12-15)

- **DCS-Wörterbuch-Links (`Web/PWA` & `Desktop-App`):** `www.sanskrit-linguistics.org` weist Deep-Links unter `/dcs/` (`?contents=...`) ohne HTTP-`Referer` serverseitig ab (`HTTP/2 502`). Alle externen Wörterbuch- und Audit-Anker (`src/App.vue`, `src/components/VocabularyExplorer.vue`) verwenden deshalb neu `rel="noopener" referrerpolicy="origin"`, sodass DCS-Abfragen im Browser und in der PWA direkt auf den Suchtreffer öffnen.
- **Automatischer Desktop-Fallback & Link-Hinweis (`src/services/dictionaryLinksCore.ts`, `src/services/corpusAudit.ts`):** Da Desktop-Systemaufrufe keinen HTTP-`Referer` senden, leitet `adaptDictionaryUrlForRuntime` DCS-Deep-Links in Tauri-Desktop-Builds automatisch auf die DCS-Startseite (`https://www.sanskrit-linguistics.org/dcs/`) um und ergänzt das Link-Label um einen lokalisierten Hinweis samt Tooltip (`Startseite – manuelle Suche` bzw. `Home – manual search`).

## v1.0.0 (2026-12-13)

- **Wechsel auf lizenzfreie und offene Wortlisten:** Ab `v1.0.0` liefert Alexis statt verlagsgebundener Lehrbuchlisten ausschliesslich offene, lizenzrechtlich geklärte Bestände aus: die lehrbuchunabhängigen Grund- und Aufbauwortschätze **Altgriechisch** (`grc-core`, `2'500` Einträge, `CC BY-SA 4.0`) und **Hindi** (`hi-core`, `1'276` Einträge, `CC BY-SA 4.0`) sowie den gemäss Autor gemeinfreien Sanskrit-Lehrgang **Sanskrit** (`payer-sanskrit`, `880` Einträge; vorproduzierte Audio-Clips unter `public/audio/sa/` gemäss `Apache-2.0`).
- **Eigene Lehrmittel als lokale Subsets separat abbilden (Beispiel *Lehrbuch X*):** Subsets der offenen Grundstock-Listen lassen sich direkt im GUI als eigene, getrennte Korpora anlegen — etwa *„Lehrbuch X, Kapitel 1, 2, 3“*:
  - **Direkt in der Vokabelliste (Explorer):** Gewünschte Wörter per Auswahl-Checkbox (oder **`+`** pro Zeile / in der Detailansicht) markieren, auf **`📂 In Korpus übernehmen`** klicken, bei Bedarf über **`+ Neues Korpus anlegen`** ein privates Zielkorpus (*„Lehrbuch X“*) erstellen und die ausgewählten Einträge gezielt Band und Lektion (`1`, `2`, `3`) inklusive eigener Tags und Notizen zuweisen.
  - **Per 3-Spalten-Lookup-TSV (`Korpora & Gliederung -> 📥 TSV importieren`):** Minimale TSV-Dateien (`volume`, `lesson`, `lemma`, optional `pos`, `tags`, `notes`) gleicht Alexis offline in drei Stufen gegen den Sprach-Grundstock ab (exakt, normalisiert ohne Diakritika/Nukta sowie Transliteration/Beta Code), bietet bei Homographen eine Auswahlliste und erzeugt für fehlende Wörter bei Bedarf eine vorausgefüllte 10-Spalten-TSV-Vorlage.
- **Lokale Datenbank & Erhalt bei Updates:** Alle selbst zusammengestellten Subsets, Kapitelzuordnungen, eigenen Notizen und Leitner-Lernstände liegen in der lokalen Datenbank (`SQLite` in der Desktop-App bzw. `IndexedDB` in der PWA) und bleiben bei künftigen Programm- und Grundstock-Updates erhalten (private Korpora und manuell angepasste Einträge mit `user_modified = 1` werden beim Start nicht überschrieben). Für Gerätewechsel empfiehlt sich zusätzlich ein lokales `alexis-backup-v2`-JSON-Backup.
- **Lizenzrechtlicher Hinweis (Publikationsverbot für Lehrbuch-Subsets):** Private Korpora bzw. Subsets, die gezielt die Wortauswahl oder Kapitelgliederung eines urheberrechtlich geschützten Lehrwerks abbilden (z. B. *Lehrbuch X, Kapitel 1–3*), sind ausschliesslich für den persönlichen Gebrauch auf dem eigenen Gerät bestimmt und **dürfen aus lizenz- und urheberrechtlichen Gründen nicht veröffentlicht oder weiterverbreitet werden**.
- **Build-Zeit-Sprachfilter (`VITE_ALEXIS_LANGS`) & Fokus-Bereinigung:** Über `VITE_ALEXIS_LANGS` (z. B. `VITE_ALEXIS_LANGS=grc,hi npm run build`) lassen sich gezielt einzelne Sprachpakete in den Build einbinden; Texte, UI und `LICENSE` konzentrieren sich klar auf **Hindi, Sanskrit und Altgriechisch** (ohne Universalitäts- oder Dritt-App-Vergleiche).

## v0.13.0 (2026-12-13)

- **Neutrale Open-Core-Korpora (`hi-core` & `grc-core`, `CC BY-SA 4.0`):** Bereinigung fremder Lehrbuch-Korpora und Bereitstellung reproduzierbarer Grund- und Aufbauwortschätze für **Hindi** (`data/corpora/hi_core.json`, `1'276` Einträge über `scripts/build_hindi_core.py` aus kuratierter Grundstufe, Leipzig Corpora Collection `CC BY 4.0` und Wiktionary/Kaikki) sowie **Altgriechisch** (`data/corpora/grc_core.json`, `2'500` Einträge über `scripts/build_greek_core.py` aus DCC Greek Core, Nabu/GLAUx und Wiktionary/Kaikki).
- **Korpus-Lizenz- & Quellenmodell:** Trennung zwischen Software (`MIT`), offenen Core-Korpora (`CC BY-SA 4.0`) und dem weiterhin autorisierten, rein nicht-kommerziellen Sanskritkurs von Prof. Alois Payer (`payer-sanskrit`, persönliche Erlaubnis) inklusive Lizenz-Badges und Quellenleiste (`.corpus-license-pill`, `.corpus-attribution-bar`) in der Korpusauswahl.
- **Zweisprachige Fallbacks & 10-Spalten-TSV-Round-Trip:** `getLocalizedDefinitions` samt `.def-lang-fallback`-Badge kennzeichnet Ausweichdefinitionen (`DE`/`EN`) im Trainer und in der Vokabelliste; `TSV_EXPORT_HEADER` und `importTSV` (`meaning_de` / `meaning_en` / `meaning_<lang>`) bewahren Sprachkennungen bei privaten Lehrbuch-Ex- und -Re-Importen (abwärtskompatibel zu 8-/9-Spalten-TSVs).
- **Lektionsauswahl & Wörterbuch-UI:** Lektionskarten gruppieren sich übersichtlich nach Band ohne abgeschnittene Zahlen oder überlaufende `TSV`-Buttons; im Sanskrit-Link-Editor weist `dict.linksInlineNoteSa` transparent auf die fest eingebundenen Cologne-APIs (**MW** und **PW**) hin.
- **Historien- & Release-Bereinigung:** Rückstandslose Entfernung der alten geschützten Korpus-Dateien aus der Git-Historie sowie Reset öffentlicher Releases ab `v0.13.0`.

## v0.12.0 (2026-12-11)

- **Multi-Language & Korpus-Verwaltung:** Einführung sprachspezifischer `LanguageProfile`-Konfigurationen sowie Erstellung, Bearbeitung, Export und Löschung benutzerdefinierter Korpora und Lehrbücher.
- **Altgriechisch-Unterstützung:** Integration von Altgriechisch (`grc`) samt Polytonisch-/Beta-Code-Transliteration und Normalisierung sowie Dev-Sync-Unterstützung für `grc`-Korpora.
- **Zweisprachige Oberfläche (DE/EN):** Umschaltbare UI-Sprache Deutsch/Englisch inklusive zweisprachiger Korpus-Metadaten und symmetrischer Abfragerichtungen (`DE`/`EN`).
- **Konfigurierbare Online-Wörterbuchlinks:** Sprachspezifische Wörterbuchvorlagen (Hindi, Sanskrit, Altgriechisch mit `de.wiktionary.org`, Gottwein und Logeion, ohne `zeno.org`), direkt im Wörterbuch-Hub editierbar und auf Werkseinstellungen zurücksetzbar.
- **Architektur, Performance & Sicherheit:** Lazy-Loading für Korpus- und Release-Notes-Bundles, SQLite-Single-Source-of-Truth mit `app_meta`-FNV-1a-Hash-Prüfung, `prepare_cached` und inkrementellem TSV-Import-Delta, reine TypeScript-Transliteration ohne `vidyut-lipi`/`regex`, debounced Explorer-Suche mit `Intl.Collator`-Cache, gehärtete CSP (`public/recovery.js`, `sw.js` `alexis-cache-v6`) sowie symmetrische TSV-Zellmaskierung gegen Formel-Injektion.

## v0.11.5 (2026-12-07)

### Datenintegrität & Kernfunktionen
- **Hindi-Infinitiv-Transliteration IAST/HK -> Devanāgarī (`src/services/iastCore.ts`, `src/services/transliteration.ts`, `src/providers/hindiDictionary.ts`, `src/components/VocabularyExplorer.vue`, `src/App.vue`, `scripts/test-iast.mjs`):** `normalizeHindiDevanagariFromRoman` entfernt im Hindi neben Wortende-Virama auch Halants direkt vor `-(ना|नी|ने)` (z. B. `nikalnā` -> `निकलना` statt `निकल्ना`, `karnā` -> `करना`, `samajhnā` -> `समझना`, `sunnā` -> `सुनना`), während anlautende Cluster (`स्ना`, `स्नान`) sowie echte Geminaten/Tatsama-Nomen über `HINDI_KEEP_NA_CONJUNCT_EXCEPTIONS` (u. a. `गन्ना`, `अन्ना`, `पन्ना`, `चुन्नी`, `पत्नी`, `रत्ना`) erhalten bleiben (`29` Regressions-Checks).
- **Speicher-Absicherung in Desktop-App & PWA (`src/services/storage.ts`):**
  - `StorageService.addEntry` liest in Tauri/SQLite den Live-Bestand (`getStudyQueue`), prüft Duplikate und vergibt `usr_*`-IDs ohne Mutation statischer `memoryBundles`, sodass App-Neustarts keine älteren Einträge überschreiben.
  - `persistCorpusBundle` wartet in der PWA explizit auf `tx.oncomplete` und propagiert Fehler; `addEntry`, `importBundle`, `importTSV` und `restoreStudyBackup` rollen In-Memory-Zustände bei Speicherfehlern (IndexedDB und Tauri `import_corpus_bundle`) atomar via Snapshot zurück.
- **Sofortige Sichtbarkeit neu erfasster Wörter (`src/components/VocabularyExplorer.vue`):** `isDue` und `filterDueOnly` werten `new Date().toISOString()` dynamisch statt eines starren Mount-Zeitstempels aus; nach dem Speichern passt `saveNewEntry` abweichende `scopeMode`/Band-/Lektionsfilter an und zeigt ein zeitgesteuertes Bestätigungsbanner (inklusive Timer-Cleanup in `onUnmounted`).

### Plattform- & Backend-Stabilität
- **Dokumentation aktualisiert (`docs/ARCHITECTURE.md`):** Ergänzt IndexedDB-Transaktions-Await/Rollback, Tauri-Live-Hydrierung, dynamisches `isDue` sowie die Beschreibung von `normalizeHindiDevanagariFromRoman`.

---

## v0.11.4 (2026-12-06)

### Datenintegrität & Kernfunktionen
- **McGregor-Fallback in der Hindi-Online-Prüfung (`src/providers/hindiDictionary.ts`, `src/services/corpusAudit.ts`):**
  - Fehlt ein Hindi-Wort im englischen Wiktionary (`not_found` oder fehlender `hi`-Abschnitt), prüft die Online-Prüfung über `lookupMcGregorExact` -> `fetchMcGregorWithFallback` automatisch gegen DSAL McGregor nach (`searchhws=yes&matchtype=exact` mit Fallback auf `matchtype=default` inklusive Sub-Lemma-Erkennung via `parseDefaultMcGregorBlock`, z. B. für `नमस्ते`). Nur wenn beide Quellen keinen Treffer liefern, wird eine Warnung ausgegeben.
  - `parseMcGregorGrammar` erfasst alle erkannten Wortarten als `posList: string[]`; `resolveHindiFallbackMcGregor` meldet `pos_mismatch` gegen McGregor nur bei exaktem Lemma-Treffer und eindeutiger Wortart (`posList.length === 1`).

### Plattform- & Backend-Stabilität
- **Netzwerk-Timeouts im Audit & Wörterbuch (`src/providers/hindiDictionary.ts`, `src/services/corpusAudit.ts`):** Gemeinsamer `fetchWithTimeout`-Helfer (6 s für DSAL McGregor, Wiktionary und Cologne MW; 4 s für Google Translate) mit sauberer Weiterleitung externer Abbruchsignale (`AbortError`), sodass hängende Requests keine Prüf-Batches blockieren.

---

## v0.11.3 (2026-12-06)

### Datenintegrität & Kernfunktionen
- **Schweizer Rechtschreibung (`ss`) in Korpora, UI & Online-Vorschlägen (`data/corpora/payer_sanskrit.json`, `src/providers/hindiDictionary.ts`, `src/`, `scripts/`, `docs/`):** Sämtliche verbliebenen deutschen Wörter und UI-/Doku-Texte sind durchgängig auf `ss` umgestellt (`saṛak` -> `Strasse`, `gross`, `weiss`, `heiss`, `Fussball` usw.). `fetchHindiGermanSuggestion` in `src/providers/hindiDictionary.ts` normalisiert eingehende Google-Translate-Vorschläge ebenfalls auf `ss`/`SS`. Bestehende Desktop-Datenbanken übernehmen die Korpus-Updates für unveränderte Standard-Einträge (`user_modified = 0`) automatisch beim Start.
- **Unicode-normalisierte & diakritikaunabhängige Suche (`src/components/VocabularyExplorer.vue`, `docs/BENUTZERHANDBUCH.md`):** Die Volltextsuche in der Vokabelliste normalisiert Abfragen und Felder beidseitig per `NFC` (behebt Unterschiede zwischen zusammengesetztem `ã` und vorkomponiertem `ã`, z. B. bei `mahãgā`) und vergleicht lateinische Umschriften zusätzlich diakritikaunabhängig via `foldLatinDiacritics` (`mahaga`, `mahãga`, `ke piche`, `kitab`), ohne Devanāgarī-Vokalzeichen oder Nuktas zu verändern.

---

## v0.11.2 (2026-12-06)

### Performance & Rendering
- **Breite & Spalten-Layout im Vokabel-Explorer (`src/App.vue`, `src/components/VocabularyExplorer.vue`):**
  - Für den Tab **Vokabelliste** nutzt `<main class="app-main">` nun `.app-main-wide` (`max-width: 75rem`), während die übrigen Tabs auf `54rem` bleiben.
  - Doppeltes horizontales Aussenpadding auf `.vocabulary-explorer` entfernt, Zellenpadding der `.scholarly-table` gestrafft (`0.75rem 0.7rem`), `.col-actions` (`64px`, zentriert) sowie `.col-meaning` (`min-width: 170px`) ergänzt und `.tag-pill`/`.note-pill` mit `white-space: nowrap` (inklusive `flex-wrap: wrap` auf `.item-tags`) versehen, sodass die Spalte **Details** nicht mehr abgeschnitten wird und `📝 Notiz` einzeilig bleibt.

---

## v0.11.1 (2026-12-06)

### Datenintegrität & Kernfunktionen
- **Paralleler DE-Vorschlag & Glosbe-Direktlinks (`src/providers/hindiDictionary.ts`, `src/components/VocabularyExplorer.vue`):**
  - Im Dialog **`➕ Wort hinzufügen`** fragt `lookupMcGregor` parallel den Hindi->Deutsch-Endpunkt (`translate.googleapis.com/translate_a/single?client=gtx`, 4-Sekunden-`AbortController`-Timeout) ab und zeigt bis zu 4 deduplizierte Treffer als anklickbaren Chip **`DE-Vorschlag (Google Translate, maschinell)`**, ohne bestehende Benutzereingaben zu überschreiben.
  - Direktlink **`↗ Glosbe (DE)`** (`https://de.glosbe.com/hi/de/<Devanāgarī>`) neben **🔍 McGregor abfragen** sowie **`↗ Glosbe (Hindi–Deutsch)`** im **Wörterbuch-Hub**.

### Plattform- & Backend-Stabilität
- **Dokumentation aktualisiert (`docs/BENUTZERHANDBUCH.md`):** Ergänzt in Abschnitt 3 und Abschnitt 5 den transparenten Hinweis zur maschinellen Quelle des DE-Vorschlags (Google Translate) sowie zu den Glosbe-Direktlinks.

---

## v0.11.0 (2026-12-05)

### Datenintegrität & Kernfunktionen
- **Direkte Einzel-Worteingabe mit Online-McGregor-Lookup (`src/providers/hindiDictionary.ts`, `src/services/storage.ts`, `src/components/VocabularyExplorer.vue`, `src/App.vue`):** Im Vokabel-Explorer können über **`➕ Wort hinzufügen`** (in PWA, Desktop-App und Dev-Git-Sync) neue Wörter direkt erfasst werden. Umschrift-Eingaben in IAST oder Harvard-Kyoto werden live nach Devanāgarī überführt; für Hindi-Korpora fragt **`🔍 McGregor abfragen`** den DSAL-Endpunkt (`dsal.uchicago.edu/cgi-bin/app/mcgregor_query.py`) ab und liefert englische Bedeutung, Etymologie, Wortart und Genus als anklickbare Referenz (bei exaktem Lemma-Treffer Vorbelegung noch leerer Grammatikfelder), während die deutsche Bedeutung manuell ergänzt wird.
- **Sichere Einzel-Persistenz (`src/services/storage.ts`):** `StorageService.addEntry` prüft vorab auf Duplikate nach `(lemma_native, pos)`, speichert in Tauri (`SQLite` via 1-Eintrag-Delta), PWA (`IndexedDB`) oder lokalem Dev-`Git-Sync`, rollt In-Memory-Änderungen bei Persistenzfehlern atomar zurück und beschleunigt `importTSV` über wiederverwendete ID-/Lektionszähler.
- **Backup-Delta-Import ins Repository (`scripts/validate_and_import_hindi.py`):** Die neue Option `--from-backup <alexis-backup-v2.json>` (kombinierbar mit `--apply`) extrahiert lokal hinzugefügte Wörter aus App-Backups, prüft sie durch dieselbe Hindi-/Nukta-/Schwa-/Genus-Validierungspipeline und übernimmt sie über den `(lemma_native, pos)`-Schlüssel in das Hindi-Korpus.

### Plattform- & Backend-Stabilität
- **Dokumentation aktualisiert (`docs/BENUTZERHANDBUCH.md`, `docs/REDAKTIONSWORKFLOW.md`, `docs/CHEATSHEET_REDAKTION.md`):** Beschreibt den Nutzer-Workflow zur lokalen Worteingabe (inkl. Harvard-Kyoto und Nicht-Hindi-Korpora) sowie die getrennte Eigentümer-Übernahme aus `alexis-backup-v2` ins Repository.

---

## v0.10.1 (2026-12-01)

### Plattform- & Backend-Stabilität
- **Update-Erkennung für installierte PWAs (`src/services/pwaUpdate.ts`, `src/main.ts`, `src/App.vue`):** Eine aus dem Hintergrund fortgesetzte PWA (iPhone, iPad, Android) lud bisher nicht neu und zeigte deshalb weiter die alte Programmversion samt altem Korpus (z. B. ohne neu ergänzte Lektionen). Alexis vergleicht nun beim Start, beim Zurückkehren in die App und alle 30 Minuten den geladenen Bundle-Namen (`assets/index-*.js`) mit der aktuellen `index.html` und zeigt bei Abweichung das Banner **„Neue Version von Alexis verfügbar“** mit **🔄 Jetzt aktualisieren**. Lernstände bleiben erhalten; in der Desktop-App und im Dev-Server ist die Prüfung inaktiv.
- **Dokumentation (`docs/BENUTZERHANDBUCH.md`):** Abschnitt 1.4 beschreibt das Update-Banner.

---

## v0.10.0 (2026-11-30)

### Datenintegrität & Kernfunktionen
- **Erweiterung Hindi-Wortschatz (Lektion 4):** 130 neue Einträge (Wortschatz zu Gesundheit, Gefühlen, Familie, Ländern/Städten, Einkaufen und Steigerungsformen) über `scripts/validate_and_import_hindi.py` validiert und eingepflegt; Nukta-Umschriften (`baġīcā`, `maqṛī`, `muġlaī`) sowie Homographe (`काफ़ी`, `पर`) bereinigt. Desktop-Datenbanken übernehmen neue Lektionen beim Start über den kanonischen Sync (`v0.9.1`).

---

## v0.9.1 (2026-11-28)

### Datenintegrität & Kernfunktionen
- **Automatischer SQLite-Kanon-Sync für die Desktop-App (`src-tauri/src/db.rs`, `src-tauri/src/lib.rs`, `src/services/storage.ts`):** Bestehende Desktop-Datenbanken (`alexis.db`) werden beim App-Start einmalig pro Sitzung über `sync_canonical_corpus_bundle` mit korrigierten Standardkorpora (Hindi, Sanskrit) abgeglichen (`WHERE entries.user_modified = 0`). Dadurch werden auch ältere Korpus-Tippfehler (wie `"zeihn"` -> `"zehn"` / `"zeihn Millionen"` -> `"zehn Millionen"`) sowie `context_examples` und `dictionary_refs` automatisch nachgezogen, während manuelle Korrekturen (`update_corpus_entries`), per TSV zusammengeführte/importierte Einträge (`import_corpus_bundle` auf Konflikt setzt `user_modified = 1`), Lernstände (`study_state`) und persönliche Notizen (`user_note`) erhalten bleiben.
- **Sichere Bestands-Migration (`src-tauri/src/db.rs`):** Beim erstmaligen Ergänzen von `entries.user_modified` auf eine nicht-leere Bestandsdatenbank führt `init_db` vorab einen `WAL`-Checkpoint durch und legt einmalig eine Sicherung `<db>.pre-user-modified.bak` an.

### Plattform- & Backend-Stabilität
- **Dokumentation nachgezogen (`docs/ARCHITECTURE.md`, `docs/BENUTZERHANDBUCH.md`):** Abschnitt 3 der Architektur-Dokumentation und Abschnitt 1.4 des Benutzerhandbuchs beschreiben Kanon-Synchronisation, `user_modified`-Schutz und Pre-Migration-Backup.

---

## v0.9.0 (2026-11-28)

### Datenintegrität & Kernfunktionen
- **Offline-Sanskrit-Audio-Cache für Mobile-PWA (`public/sw.js`, `src/services/speech.ts`, `src/App.vue`):** Im Modal *Offline / Download* lässt sich im Browser / als PWA der komplette Payer-Sanskrit-Audio-Satz (880 `.m4a`-Clips, ~5,7 MB) dauerhaft im Cache `alexis-sanskrit-audio-v1` ablegen (mit Fortschrittsanzeige, Abbrechen-Option, Cache-Löschung und Fehlerbehandlung). `public/sw.js` bewahrt diesen Audio-Cache über App-Updates hinweg und liefert gecachte `.m4a`-Dateien über `serveAudioFromCache` mit synthetisierten HTTP-`206 Partial Content`-Range-Antworten offline an `<audio>` aus.

### Performance & Rendering
- **Mobile-PWA für iPhone, iPad & Android (`index.html`, `public/manifest.json`, `public/icons/`, `src/styles/birchville.css`, `src/App.vue`, `src/components/VocabularyExplorer.vue`):**
  - Opake PNG-Icons auf Warm Ivory (`#fcf9f2`) für Apple-Touch (`180×180`) sowie PWA (`192×192`, `512×512` `any` + `maskable`), `viewport-fit=cover` und `apple-mobile-web-app-title`.
  - Safe-Area-Insets (`env(safe-area-inset-*)`), `100dvh`, umbrechender Mobile-Header unter `768 px`, `44 px`-Touch-Ziele und `font-size: max(16px, 1rem)` unter `@media (pointer: coarse)` (verhindert iOS-Safari-Input-Zoom), Ausblenden reiner Desktop-Tastaturhinweise auf Touch-Geräten sowie horizontal touch- und tastaturscrollbarer Tabellen-Container im Vokabel-Explorer.

### Plattform- & Backend-Stabilität
- **Dokumentation aktualisiert (`src/App.vue`, `docs/BENUTZERHANDBUCH.md`, `docs/ARCHITECTURE.md`):** Kapitel 3 der In-App-Hilfe, Abschnitt 2.1 im Benutzerhandbuch sowie Abschnitt 5 der Architektur-Dokumentation erläutern die Mobile-PWA-Audio-Speicherung im `CacheStorage` inklusive Range-Handling und Web-Speech-Fallback.

---

## v0.8.0 (2026-11-28)

### Datenintegrität & Kernfunktionen
- **Offline-Sanskrit-Audio für Payer-Korpus (`public/audio/sa/*.m4a`, `src/data/sanskritAudioIds.json`, `src/services/speech.ts`, `src/App.vue`, `src/components/VocabularyExplorer.vue`):** Alle 880 Einträge von *Sanskritkurs — Alois Payer* nutzen vorgefertigte 24-kHz-Mono-`.m4a`-Einzelaufnahmen (AAC-LC, 32 kbps) mit klassischer Sanskrit-Phonetik (erhaltenes Auslaut-`-a`, vokalisches `ऋ`, Aspiraten und Ligaturen). Generiert über `scripts/generate_sanskrit_audio.py` mit `ai4bharat/indic-parler-tts` (Sprecher *Aryan*, Lizenz: Apache-2.0). In Tauri-Desktop-Builds sind alle 880 Clips vollständig offline gebündelt; Web/PWA laden sie bei Online-Verbindung und fallen offline sowie bei eigenen Sanskrit-Importen automatisch auf die lokale W3C Web Speech API zurück.
- **Korpus-, Queue- & Wörterbuch-Synchronisation (`src/App.vue`):** Sequenzgeschützte Aktualisierung bei Korpus- und Filterwechseln (`corpusSelectSeq`, `reloadQueueSeq`, `corporaSelectionDirty` mit `await nextTick()`-Flush) verhindert veraltete Queue-Stände, bewahrt benutzerdefinierte Übungsauswahlen aus der Vokabelliste (`startSessionWithItems`) und gleicht die Wörterbuch-Sprachvorgabe (`dictLang`) automatisch beim Korpuswechsel an.

### Sicherheit & Sandbox
- **Minimale Media-CSP (`src-tauri/tauri.conf.json`):** Ergänzt `media-src 'self' asset: tauri: blob: data:;` in der Tauri-CSP für die lokale `.m4a`-Audiowiedergabe ohne Aufweichung der übrigen Richtlinien.

### Plattform- & Backend-Stabilität
- **Hilfe & Dokumentation aktualisiert (`src/App.vue`, `docs/BENUTZERHANDBUCH.md`, `docs/ARCHITECTURE.md`):** Kapitel 3 der In-App-Hilfe, Abschnitt 2.1 im Benutzerhandbuch sowie Abschnitt 5 der Architektur-Dokumentation erläutern die Sanskrit-Audio-Pipeline, Desktop-Offline- vs. Web/PWA-Online-Verhalten sowie Referenz und Lizenz von `ai4bharat/indic-parler-tts`.

---

## v0.7.0 (2026-11-27)

### Datenintegrität & Kernfunktionen
- **Hybrid-Hindi-Transliteration & NFD/Nukta-Engine (`src/services/iastCore.ts`, `src/services/transliteration.ts`):** Gemeinsamer, abhängigkeitsfreier TypeScript-Kern (gespiegelt mit `birchville-blog`) für Sanskrit 1:1 (`"sa"`) und Hindi Stufe-1-Hybrid (`"hi"`) mit Akṣara-Tokenizer, Ohala-Schwa-Tilgung, Final-Repha-Regel, Morphemgrenzen, `HINDI_LEXICON` sowie NFD-Normalisierung für präkomponierte Nukta-Codepoints (`U+0958`–`U+095F`, `U+0929`/`0931`/`0934`). `IAST_MAP.consonants` um eindeutige Nuktas (`ḵh`, `q`, `ġ`, `z`, `f`) ergänzt ohne vokalisches Sanskrit-`ṛ` zu verdrängen; Hindi-Queries umgehen das Tauri-Rust-Backend zugunsten der Hybrid-Engine.
- **Interlinear-IAST-Lesehilfe (`src/components/InterlinearText.vue`, `src/components/VocabularyExplorer.vue`):** Neuer `.pill-btn`-Umschalter **„अ + IAST Interlinear“** in der Filter-Leiste des Vokabel-Explorers mit `<ruby>`-Annotation (`ruby-position: under`, `user-select: none` auf `<rt>`, `localStorage`-Persistenz) für Vokabeltabelle, Detailmodal, Substantiv-Deklinationstabelle und Verb-Paradigmen.
- **Audit, Wörterbuch-Normalisierung & einheitliches Anusvāra (`src/services/corpusAudit.ts`, `src/providers/hindiDictionary.ts`, `src/services/hindiMorphology.ts`):** Lokales `stripHindiFinalSchwa`-Regex durch `devanagariHindiToIastSync` ersetzt (`suggestedTranslit` nun auch bei fehlenden Nuktas/Makrons); alle 51 `ṁ`-Formen in den Hindi-Paradigmen auf striktes IAST `ṃ` vereinheitlicht (Eingabe-Parser akzeptieren weiterhin `ṃ` und `ṁ`).

### Plattform-, Test- & Doku-Stabilität
- **IAST-Regressionstests & CI-Integration (`scripts/test-iast.mjs`, `.github/workflows/deploy.yml`, `.github/workflows/release-desktop.yml`):** Node-20-kompatible Test-Suite (In-Memory-TypeScript-Transpilierung über `typescript.transpileModule`) für Sanskrit 1:1, Hindi-Schwa/Nukta/Morphologie, `<ruby>`-Segmentierung und `ṃ`-Konsistenz vor `npm run build` in beiden GitHub-Actions-Workflows integriert.
- **Dokumentation aktualisiert (`README.md`, `docs/ARCHITECTURE.md`, `docs/BENUTZERHANDBUCH.md`):** Transliterations-Architektur, Verzeichnisstruktur, Wörterbuch-Verhalten und `अ + IAST Interlinear`-Filter ergänzt.

---

## v0.6.8 (2026-11-26)

### Plattform- & Backend-Stabilität
- **Shuffle-Checkbox-Fix & Leitner-/Zufalls-Startmodus (`src/App.vue`, `docs/METHODIK_LEITNER_SRS.md`, `docs/BENUTZERHANDBUCH.md`)**: Behebt den Double-Toggle-Bug an der Shuffle-Checkbox (`:checked="isShuffle" @change="toggleShuffle"` statt doppelter `v-model`-Bindung). Aktiviert zudem standardmässig beim App-Start den 5-Boxen-Leitner-Fälligkeitsfilter (`dueOnly = true`, konsistent über `onMounted` und `handleFileUpload`) sowie die zufällige Kartenreihenfolge (`isShuffle = true` mit `localStorage`-Persistenz).

---

## v0.6.7 (2026-11-26)

### Plattform- & Backend-Stabilität
- **Desktop Auto-Updater mit automatischem App-Neustart & durchgängiger Statusanzeige (`src-tauri/src/lib.rs`, `src/services/updater.ts`, `src/App.vue`)**: Ergänzt den nativen Tauri-Command `restart_app` (`app.restart()`), der nach erfolgreicher `downloadAndInstall()`-Ausführung die aktualisierte Desktop-App nach 400 ms automatisch neu startet und andernfalls einen erreichbaren `🔄 Jetzt neu starten`-Button anbietet. Vereinheitlicht Fortschritt (`%`), Fehleranzeige (`desktopUpdateError`) und Aktionsbuttons über das obere Update-Banner, *Hilfe Kapitel 9* sowie das Modal *Offline / Download*, verhindert doppelte `vv`-Präfixe per `formatReleaseVersion` und schützt `installAppUpdate` bei fehlender `contentLength`.
- **Semver-konformes `latest.json` im Desktop-Release-Workflow (`.github/workflows/release-desktop.yml`)**: Schreibt das Feld `version` im konsolidierten Updater-Manifest nun ohne führendes `v` (`0.6.7`), während die Download-URLs weiterhin den Release-Tag (`v0.6.7`) adressieren.

---

## v0.6.6 (2026-11-26)

### Datenintegrität & Kernfunktionen
- **Lernstand-Backup-Meccano (`alexis-backup-v2`) & Desktop/PWA-Parität (`src/components/BackupMeccano.vue`, `src/services/storage.ts`, `src-tauri/src/db.rs`, `src-tauri/src/lib.rs`, `src/App.vue`)**: Einheitliche Backup-Komponente im Modal *Offline / Download*, in *Hilfe Kapitel 1* und im Reiter *Statistik* mit Anzeige des letzten lokalen Backups, Alterspille und 1-Klick-Sicherung/Wiederherstellung. Sichert `study_state` (inkl. `reviewCount`, `userNote`, normalisierten UTC-ISO-`nextDue`), `entry_overrides` und `custom_corpora` identisch in PWA (`IndexedDB`) und Desktop-App (`SQLite` über `export_corpus_bundles` und `import_study_state`). Vor dem Einspielen prüft `inspectStudyBackup` das Schema (abwärtskompatibel zu v1, lehnt Gutachter-Deltas und Korpus-JSONs ab) mit Bestätigungsdialog, spielt Custom-Korpora als reines Delta ein und bewahrt vorhandene lokale Notizen (`COALESCE`-Parität).
- **5-Fächer-Leitner-Darstellung mit Live-Zielvorschau & aufgeschlüsselter Statistik (`src/App.vue`, `docs/BENUTZERHANDBUCH.md`, `docs/ARCHITECTURE.md`)**: Direkt über den 4 Bewertungstasten auf der Kartenrückseite zeigt eine 5-Fächer-Leiste (`Box 1`–`Box 5`) die aktuelle Box und hebt beim Überfahren/Fokussieren einer Taste das Zielfach samt Wartezeit hervor; die Tasten-Untertitel zeigen dynamisch Ziel-Box und reales Intervall (auch in Box 5 ohne irreführendes `+1 Box`). Im Reiter *Statistik* stehen die 2 Übersichtskennzahlen (*Gesamte Vokabeln*, *Heute fällig*) über einer eigenen 5er-Zeile für `Box 1` bis `Box 5`.

---

## v0.6.5 (2026-11-25)

### Datenintegrität & Kernfunktionen
- **Zweistufiges Notizsystem — TSV-Spalte `notes` & persönliche Lernnotiz (`user_note`) (`src/types/index.ts`, `src/services/storage.ts`, `src-tauri/src/db.rs`, `src-tauri/src/lib.rs`, `src/App.vue`, `src/components/VocabularyExplorer.vue`, `scripts/validate_and_import_hindi.py`)**: Rückwärtskompatible optionale 9. TSV-Spalte `notes` für kuratierte Hinweise (Anki- und 8-Spalten-TSV-kompatibel) sowie geräte-lokales Freitextfeld `user_note` (Shortcut `n` / `+ Persönliche Notiz (N)` auf der aufgedeckten Karte sowie im Detail-Modal des Vokabel-Explorers, gespeichert in `IndexedDB` und `SQLite` inkl. idempotenter `ALTER TABLE`-Migration, enthalten in JSON-Backups und TSV-Export).
- **Einzelwort-Editor, PWA-Lokal-Editierung & Entwicklungs-`Git-Sync` (`src/components/VocabularyExplorer.vue`, `src/services/storage.ts`, `vite.config.ts`)**: Im Detail-Modal lassen sich über `✏️ Eintrag bearbeiten` Devanāgarī, IAST, Wortart, Genus, deutsche Bedeutungen, Spalte `notes` und Tags direkt pflegen. Desktop-App (`SQLite`) und installierte PWA (`IndexedDB` v3 `entry_overrides` + kollisionssichere `usr_`-IDs für Importe) speichern lokal ohne Server-Updates zu blockieren; auf dem lokalen Vite-Entwicklungsserver (`localhost:5180`) schreiben Änderungen direkt Biome-formatiert in `data/corpora/*.json`.
- **Externer Gutachter-Modus & Delta-Workflow (`?review=1`) (`src/App.vue`, `src/components/VocabularyExplorer.vue`, `src/services/storage.ts`)**: `?review=1` öffnet den Vokabel-Explorer mit lokal vorgemerkten Änderungen, Gutachter-Kommentarfeld und 1-Klick-Export im kompakten Schema `alexis-review-delta-v1` (`📤 Korrektur-Delta herunterladen (.json)`); die Redaktion prüft und übernimmt Deltas selektiv über `📥 Delta prüfen`.
- **Korpus-Korrekturen & schärferes Hindi-Audit (`src/services/corpusAudit.ts`)**: Zwei Tippfehler (`करोड़` -> `zehn Millionen`, `दस` -> `zehn`) korrigiert; `auditHindiEntry` akzeptiert `ind` als kompatibel mit `adv`, `part`, `conj`, `interj`, `postp` und überspringt die Wiktionary-Einzelartikel-Suche bei Mehrwort-Wendungen.
- **Dokumentation nachgezogen (`docs/`)**: `BENUTZERHANDBUCH.md`, `CHEATSHEET_REDAKTION.md`, `REDAKTIONSWORKFLOW.md`, `ARCHITECTURE.md` und `ROADMAP.md` (plus In-App-Hilfe) auf 9-Spalten-TSV, 3-Modi-Rollentrennung und Delta-Review aktualisiert.

### Sicherheit & Sandbox
- **Server-Read-Only-Härtung & Dev-CSRF-Schutz (`src/App.vue`, `src/components/VocabularyExplorer.vue`, `vite.config.ts`)**: Reine Browser-/Server-Ansichten (inkl. Simulation via `?readonly=1`) blenden `🔎 Online prüfen`, Einzelwort-Editor und TSV-Import konsequent aus und verweisen auf PWA/Desktop-App. Der ausschliesslich im lokalen Vite-Dev-Server aktive Redaktions-Sync-Endpunkt erzwingt `POST`, Loopback-Adresse, `X-Alexis-Dev: 1`, `Content-Type: application/json`, lokalen `Host`/`Origin` sowie Bundle-Schema-Validierung und ist nicht im Produktions-Build enthalten.

### Plattform- & Backend-Stabilität
- **TDZ-Fix beim Karten-Watcher (`src/App.vue`)**: `currentCard`-Computed vor dem Notiz-Editor-`watch` initialisiert (`ReferenceError: Cannot access 'currentCard' before initialization` behoben).

---

## v0.6.4 (2026-11-24)

### Datenintegrität & Kernfunktionen
- **Wörterbuch-Transliterations-Toggles (`IAST ⇄ देव` & `HK ⇄ देव`) (`src/App.vue`)**: Zwei kompakte Umwandlungs-Buttons über dem Suchfeld des Wörterbuch-Hubs (nach ZenTauri-Vorbild) samt Tastenkürzeln `⌥⌘D` / `Ctrl+Alt+D` (IAST ⇄ Devanāgarī) und `⌥⌘H` / `Ctrl+Alt+H` (Harvard-Kyoto ⇄ Devanāgarī). Unterstützt sowohl Teilmarkierungen als auch das gesamte Eingabefeld inkl. sprachabhängiger Hindi-Schwa-Tilgung am Wortende.

---

## v0.6.3 (2026-11-23)

### Plattform- & Backend-Stabilität
- **Blank-Page-Selbstheilung nach Deployments (`index.html`, `src/main.ts`)**: Inline-Fehlerfänger im `<head>` (vor den Vite-Asset-Tags) sowie `vite:preloadError`-Handler erkennen fehlgeschlagene `/assets/`-Skripte/Stylesheets nach veraltetem Cache, deregistrieren alte Service Worker, leeren `caches` und laden die Seite einmalig neu (`sessionStorage`-Guard gegen Reload-Schleifen).
- **Service-Worker-Caching gehärtet (`public/sw.js`, `src/main.ts`)**: Cache auf `alexis-cache-v4` aktualisiert, Service-Worker-Registrierung auf `{ updateViaCache: "none" }` mit `reg.update()` umgestellt und Navigationsanfragen über `fetch(event.request.url, { cache: "no-cache" })` revalidiert.

---

## v0.6.2 (2026-11-18)

### Datenintegrität & Kernfunktionen
- **DSAL-Volltextsuche für Hindi (McGregor & Platts) (`src/providers/hindiDictionary.ts`, `src/services/corpusAudit.ts`)**: `searchhws=yes` (Beschränkung auf Hauptlemmata) durch `matchtype=default` ersetzt, sodass auch Untereinträge wie `नमस्ते` (unter `नमस` im McGregor) sowie Wendungen direkt gefunden werden.
- **Dynamische Versionsanzeige in der Hilfe (`src/App.vue`)**: Der Footer der Hilfe-Seitenleiste bindet nun `appVersion` direkt aus `package.json` statt eines statischen Versionsstrings.
- **Roadmap-Meilensteine `v1.0` vs. `v2.0` (`docs/ROADMAP.md`)**: Abgrenzung der Indologie-Stabilisierung (Hindi & Sanskrit bis `v1.0`) von der Multi-Language-Erweiterung (`grc`, `fr`, `it`, `en`, `rm` und Desktop-Korpusanlage ab `v2.0`).

---

## v0.6.1 (2026-11-17)

### Datenintegrität & Kernfunktionen
- **Automatisches SQLite-Seeding für die Desktop-App (`src/services/storage.ts`)**: Bei einer frisch angelegten oder noch leeren lokalen `alexis.db` spielt `listCorpora()` beim App-Start automatisch die eingebetteten Standard-Korpora (Hindi, Sanskrit) einmalig in SQLite ein; zudem hält `updateEntries()` den In-Memory-Stand in `memoryBundles` synchron.
- **Natives Desktop-Menü & Hilfe-Kapitel 9 (`src-tauri/src/lib.rs`, `src/App.vue`)**: Menüleiste mit `File` (TSV-Import, TSV-Export, JSON-Backup), `View` (`Cmd+1`–`5`, Dark/Light, Richtung, Shuffle) und `Help` (`Benutzerhandbuch`, `Updates & Release Notes`, `Check for Updates...`) sowie neuem Hilfe-Kapitel `9. Updates & Release Notes` inkl. eingebetteter Versionshistorie.
- **Präzisierte 3 Use Cases (`src/App.vue`, `docs/BENUTZERHANDBUCH.md`)**: Klare Gegenüberstellung von Use Case 1 (Browser online), Use Case 2 (PWA offline mit Server-Updates auf Programm & Standard-Wortbestand) und Use Case 3 (Desktop-App für lokale Wortbestands-Pflege).

---

## v0.6.0 (2026-11-17)

### Datenintegrität & Kernfunktionen
- **Online-Wörterbuchprüfung & Freigabe-Korrektur (`src/services/corpusAudit.ts`, `VocabularyExplorer.vue`)**: Im Vokabel-Explorer prüft `🔎 Online prüfen` die aktive Liste gegen Wiktionary (Hindi: Existenz, Wortart, IAST-Langvokale & Nuktas) bzw. Cologne Monier-Williams (Sanskrit: Existenz, IAST-Umschrift & fehlendes Genus). Befunde erscheinen im Popup-Fenster mit Vorschlägen (`Alt -> Neu`), Direktlinks und Freigabe-Button (`✓ Freigeben & Korrekturen anwenden`) für SQLite (`update_corpus_entries`) und `IndexedDB`.
- **Eigenes Alexis-Logo (`public/alexis_logo.png`, `src-tauri/icons/`)**: Neues Leitner-Codex-Emblem mit Devanāgarī **अ** (links) und griechischem **Ω** (rechts) für Favicon, PWA-Manifest, Header und alle Desktop-/App-Icons.
- **Präzisierte 3 Betriebsarten (`src/App.vue`, `docs/BENUTZERHANDBUCH.md`)**: Klare Nummerierung 1. Browser (online), 2. Browser-PWA (installiert, offline mit Server-Updates) und 3. Desktop-App (offline, einzige Betriebsart für eigenen Vokabelbestand).

### Plattform- & Backend-Stabilität
- **PWA Service Worker (`public/sw.js`)**: Cache auf `alexis-cache-v3` (inkl. `alexis_logo.png`) aktualisiert.

---

## v0.5.1 (2026-11-17)

### Datenintegrität & Kernfunktionen
- **Platts (DSAL) IAST-Abfrage & Schwa-Tilgung (`src/providers/hindiDictionary.ts`)**: Platts erhält ab sofort IAST-Suchbegriffe (inkl. Schwa-Tilgung am Wortende bei Devanāgarī-Eingaben wie `किताब` -> `kitāb`), sodass persisch-arabische und klassische Hindi/Urdu-Lemmata direkt gefunden werden.
- **NWS Halle Direktsuche (`src/providers/monierWilliams.ts`)**: Übergibt den Suchbegriff in Harvard-Kyoto direkt an `https://nws.uzi.uni-halle.de/search?q=...&lang=de`.
- **Betriebsarten- & Desktop-Download-Hinweise (`src/App.vue`)**: Verweis auf die 3 Betriebsarten (Browser, Browser-PWA, Desktop-App) und Direktlink zur Desktop-Release-Seite im Offline-/Download-Modal, unter *Korpora & Gliederung* (bei deaktiviertem Online-Import) und im Hilfe-Modal.

---

## v0.5.0 (2026-11-16)

### Datenintegrität & Kernfunktionen
- **Desktop-Auto-Updater (`src/services/updater.ts`, `tauri-plugin-updater`)**: Automatische Update-Prüfung 4 Sekunden nach App-Start sowie manuelle Prüfung im Offline-/Download-Modal (`🔄 Nach Updates suchen`) mit signierten Paketen über `latest.json` unter vollständigem Erhalt der lokalen SQLite-Datenbank (`alexis.db`).
- **Sichtbarer Betriebsmodus-Indikator (`src/App.vue`, `docs/BENUTZERHANDBUCH.md`)**: Unter *Korpora & Gliederung* und im Offline-/Download-Modal wird nun transparent angezeigt, ob Alexis als *Browser / PWA (Wortschatz Read-Only)* oder *Desktop-App (SQLite Read-Write)* läuft; das Benutzerhandbuch stellt klar, dass eigene TSV-Kuration die Desktop-App erfordert.

### Plattform- & Backend-Stabilität
- **Multi-Plattform Desktop-CI (`.github/workflows/release-desktop.yml`)**: Automatisierter Build und Signierung für macOS (`universal-apple-darwin` `.dmg`/`.app`), Windows (`.msi`/`.exe`) und Linux (`.AppImage`/`.deb`) inklusive konsolidiertem `latest.json`-Updater-Manifest.

---

## v0.4.0 (2026-11-16)

### Datenintegrität & Kernfunktionen
- **Hindi-Wörterbuch (`src/providers/hindiDictionary.ts`)**: Neuer Provider mit Inline-Definitionen über die Wiktionary REST API (inkl. automatischer Schwa-Tilgung bei IAST-Eingaben wie `kitāb` -> `किताब`) sowie Direktlinks auf **McGregor (Oxford Hindi-English)**, **Platts (Classical Hindi & Urdu)** (DSAL Chicago) und **Wiktionary**.
- **Erweiterter Sanskrit-Wörterbuch-Hub (`src/providers/monierWilliams.ts`)**: Parallele Abfrage von **Monier-Williams (1899, EN)** und **Böhtlingk Petersburger Wörterbuch (DE)** über den aktiven `csl-apidev/getword.php`-Endpunkt (inkl. IAST-/HK-/Devanāgarī-zu-SLP1-Konvertierung) sowie Direktlinks zu **DCS** und **NWS Halle**.
- **Wörterbuch-Tab (`src/App.vue`, `docs/BENUTZERHANDBUCH.md`)**: Sprachumschalter zwischen Sanskrit und Hindi (automatisch vorbelegt nach aktivem Korpus), Race-Condition-Schutz (`dictSearchSeq`) und aktualisiertes Benutzerhandbuch.

### Plattform- & Backend-Stabilität
- **PWA Service Worker (`public/sw.js`, `src/main.ts`)**: Cache auf `alexis-cache-v2` erhöht, `localhost`/`127.0.0.1` vom Caching ausgenommen und Online-PWA auf Network-First mit Offline-Fallback umgestellt, damit neue Releases ohne manuelles Cache-Leeren erscheinen.

---

## v0.3.2 (2026-11-14)

### Datenintegrität & Kernfunktionen
- **Qualitätsbereinigung Hindi-Korpus**: 2 fehlende IAST-Makrons ergänzt (`dīvār`, `bagūlā`) und 10 deutschsprachige POS-Kürzel (`konj`, `ptk`) auf kanonische Codes (`conj`, `part`) normalisiert; Korpus-Audit schliesst mit 0 Fehlern und 0 Hinweisen ab.
- **Qualitätsbereinigung `payer_sanskrit.json`**: 12 nachgestellte Genus-Marker (`m.`/`f.`/`n.`) aus `lemma_translit` in das Feld `gender` verschoben, 14 fehlklassifizierte `noun`-Einträge korrigiert (13 Indeklinabilia auf `ind`, `पा` auf `verb`) sowie Markdown-Formatierungen (`**…**`, `\*`) aus 18 Bedeutungsfeldern entfernt.
- **Wortart-Anzeige (`VocabularyExplorer.vue`)**: `formatPosShort` und `formatPosFull` um deutsche Bezeichnungen für `num`, `interj`, `conj`/`konj`, `part`/`ptk` und `ind` ergänzt.

---

## v0.3.1 (2026-11-14)

### Datenintegrität & Kernfunktionen
- **Redaktions- & Validierungs-Pipeline (`scripts/validate_and_import_hindi.py`)**: Lokales CLI-Werkzeug zur Massenprüfung via Free Dictionary API, Genus-/Wortart-Abgleich via Lexicala API mit SQLite-Cache (`scripts/.cache/hindi_lexicon.sqlite`), IAST-Prüfung auf Hindi-Schwa-Tilgung und Nukta-Konsistenz (inkl. optionalem LLM-Check) sowie kontrolliertem `--apply`-Import in das Hindi-Korpus.
- **Nukta-Bereinigung (Hindi)**: 8 IAST-Umschriften mit Devanāgarī-Nuktas (`क़`, `ग़`) auf kanonisches `q` / `ġ` korrigiert (`qamīz`, `qālīn`, `bāqī`, `qarīb`, `ġaltī se`, `vaqt`, `vāqaī`, `śauq se`).
- **Dokumentation (`REDAKTIONSWORKFLOW.md`, `CHEATSHEET_REDAKTION.md`, `BENUTZERHANDBUCH.md`)**: Vollständige Dokumentation der Redaktions-Pipeline sowie Aktualisierung des eingebetteten VitePress-Hilfe-Overlays.

### Sicherheit & Sandbox
- **Online-TSV-Import gesperrt (`src/App.vue`)**: Das Einlesen neuer TSV-Wortschätze ist in der öffentlichen Web-App / PWA deaktiviert (`canImportCorpora`), sodass ausschliesslich kuratierte, über Git eingespielte Referenz-Korpora online ausgeliefert werden. Die persönlichen Leitner-Boxen (1–5) bleiben lokal im Browser vollständig aktiv.

### Plattform- & Backend-Stabilität
- **`.gitignore`-Härtung**: Lokale SQLite-Caches (`scripts/.cache/`, `*.sqlite`, `*.db`) vom Git-Tracking ausgeschlossen.

---

## v0.3.0 (2026-10-30)

### Datenintegrität & Kernfunktionen
- **Vokabel-Explorer & Listenansicht (`VocabularyExplorer.vue`)**: Dedizierter Arbeitsbereich zum Durchsuchen, Filtern (Band, Lektion, Leitner-Box, Fälligkeit, Wortart), Sortieren und Inspizieren des gesamten Wortschatzes inklusive Deklinations- und Konjugations-Drawer sowie gezieltem Ad-hoc-Training („Auswahl jetzt üben").
- **Bidirektionaler Transliterations-Transformer (`transliteration.ts`)**: Echtzeit-Konvertierung zwischen IAST, Harvard-Kyoto (HK) und Devanāgarī (im Browser via TypeScript-Engine und in Tauri via Rust `vidyut-lipi`) in allen Such- und Eingabefeldern.
- **Lektionsgenauer & gefilterter TSV-Export (`storage.ts`)**: Export ausgewählter Bände, Lektionen oder beliebiger Filteransichten als standardisierte `.tsv`-Datei mit automatischer Bereinigung von Steuerzeichen (`\r`, `\n`, `\t`).
- **Native Sprachausgabe / Web Speech TTS (`speech.ts`)**: Integrierte Devanāgarī-Aussprache (`🔊`-Buttons auf der Lernkarte, im Vokabel-Explorer und im Deklinations-/Konjugations-Drawer sowie Tastaturkürzel `v`) mit gedrosseltem Lerntempo (`rate = 0.88`) und WebKit/Safari-kompatibler `hi-IN`-Fallback-Synchronisation für Sanskrit.
- **Benutzerhandbuch (`docs/BENUTZERHANDBUCH.md`)**: Dokumentation der Local-First-Architektur (Read-Only-Server vs. lokaler Speicher), Datensouveränität, PWA-Aktualisierung, Leitner-Systematik und TSV-Spezifikation.

### Sicherheit & Sandbox
- **Dual-Licensing**: Explizite Trennung zwischen Quellcode (`MIT`) und linguistischen Korpora (`CC-BY-4.0`) in `LICENSE`, `package.json` und `README.md`.
- **Read-Only Server-Architektur**: Vollständige Kapselung nutzereigener Importe und Lernfortschritte im lokalen Browser-/App-Speicher ohne Server-Schreibzugriff.

### Performance & Rendering
- **Vorberechnete Transliterations-Tabellen**: Einmalige Modul-Initialisierung der invertierten Devanāgarī-zu-IAST/HK-Mappings unter Wahrung kanonischer IAST-Zeichen (`ṃ`, `oṃ`).

### Plattform- & Backend-Stabilität
- **Vereinheitlichtes Branding**: Konsistente Bezeichnung „Alexis — Vokabeltrainer" über PWA-Manifest (`public/manifest.json`), Tauri-Konfiguration (`src-tauri/tauri.conf.json`) und Paketmetadaten hinweg.

---

## v0.2.0 (2026-10-25)

### Datenintegrität & Kernfunktionen
- Initiales Release der hybriden Vue 3 / Tauri v2 Architektur mit Leitner-5-Boxen-SRS, integriertem Hindi-Wortschatz, Payer-Sanskrit-Kurs und Monier-Williams-Wörterbuchanbindung.
