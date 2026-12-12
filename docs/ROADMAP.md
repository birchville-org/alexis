# Alexis — Usability-Roadmap & Konzeptioneller Vergleich mit Anki

> **Philosophie:** Maximaler Lerneffekt durch philologische Präzision und minimale kognitive Reibung (*Zero-Config Local-First*).

---

## 1. Ausgangslage: Warum Alexis statt Anki?

Anki ist ein bewährtes, generisches Karteikartenprogramm, erzeugt jedoch im Lernalltag erhebliche Usability-Hürden:

1. **Konfigurations-Überlastung (*Cognitive Overhead*)**:
   - Dutzende Parameter (*Ease Factor*, *Interval Modifier*, *Leech Thresholds*, *Lapse Steps*).
   - Lernende verbringen viel Zeit mit der Programmverwaltung statt mit dem eigentlichen Vokabellernen.
2. **Karten-Frustration (*Ease Hell*)**:
   - Häufiges Bewerten mit „Nochmal“ drückt den *Ease Factor* unbarmherzig nach unten, sodass dieselben Karten übermässig oft vorgelegt werden und Frustration erzeugen.
   - Nach einer Lernpause droht ein unüberwindlicher „Kartenberg“ (z. B. 500 fällige Karten).
3. **Mangelnde Übersicht & starre Deck-Strukturen**:
   - Wer gezielt nur *„Lektion 1 und 2 vor der Klausur durchgehen“* möchte, muss in Anki umständlich gefilterte Decks (*Filtered Decks*) mit komplexer Suchsyntax anlegen.
   - Es gibt keine einfache, strukturierte Listenansicht, um Vokabeln einer Lektion vorab im Zusammenhang zu überfliegen.
4. **Fehlende philologische & linguistische Intelligenz**:
   - Für indologische und orientalische Sprachen (Hindi, Sanskrit) bietet Anki keinerlei morphologisches Verständnis. Deklinationstabellen, Verbstämme, Ergativ-Syntax (*ne*) und IAST-Transliterationen müssen manuell aufwendig eingetippt oder per HTML-Code gebaut werden.

---

## 2. Der Alexis-Ansatz (Usability-Prinzipien)

| Dimension | Anki | Alexis-Standard |
| :--- | :--- | :--- |
| **Setup & Plattform** | Desktop-Installation + separater Web-Account. | **Zero-Config PWA**: Sofortige Nutzung im Browser per URL, 100% offline-fähig (Local-First mit IndexedDB). |
| **Deck- & Lektionswahl** | Verschachtelte Decks/Subdecks. | **Flexible Multi-Selektion**: Bände und Lektionen mit einem Klick per Checkbox auswählen. |
| **Lernrichtung** | Erfordert separate Kartentypen (*Reversed Cards*), verdoppelt Datenbankeinträge. | **Dynamische Inversion**: Taste `r` oder Schalter `⇄` wechselt die Richtung on-the-fly ohne Kartendopplung. |
| **Reihenfolge** | In Deck-Einstellungen vergraben. | **Direktwahl**: Umschalter `🔀 Zufall / Alphabetisch` (Taste `s`) jederzeit verfügbar. |
| **Grammatik & Morphologie** | Reiner Freitext. | **Automatisierte Paradigmen**: Generiert vollständige Deklinationstabellen, Verbstämme, Ergativ-Regeln und Umschrift. |
| **Spaced Repetition** | SM-2 / FSRS mit Dutzenden Variablen. | **5-Boxen-Leitner-System**: Transparente, feste Intervalle (1, 3, 7, 14, 30 Tage) mit 4 Tasten (1–4) – berechenbar und stressfrei. |
| **Daten-Kuration & Export** | Komplexes CSV-Feld-Mapping. | **Redaktions-Pipeline, Notizen & Delta-Review**: Kuratierte, geprüfte Referenz-Korpora online (Read-Only), 9-Spalten-TSV-Export (`notes`), geräte-lokale Notizen (`user_note`) sowie `?review=1`-Delta-Export. |

---

