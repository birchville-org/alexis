# Alexis — Usability-Konzept & Roadmap

> **Philosophie:** Maximaler Lerneffekt durch philologische Präzision und minimale kognitive Reibung (*Zero-Config Local-First*).

---

## 1. Ausgangslage & Gestaltungsziele

Alexis richtet sich gezielt auf das Vokabel- und Formentraining in **Hindi**, **Sanskrit** und **Altgriechisch** (auf einer modular erweiterbaren Grundstruktur) und setzt dabei auf vier Leitprinzipien:

1. **Minimale Konfiguration (*Zero-Config Local-First*)**:
   - Sofort nutzbar ohne Account-Zwang, ohne komplexe Intervall-Formeln und mit festen, nachvollziehbaren Leitner-Schritten.
2. **Berechenbares Wiederholen ohne Frustration**:
   - Rückstufungen verbleiben transparent im 5-Boxen-Modell statt über versteckte Straffaktoren endlos häufige Wiederholungen auszulösen.
3. **Gezielte Lektions- und Listenübersicht**:
   - Einzelne Bände und Lektionen lassen sich direkt per Checkbox kombinieren oder vorab als strukturierte Tabelle im Vokabel-Explorer durchsehen.
4. **Integrierte philologische Werkzeuge**:
   - Deklinationstabellen, Verbstämme, Ergativ-Syntax (`ne`), präzise Transliteration (IAST / Harvard-Kyoto / Beta-Code) sowie direkte Wörterbuchanbindung sind nativ eingebaut statt über manuelle Kartenvorlagen gepflegt zu werden.

---

## 2. Der Alexis-Ansatz (Usability-Prinzipien)

| Dimension | Alexis-Standard |
| :--- | :--- |
| **Setup & Plattform** | **Zero-Config PWA & Desktop-App**: Sofortige Nutzung im Browser oder offline installiert (`IndexedDB` / `SQLite`). |
| **Korpus- & Lektionswahl** | **Flexible Multi-Selektion**: Bände und Lektionen mit einem Klick per Checkbox auswählen und nach Sprachkorpus filtern. |
| **Lernrichtung** | **Dynamische Inversion**: Taste `r` oder Schalter `⇄` wechselt die Richtung on-the-fly ohne Kartendopplung. |
| **Reihenfolge** | **Direktwahl**: Umschalter `🔀 Zufall / Alphabetisch` (Taste `s`) jederzeit verfügbar. |
| **Grammatik & Morphologie** | **Automatisierte Paradigmen**: Generiert vollständige Deklinationstabellen, Verbstämme, Ergativ-Regeln und Umschrift. |
| **Spaced Repetition** | **5-Boxen-Leitner-System**: Transparente, feste Intervalle (1, 3, 7, 14, 30 Tage) mit 4 Tasten (1–4) – berechenbar und stressfrei. |
| **Daten-Kuration & Export** | **Redaktions-Pipeline, Notizen & Delta-Review**: Offene Basis-Korpora (`CC BY-SA 4.0` bzw. gemeinfreies `payer-sanskrit`), 10-Spalten-TSV (`meaning_de`/`meaning_en`/`notes`), geräte-lokale Notizen (`user_note`) sowie `?review=1`-Delta-Export. |

---

## 3. Ausbaustufen (Roadmap)

### Phase 1: Vokabel-Explorer & Listenansicht (✓ Implementiert / Live)
- **Problem**: Beim reinen Kartenlernen fehlt der Überblick über den Gesamtkontext einer Lektion.
- **Lösung**: Ein übersichtlicher Reiter *Vokabelliste* (Vokabel-Explorer):
  - Tabellarische Gesamtschau aller Vokabeln der gewählten Lektionen oder des gesamten Korpus (Devanāgarī, IAST, Genus, deutsche Bedeutung, Tags, Leitner-Status).
  - Echtzeit-Volltextsuche und Sofortfilter nach Umfang, Band, Lektion, Leitner-Box (1–5), Fälligkeit und Wortart (Substantive, Verben, Adjektive).
  - Interaktives Detail-Panel mit vollständigen morphologischen Paradigmen (Hindi-Deklinationstabelle und Verb-Stämme mit Ergativ-Erklärung).
  - 1-Klick-Aktion *„Diese Auswahl im Trainer üben“*: Startet sofort eine massgeschneiderte Lerneinheit mit den gefilterten Vokabeln.
  - 1-Klick TSV-Export in die Zwischenablage für Prüfungsvorbereitung und analoges Lernen.

### Phase 2: Native Sprachausgabe (✓ Implementiert / Live)
- **Problem**: Aussprache von Hindi-Wörtern (z. B. Aspirationen, retroflexe Laute wie *ṭ/ḍ*) ist aus reinem Text schwer abrufbar. Externe Audiodateien erfordern viel Speicher und Setup.
- **Lösung**: Audio-Button 🔊 auf der Karte, im Vokabel-Explorer und Tastaturkürzel `v`:
  - Nutzt die native, offline verfügbare Browser-Sprachsynthese (Web Speech API mit `lang: "hi-IN"` und Phonetik-Fallback für Sanskrit).
  - Gezielt verlangsamte Rate (0.88) für maximale phonetische Verständlichkeit bei der Ausspracheschulung.
  - Tastaturkürzel `v` (Voice) im Trainer zum sofortigen Vorsprechen der aktuellen Karte.
  - 100% offline-fähig ohne externe MP3-Audiodateien, Bandbreitenverbrauch oder Serverabrufe.