## 3. Ausbaustufen (Roadmap)

### Phase 1: Vokabel-Explorer & Listenansicht (✓ Implementiert / Live)
- **Problem**: Beim reinen Kartenlernen fehlt der Überblick über den Gesamtkontext einer Lektion.
- **Lösung**: Ein übersichtlicher Reiter *Vokabelliste* (Vokabel-Explorer):
  - Tabellarische Gesamtschau aller Vokabeln der gewählten Lektionen oder des gesamten Korpus (Devanāgarī, IAST, Genus, deutsche Bedeutung, Tags, Leitner-Status).
  - Echtzeit-Volltextsuche und Sofortfilter nach Umfang, Band, Lektion, Leitner-Box (1–5), Fälligkeit und Wortart (Substantive, Verben, Adjektive).
  - Interaktives Detail-Panel mit vollständigen morphologischen Paradigmen (Hindi-Deklinationstabelle und Verb-Stämme mit Ergativ-Erklärung).
  - 1-Klick-Aktion *„Diese Auswahl im Trainer üben“*: Startet sofort eine massgeschneiderte Lerneinheit mit den gefilterten Vokabeln ohne Anki-Deck-Konfigurationsfrust.
  - 1-Klick TSV-Export in die Zwischenablage für Prüfungsvorbereitung und analoges Lernen.

### Phase 2: Native Sprachausgabe (✓ Implementiert / Live)
- **Problem**: Aussprache von Hindi-Wörtern (z. B. Aspirationen, retroflexe Laute wie *ṭ/ḍ*) ist aus reinem Text schwer abrufbar. Externe Audiodateien erfordern viel Speicher und Setup.
- **Lösung**: Audio-Button 🔊 auf der Karte, im Vokabel-Explorer und Tastaturkürzel `v`:
  - Nutzt die native, offline verfügbare Browser-Sprachsynthese (Web Speech API mit `lang: "hi-IN"` und Phonetik-Fallback für Sanskrit).
  - Gezielt verlangsamte Rate (0.88) für maximale phonetische Verständlichkeit bei der Ausspracheschulung.
  - Tastaturkürzel `v` (Voice) im Trainer zum sofortigen Vorsprechen der aktuellen Karte.
  - 100% offline-fähig ohne externe MP3-Audiodateien, Bandbreitenverbrauch oder Serverabrufe.

### Phase 3: Session-Recap (Fehlkarten sofort festigen)
- **Problem**: Bei Anki werden Fehlkarten in sogenannte *Relearn Steps* gesteckt, die den Lernfluss unterbrechen.
- **Lösung**: Am Ende eines Lernstapels erscheint eine klare Zusammenfassung:
  - *„15 Karten gelernt, 3 Karten mit 'Nochmal' bewertet.“*
  - 1-Klick-Aktion: *„Diese 3 Fehlkarten jetzt nochmals festigen?“*

### Phase 4: Favoriten & Prüfungs-Merkliste (★)
- **Problem**: Oft möchte man gezielt 10 bis 20 besonders schwierige Vokabeln markieren.
- **Lösung**: Stern-Icon ★ auf der Karte (Taste `f` für *Favorite*):
  - Schnelle Filterung in der Gliederungsauswahl: *„Nur markierte Vokabeln (★) lernen“*.

### Phase 5: Optionales Tastatur-Schrifttraining
- **Problem**: Passive Wiedererkennung reicht oft nicht aus, um die Schrift aktiv reproduzieren zu können.
- **Lösung**: Zuschaltbarer Modus *„Tippen statt nur Aufdecken“*:
  - Bei der Richtung *Deutsch ➔ Hindi* erscheint ein Eingabefeld (IAST oder Devanagari).
  - Sofortiges visuelles Feedback beim Drücken der Eingabetaste. Wer nicht tippen will, nutzt weiterhin die Leertaste zum Aufdecken.

---

## 4. Meilensteine: v1.0 vs. v2.0