### Phase 3: Session-Recap (Fehlkarten sofort festigen)
- **Problem**: Fehlkarten sollen den Lernfluss nicht durch komplexe Zwischenschritte unterbrechen.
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

## 4. Meilensteine: v1.0.0 vs. v1.1+ / v2.0

### Release v1.0.0 — Produktiver Dreisprachen-Kern (`hi`, `sa`, `grc`) (✓ 2026-12-13)
- **Ziel**: Stabiler, vollständig geprüfter Funktionsumfang für **Hindi (`hi`)**, **Sanskrit (`sa`)** und **Altgriechisch (`grc`)** über alle drei Betriebsarten (Browser, PWA, Desktop-App mit SQLite & Auto-Updater) auf lizenzrechtlich geklärter Datengrundlage.
- **Sprach-Profile (`LanguageProfile`) (✓ Implementiert)**: Ablösung der binären `isHindi`-Logik durch deklarative Profile pro `lang_code` (Transliteration, Morphologie, TTS-Locale, UI-Platzhalter).
- **Neues Korpus anlegen & verwalten (✓ Implementiert)**: Direkt in *Korpora & Gliederung* eigene Sprachkurse anlegen/löschen und per `.tsv` oder Einzelwort-Editor lokal kuratieren (inkl. `Git-Sync` im Dev-Modus und `?review=1`-Gutachter-Deltas `alexis-review-delta-v1`).
- **Erweiterter Wörterbuch-Hub, Audit & Editierbare URLs (✓ Implementiert)**: Konfigurierbare Online-Wörterbuch-Links pro Sprache (`dictionaryLinks.ts`) mit Platzhaltern, Hindi-/Sanskrit-/Altgriechisch-Providern (`Wiktionary`, `McGregor`, `Cologne MW`, `Logeion`, `LSJ.gr`, `Perseus`, `de.wiktionary.org`, `Gottwein`) und `alexis-backup-v2`-Sicherung.
- **Zweisprachiges UI (`DE` / `EN`) & Typografie (✓ Implementiert)**: Umschaltbare Oberfläche inkl. lokalisierter Korpus-/Band-/Lektions-Metadaten, DE/EN-Bedeutungsauswahl mit Fallback-Badge, polytonischer Griechisch-Normalisierung (`NFD`), `.script-grek`-Schriftbild und persönlicher Lernnotizen (`user_note` + 10-Spalten-TSV).
- **Offene Grundstock-Korpora & Per-Korpus-Lizenzierung (✓ Implementiert)**: Lehrwerkunabhängige Basis-Korpora (`grc-core`, `hi-core`) auf Basis von DCC, Nabu/GLAUx, Leipzig Corpora und Wiktionary (`CC BY-SA 4.0`) neben dem gemäss Autor gemeinfreien `payer-sanskrit`-Korpus.
- **Private Lehrbuch-Zuordnung per Lektions-Import (Option A) & Direktübernahme (✓ Implementiert)**: Minimaler 3-Spalten-Import (`volume`, `lesson`, `lemma` + optionale `pos`, `tags`, `notes`) mit automatischem Offline-Abgleich gegen `grc-core`, `hi-core` und `payer-sanskrit`, Homograph-Auswahldialog und 10-Spalten-Restvorlage, ergänzt durch direkte Mehrfachauswahl (`📂 In Korpus übernehmen`) im Explorer sowie Build-Zeit-Sprachfilter (`VITE_ALEXIS_LANGS`).

### Ausblick ab v1.1+ / v2.0 (Backlog)
- **Usability-Phasen 3–5 [Backlog]**: Session-Recap zur gezielten Festigung von Fehlkarten (Phase 3), Favoriten & Prüfungs-Merkliste (`★`, Phase 4) sowie optionales Tastatur-Schrifttraining (Phase 5).
- **Zurückgestellte strukturelle Architektur-Refactorings [Backlog]**: Aufteilung der grösseren SFC-Komponenten (`App.vue`, `VocabularyExplorer.vue`) und Trennung der Speicher-Backends (`TauriBackend` / `IndexedDbBackend`), Listen-Virtualisierung im Explorer sowie Self-Hosting der Webfonts (`Inter`, `STIX Two Text`).
- **Sprachspezifische Aussprache & Altgriechisch-Audio (`grc`) [Backlog]**: Nach dem lokalen Import privater Altgriechisch-Wortlisten (1) Hörprobe und bei Bedarf Offline-Audio-Pipeline (`public/audio/grc/`, `.m4a`-Clips via `facebook/mms-tts-grc`, Lizenz `cc-by-nc-4.0`, analog zu `scripts/generate_sanskrit_audio.py`) für altgriechische statt neugriechischer (`el-GR`) Aussprache sowie (2) auswählbare System-/Browser-Stimme pro Sprache in der UI (Erweiterung von `SpeechService.getBestVoice()`).
- **On-Demand-Sprachpakete & RTL-Unterstützung (v1.1+) [Backlog]**: Ausbau von `VITE_ALEXIS_LANGS` um dynamisch nachladbare Grundstock-Pakete für weitere Quellensprachen (Arabisch, Persisch, Hebräisch, Aramäisch) inklusive `dir="rtl"`-Schriftlayout in Lernkarte und Wortbestand.