### Release v1.0 — Indologie-Fokus (Hindi & Sanskrit)
- **Ziel**: Stabiler, vollständig geprüfter Funktionsumfang für **Hindi (`hi`)** und **Sanskrit (`sa`)** über alle drei Betriebsarten (Browser, PWA, Desktop-App mit SQLite & Auto-Updater).
- **Umfang**: Feinschliff der bestehenden HI/SA-Korpora, persönliche Lernnotizen (`user_note`) + 9-Spalten-TSV (`notes`), Einzelwort-Editor mit `Git-Sync`, `?review=1`-Gutachter-Deltas (`alexis-review-delta-v1`), Online-Wörterbuchprüfung (`Wiktionary hi`, `Cologne MW`) sowie optional Umsetzung der Phasen 3–5.

### Release v2.0 — Multi-Language-Verallgemeinerung (`grc`, `fr`, `it`, `en`, `rm`, …)
- **Sprach-Profile (`LanguageProfile`) (✓ Implementiert)**: Ablösung der binären `isHindi`-Logik durch deklarative Profile pro `lang_code` (Transliteration, Morphologie, TTS-Locale, UI-Platzhalter).
- **Neues Korpus anlegen & verwalten (✓ Implementiert)**: Direkt in *Korpora & Gliederung* eigene Sprachkurse anlegen/löschen und per `.tsv` oder Einzelwort-Editor lokal kuratieren.
- **Erweiterter Wörterbuch-Hub, Audit & Editierbare URLs (✓ Implementiert)**: Konfigurierbare Online-Wörterbuch-Links pro Sprache (`dictionaryLinks.ts`) mit Platzhaltern, Altgriechisch-Provider (`Wiktionary`, `Logeion`, `LSJ.gr`, `Perseus`, `de.wiktionary.org`, `Gottwein`) und `alexis-backup-v2`-Sicherung.
- **Zweisprachiges UI (`DE` / `EN`) & Typografie (✓ Implementiert)**: Umschaltbare Oberfläche inkl. lokalisierter Korpus-/Band-/Lektions-Metadaten, DE/EN-Bedeutungsauswahl mit Fallback-Badge, polytonische Griechisch-Normalisierung (`NFD`) und `.script-grek`-Schriftbild.
- **Offene Grundstock-Korpora & Per-Korpus-Lizenzierung (✓ Implementiert)**: Lehrwerkunabhängige Basis-Korpora (`grc-core`, `hi-core`) auf Basis von DCC, Nabu/GLAUx, Leipzig Corpora und Wiktionary (`CC BY-SA 4.0`) neben dem persönlich genehmigten `payer-sanskrit`-Korpus.
- **Zurückgestellte strukturelle Architektur-Refactorings**: Aufteilung der grösseren SFC-Komponenten (`App.vue`, `VocabularyExplorer.vue`) und Trennung der Speicher-Backends (`TauriBackend` / `IndexedDbBackend`), Listen-Virtualisierung im Explorer sowie Self-Hosting der Webfonts (`Inter`, `Newsreader`).
- **Private Lehrbuch-Zuordnung per Lektions-Import (Option A) [Backlog]**: Erweiterung um einen 3-Spalten-Import (`band`, `lektion`, `lemma` + optionale `notes`/`tags`) für private Benutzer-Korpora mit automatischer Übernahme von Schriftform, Umschrift, Wortart, Genus und Bedeutungen aus dem offenen Grundstock (`grc-core`, `hi-core`).
- **Sprachspezifische Aussprache & Altgriechisch-Audio (`grc`) [Backlog]**: Nach dem lokalen Import privater Altgriechisch-Wortlisten (1) Hörprobe und bei Bedarf Offline-Audio-Pipeline (`public/audio/grc/`, `.m4a`-Clips via `facebook/mms-tts-grc`, Lizenz `cc-by-nc-4.0`, analog zu `scripts/generate_sanskrit_audio.py`) für altgriechische statt neugriechischer (`el-GR`) Aussprache sowie (2) auswählbare System-/Browser-Stimme pro Sprache in der UI (Erweiterung von `SpeechService.getBestVoice()`).
