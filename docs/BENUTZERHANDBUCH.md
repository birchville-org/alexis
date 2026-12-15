# Alexis — Benutzerhandbuch

> **Alexis** ist ein offline-fähiger, datensouveräner Vokabeltrainer, Korpus-Reader und Wörterbuch-Hub für moderne und klassische Sprachen (Hindi, Sanskrit).

---

## 1. Philosophie & Architektur: Datensouveränität (Local-First)

Alexis unterscheidet sich grundlegend von herkömmlichen Vokabel-Cloud-Diensten durch das Prinzip **Zero-Config Local-First**:

### 1.1 Der Server als schreibgeschützte Basis (Read-Only)
- **Kanonischer Datenbestand**: Die auf `docs.birchville.org/alexis/` bereitgestellte Web-App dient als statische Verteilungsbasis. Sie liefert den Programmcode und die verifizierten offenen Grundstock-Korpora (*Hindi — Grund- & Aufbauwortschatz*, *Altgriechisch — Grund- & Aufbauwortschatz*) sowie den *Sanskritkurs — Alois Payer*.
- **Schreibgeschützte Server-Ansicht**: GitHub Pages ist ein rein statischer Webserver ohne Datenbank und ohne Schreib-API. In der reinen Browser-/Server-Ansicht sind Wortschatz-Prüfung (`Online prüfen`), Einzelwort-Editor und TSV-Import bewusst ausgeschaltet, damit Besucher auf einem einheitlichen, unveränderten Referenzbestand lernen.
- **Inhaber-Kuration (Redaktions-Pipeline)**: Neue offizielle Wörterbücher oder Lektionen werden ausschliesslich lokal durch den Redaktor validiert (siehe [REDAKTIONSWORKFLOW.md](REDAKTIONSWORKFLOW.md)) und über authentifizierte Git-Commits (`git push`) eingespielt.

### 1.2 Welcher Modus passt zu meinem Anwendungsfall? (3 Use Cases)
- **Use Case 1 — Reiner Online-Betrieb im Browser (Server-Ansicht):**
  Du übst direkt im Browser mit dem vorgegebenen, kuratierten Standard-Wortschatz vom Server (Stammdaten schreibgeschützt; Prüf- und Editierfunktionen am Wortschatz deaktiviert). Dein persönlicher Lernfortschritt (Leitner-Boxen 1–5) sowie persönliche Notizen werden dabei lokal in deinem Browser (`IndexedDB`) gespeichert.
- **Use Case 2 — Installierte Web-App (PWA) für Offline-Lernen & individuelle Anpassungen:**
  Du installierst Alexis aus dem Browser heraus als eigenständige App (`standalone`) und kannst komplett offline lernen. Für diesen individuellen Datensatz sind Online-Wörterbuchprüfung, Einzelwort-Editor und TSV-Import lokal freigeschaltet (`IndexedDB` mit Eintrags-Overrides). Sobald das Gerät online ist, aktualisiert sich das Basis-Korpus im Hintergrund, ohne lokale Änderungen oder Lernstände zu überschreiben *(regelmässiges `.json`-Backup empfohlen)*.
- **Use Case 3 — Desktop-Applikation (macOS, Windows, Linux) für dauerhafte Eigenbestände:**
  Du lädst und installierst die eigenständige Desktop-App über die [GitHub Releases](https://github.com/birchville-org/alexis/releases/latest). Sie speichert alle Daten, Korrekturen und eigene Wortlisten (`.tsv`) dauerhaft in einer lokalen `SQLite`-Datenbank auf der Festplatte.

### 1.3 Lokale Datenspeicherung & Datenschutz
- **100 % lokal auf dem Endgerät**: Lernstände, persönliche Notizen sowie lokale Korrekturen/Importe (in PWA via `IndexedDB` und in der Desktop-App via `SQLite`) bleiben ausschliesslich auf Ihrem Gerät.
- **Keine Server-Synchronisation**: Es werden keinerlei persönliche Lerndaten, Lernstände, Zeitstempel oder selbsterstellte Wortschätze an einen Server übertragen. Sie behalten die uneingeschränkte Kontrolle über Ihre Daten.

### 1.4 Automatische Programm-Updates
- **Browser & PWA**: Sobald Ihr Endgerät mit dem Internet verbunden ist, prüft der Service Worker (Network-First) im Hintergrund, ob eine neuere Version von Alexis vorliegt, und aktualisiert App-Shell sowie kanonische Wörterbücher. Eine aus dem Hintergrund fortgesetzte, installierte PWA (iPhone/iPad/Android) lädt dabei nicht von selbst neu: Alexis vergleicht daher beim Start, beim Zurückkehren in die App und alle 30 Minuten die geladene Programmversion mit dem Server und zeigt bei Abweichung das Banner **„Neue Version von Alexis verfügbar“** mit **🔄 Jetzt aktualisieren** (Lernstände bleiben erhalten).
- **Desktop-App (Tauri)**: Die Desktop-App prüft 4 Sekunden nach dem Start automatisch (sowie jederzeit manuell über **💾 Offline / Download** -> **🔄 Nach Updates suchen**) gegen GitHub Releases auf signierte Updates und installiert diese direkt in der App. Zudem gleicht sie einmalig pro App-Start unveränderte Standard-Einträge in `alexis.db` über `sync_canonical_corpus_bundle` automatisch mit korrigierten Stammkorpora ab (`user_modified = 0`; vor der erstmaligen Migration älterer Datenbanken wird eine Sicherung `alexis.db.pre-user-modified.bak` angelegt).
- **Erhalt lokaler Daten**: Ihre persönlichen Lernfortschritte, Notizen sowie manuell bearbeitete oder per TSV zusammengeführte/importierte Einträge (`entries.user_modified = 1` in `alexis.db` bzw. `IndexedDB`) bleiben bei jedem Update und Kanon-Abgleich erhalten.

### 1.5 Handhabung eigener Wörterverzeichnisse
- **Warum kein automatisches Teilen?** Viele Lernende erfassen Wortschätze aus urheberrechtlich geschützten Lehrbüchern. Ein automatisches Hochladen auf einen Server würde rechtliche Probleme aufwerfen, Datenschutzvereinbarungen erfordern und zu unkontrolliertem Datenwildwuchs führen.
- **Souveräner Peer-to-Peer-Austausch**: Wenn Sie selbsterstellte Lektionen mit anderen teilen möchten, nutzen Sie die integrierte TSV-Export-Funktion. Sie erhalten eine saubere Textdatei (`.tsv`), die Sie per E-Mail, Messenger oder USB-Stick weitergeben können.
- **Kuratierter Beitrag & Gutachter-Delta (`?review=1`):** Haben Sie ein vollständiges gemeinfreies oder lizenziertes Werk erarbeitet, kann dieses per GitHub Pull Request vorgeschlagen werden. Für gezielte Fachkorrekturen ohne Git schaltet der URL-Parameter `?review=1` einen lokalen Gutachter-Modus frei, dessen Korrekturen sich als kompaktes JSON-Delta (`alexis-review-delta-v1`) exportieren und vom Redaktor einspielen lassen.

---

## 2. Der Trainer (Lernkarten & Leitner-System)

Der Trainer setzt auf ein didaktisch klares, stressfreies **5-Boxen-Leitner-System** mit festen Intervallen:

| Box | Zeitintervall bis zur Wiedervorlage |
| :--- | :--- |
| **Box 1** | Täglich (1 Tag) |
| **Box 2** | Nach 3 Tagen |
| **Box 3** | Nach 7 Tagen (1 Woche) |
| **Box 4** | Nach 14 Tagen (2 Wochen) |
| **Box 5** | Nach 30 Tagen (1 Monat) — *Dauergedächtnis* |

### Die 4 Bewertungstasten
Nach dem Aufdecken der Karte zeigt eine **5-Fächer-Leiste** direkt über den Bewertungstasten die aktuelle Box und beim Überfahren einer Taste vorab das Zielfach samt Wartezeit. Es stehen 4 Bewertungen zur Verfügung:
1. **Taste 1 (Nochmal):** Die Karte fällt sofort in **Box 1** zurück (Intervall: 1 Tag).
2. **Taste 2 (Schwer):** Die Karte bleibt in der aktuellen Box (Intervall: 1 Tag zur Wiederholung).
3. **Taste 3 (Gut / 2x Leertaste):** Die Karte steigt um **+1 Box auf** (z. B. Box 1 ➔ Box 2: 3 Tage).
4. **Taste 4 (Einfach):** Die Karte steigt um **+1 Box auf mit Bonussprung** (z. B. Box 1 ➔ Box 2: 5 Tage).

### Dynamische Steuerung
- **Richtungsumkehr (Taste `r` oder Schalter `⇄`):** Schaltet jederzeit zwischen *Zielsprache ➔ Deutsch* (Verständnis) und *Deutsch ➔ Zielsprache* (aktive Reproduktion inkl. Geschlechts-Abfrage) um, ohne Kartendopplungen zu erzeugen.
- **Reihenfolge (Taste `s` oder Schalter `🔀`):** Startet standardmässig im Zufallsmodus (*Shuffle*) und wechselt per Klick oder Taste `s` zwischen Zufalls- und alphabetischem/curricularem Ablauf (Einstellung wird lokal gemerkt).
- **Fälligkeitsfilter (*„Nur fällige Wiederholungen“*):** Beim Start aktiv, sodass ausschliesslich nach dem 5-Boxen-Leitner-Zeitplan fällige Karten erscheinen; über das Abwählen in *Korpora & Gliederung* oder *„Alle Karten erneut durchgehen“* lässt sich jederzeit frei üben.
- **Sprachausgabe (Taste `v` oder Button `🔊`):** Liest die aktuelle Vokabel über die native Sprachengine des Betriebssystems vor.
- **Grammatik-Schublade (Taste `g`):** Klappt bei flektierbaren Wörtern die Deklinationstabelle oder Verbstämme mit Hinweisen zur Ergativ-Syntax (*ne*) auf.
- **Umschrift (Taste `u` oder `t`):** Blendet die wissenschaftliche IAST-Transliteration ein oder aus.

### 2.1 Technische Architektur der Sprachausgabe (Sanskrit-Audio & W3C Web Speech API)
Für die Vertonung der Vokabeln (`src/services/speech.ts`) kombiniert Alexis eingebettete Sanskrit-Aufnahmen mit dem **W3C Web Speech API Standard** (`window.speechSynthesis` / `SpeechSynthesisUtterance`):

- **Eingebettetes Sanskrit-Audio (`payer-sanskrit`, 880 Einträge):** Alle Wörter von *Sanskritkurs — Alois Payer* nutzen vorgefertigte `.m4a`-Clips (`public/audio/sa/`) mit klassischer Sanskrit-Phonetik. In der **Tauri-Desktop-App** sind die 880 Clips direkt gebündelt und vollständig offline verfügbar; im **Browser / als PWA** (iPhone, iPad, Android) werden sie online direkt geladen und lassen sich über **💾 Offline / Download -> Sanskrit-Audio offline speichern (~5,7 MB)** dauerhaft im Browser-Cache (`alexis-sanskrit-audio-v1` mit HTTP-206-Range-Unterstützung in `public/sw.js`) ablegen. Ohne gespeicherten Audio-Cache greift offline der Web-Speech-Fallback. Referenz & Lizenz: [AI4Bharat / HuggingFace Indic Parler-TTS](https://huggingface.co/ai4bharat/indic-parler-tts) (`ai4bharat/indic-parler-tts`, Sprecher *Aryan*, Apache-2.0).
- **Kein externer Cloud-TTS-Dienst / kein API-Schlüssel:** Weder beim Sanskrit-Audio noch bei der System-Sprachsynthese werden Vokabeln an externe TTS-Dienste gesendet.
- **Verwendete Systemstimmen für Hindi & eigene TSV-Importe (Fallback):**
  1. **macOS & iOS (Safari, Tauri Desktop, Chrome):** Apples Systemstimme **„Lekha"** (`hi-IN`). Für maximale Klangqualität kann in den macOS-/iOS-Systemeinstellungen unter *Bedienungshilfen ➔ Gesprochener Inhalt ➔ Systemstimme ➔ Stimme verwalten ➔ Hindi* das Paket **„Lekha (Erweitert)"** bzw. **„Lekha (Premium)"** kostenfrei nachgeladen werden.
  2. **Desktop Google Chrome:** `Google हिन्दी` (`hi-IN`).
  3. **Windows 10/11 (Edge, Chrome, Tauri Desktop):** Microsofts Systemstimmen **„Microsoft Swara"** oder **„Microsoft Hemant"** (`hi-IN`).
  4. **Android:** **Google Speech Recognition & Synthesis** (`hi-IN` / `sa-IN`).
- **Phonetische Artikulation & Fallback:**
  - Für Hindi sowie eigene Importe bleibt das Sprechtempo leicht gedrosselt (`rate = 0.88`). Fehlt bei neu importierten Sanskrit-Karten ein `.m4a`-Clip im Manifest, fällt Alexis automatisch auf `sa-IN` bzw. `hi-IN` der Web Speech API zurück.

---

## 3. Vokabelliste & Vokabel-Explorer

Der Reiter **Vokabelliste** bietet eine vollständige tabellarische Übersicht über den Vokabelbestand, ohne dass ein Bewertungszwang besteht:

- **Echtzeit-Volltextsuche mit Transliterations-Transformer:**
  - Erkennt Eingaben in Devanāgarī, IAST oder Harvard-Kyoto (`kRSNa` ➔ findet `कृष्ण` und `kṛṣṇa`).
  - Vergleicht Umschriften Unicode-normalisiert (`NFC`) und diakritikaunabhängig (`mahaga` oder `mahãga` ➔ findet `mahãgā`, `ke piche` ➔ findet `ke pīche`).
  - Der Button **`अ ⇄ a`** im Suchfeld konvertiert den Suchbegriff auf Knopfdruck zwischen Schrift und Umschrift.
- **Filter-Leiste:**
  - *Umfang:* Aktuelle Gliederungsauswahl vs. gesamtes Korpus.
  - *Band & Lektion:* Gezielte Eingrenzung auf bestimmte Kapitel.
  - *Box / Status:* Nur Vokabeln einer bestimmten Box (1–5) oder nur heute fällige Karten anzeigen.
  - *Wortart:* Filterung nach Substantiven, Verben, Adjektiven oder anderen Wortarten.
  - *Lesehilfe (`अ + IAST Interlinear`):* Optionaler Umschalter für interlineare `<ruby>`-Umschrift direkt unter Devanāgarī-Formen in der Vokabeltabelle, im Detailmodal sowie in den Substantiv-Deklinationen und Verb-Paradigmen (wird lokal im Browser via `localStorage` gespeichert).
- **Aktionen:**
  - **`▶️ Diese Auswahl im Trainer üben`:** Übergibt exakt die gefilterte Liste an den Trainer, um sofort eine massgeschneiderte Lerneinheit zu starten.
  - **`➕ Wort hinzufügen` (PWA & Desktop-App):** Ermöglicht das direkte Erfassen neuer Vokabeln in jedem editierbaren Korpus (Hindi sowie z. B. Sanskrit). Die Umschrift in IAST oder Harvard-Kyoto wird automatisch in Devanāgarī umgewandelt; bei Hindi-Korpora holt **🔍 McGregor abfragen** englische Bedeutungen, Wortart und Genus live vom *Oxford Hindi-English Dictionary (DSAL)* als Referenz (Übernahme per Klick auf einen Treffer bzw. Vorbelegung leerer Felder bei exaktem Lemma-Treffer) sowie einen anklickbaren **DE-Vorschlag** (maschinelle Übersetzung via Google Translate, `translate.googleapis.com`), während **↗ Glosbe (DE)** das Hindi–Deutsch-Wörterbuch direkt im Browser-Tab öffnet und die deutsche Übersetzung direkt eingetragen sowie lokal gespeichert wird.
  - **`📥 TSV herunterladen`:** Speichert den gefilterten Datenbestand als `.tsv`-Datei.
  - **`📋 Als TSV kopieren`:** Kopiert die Tabelle für Tabellenkalkulationen in die Zwischenablage.
  - **`🔊` in jeder Zeile:** Sofortige Audio-Aussprache des Eintrags.

---

## 4. Korpora & Gliederungen (Verwaltung & Export)

Im Reiter **Korpora & Gliederung** bestimmen Sie, welche Lehrwerke und Lektionen aktiv gelernt werden:

- **Multi-Selektion:** Wählen Sie durch einfaches Anhaken einzelne oder mehrere Bände und Lektionen aus.
- **Lektions-Export (`📥 TSV`):** Jede Lektion verfügt über einen separaten Export-Button, um den Wortschatz als strukturierte Textdatei zu sichern.
- **Sammel-Export:** Über *„📥 Gewählte als TSV exportieren“* können mehrere markierte Lektionen in einer Datei zusammengefasst heruntergeladen werden.
- **Lokale Pflege & eigene Lehrmittel (privat auf deinem Gerät):** In der installierten PWA (`IndexedDB`) und der Desktop-App (`SQLite`) können bestehende Datensätze lokal geprüft, bearbeitet und per TSV erweitert werden. Um ein eigenes geschütztes Lehrbuch (z. B. *„Mein Lehrbuch — Band 1, Lektion 1“*) privat nach Lektionen abzubilden, ohne fremde Verlagsdaten zu veröffentlichen, stehen zwei Wege bereit:
  1. Über **`➕ Neues Korpus / Lehrbuch`** ein eigenes Korpus für die gewünschte Sprache anlegen (z. B. *„Mein Lehrbuch“*, Band `v1`).
  2. **Direktübernahme im Explorer oder 3-Spalten-Lookup-TSV:** Im **Wortbestand (Explorer)** können Wörter per Checkbox (oder **`+`** pro Zeile / in der Detailansicht) markiert und über **`📂 In Korpus übernehmen`** direkt mit gewünschtem Band, Lektion, Tags und Notiz in das private Korpus kopiert werden. Alternativ lässt sich eine minimale 3-Spalten-TSV (`volume`, `lesson`, `lemma`, optional `pos`, `tags`, `notes`) über **`📥 TSV importieren`** laden: Alexis sucht jeden Eintrag offline im offenen Grundstock (`hi-core` / `grc-core`, `CC BY-SA 4.0`; `payer-sanskrit`, gemeinfrei gemäss Autor), bietet bei Homographen eine Auswahlliste und erzeugt für fehlende Wörter bei Bedarf eine vorausgefüllte 10-Spalten-TSV-Vorlage zum Nachtragen. Vollständige 9-/10-Spalten-TSVs (`meaning_de` / `meaning_en`) werden weiterhin direkt übernommen.
  3. Regelmässig über **`💾 Offline / Download -> 💾 Lernstand sichern (.json)`** ein lokales `alexis-backup-v2`-Backup anlegen (enthält neben allen Lernständen und Notizen auch sämtliche privaten Korpora).
  In der reinen Server-/Browser-Ansicht bleibt der Referenzwortschatz schreibgeschützt; offizielle Korpus-Updates pflegt der Redaktor über [REDAKTIONSWORKFLOW.md](REDAKTIONSWORKFLOW.md).

---

## 5. Wörterbuch-Hub

Der Reiter **Wörterbuch** bündelt Online-Wörterbücher für beide Korpussprachen und wählt standardmässig die Sprache des aktiven Lehrwerks:
- **Hindi (Wiktionary & DSAL)**: Inline-Definitionen über die Wiktionary REST API (inkl. Hybrid-Hindi-Transliteration mit Ohala-Schwa-Tilgung, voller Nukta-Unterstützung und einheitlichem IAST `ṃ`, z. B. `kitāb` -> `किताब`) sowie Direktlinks zu *McGregor (Oxford Hindi-English Dictionary)*, *Glosbe (Hindi–Deutsch)* (`de.glosbe.com/hi/de`) und *Platts (Classical Hindi & Urdu)* auf DSAL Chicago.
- **Sanskrit (MW, PW, DCS & NWS)**: Parallele Inline-Abfrage von *Monier-Williams (EN)* und *Böhtlingk Petersburger Wörterbuch (DE)* über das *Cologne Sanskrit Lexicon* (inkl. IAST-/HK-/Devanāgarī-zu-SLP1-Normalisierung) sowie Links zum *Digital Corpus of Sanskrit (DCS)* (im Browser / in der PWA direkt auf den Suchtreffer via `referrerpolicy="origin"`; in der Desktop-App öffnet sich wegen fehlendem HTTP-Referer die DCS-Startseite zur manuellen Suche mit entsprechendem Hinweis) und zum *Nachtragswörterbuch des Sanskrit (NWS Halle)*.

---

## 6. Offline-Nutzung & Datensicherung

Über die Schaltfläche **💾 Offline / Download** in der Kopfzeile, im **Hilfe-Handbuch (Kapitel 1)** sowie im Reiter **Statistik**:
- **PWA-Installation:** Installation als eigenständige Desktop- oder Mobile-App (funktioniert ohne Internetverbindung).
- **Lernstand-Backup (`.json`, Schema `alexis-backup-v2`):** Zeigt das Datum und den Umfang des zuletzt auf diesem Gerät ausgelösten Backups an und sichert per 1-Klick sämtliche Box-Zuordnungen, Fälligkeitsdaten, persönlichen Lernnotizen (`userNote`) sowie lokale Eintrags-Overrides und eigene TSV-Importe (Desktop-App `SQLite` und PWA `IndexedDB` identisch). Über *„📂 Backup einspielen (.json)“* wird der Inhalt vorab geprüft und nach Bestätigung wiederhergestellt (abwärtskompatibel zu älteren v1-Backups); bestehende lokale Lernnotizen bleiben erhalten, falls ein Backup-Eintrag keine Notiz enthält.
- **Korpus-Download:** Lädt den vollständigen Rohdatenbestand des aktiven Lehrwerks herunter.

---

## 7. Tastaturkürzel-Referenz

| Taste | Funktion |
| :--- | :--- |
| `Leertaste` / `Enter` | Karte aufdecken (Vorderseite ➔ Rückseite) |
| `Leertaste` (aufgedeckt) | Schnellbewertung mit „Gut“ (+1 Box) |
| `1` | Bewertung: **Nochmal** (Rückfall auf Box 1) |
| `2` | Bewertung: **Schwer** (Bleibt in aktueller Box, 1 Tag) |
| `3` | Bewertung: **Gut** (Aufstieg +1 Box) |
| `4` | Bewertung: **Einfach** (Aufstieg +1 Box mit Bonusintervall) |
| `v` | **Aussprache anhören** (Sprachausgabe TTS) 🔊 |
| `r` | **Lernrichtung umkehren** (Zielsprache ⇄ Deutsch) |
| `s` | **Reihenfolge umschalten** (Zufall / Shuffle ⇄ Curricular) |
| `g` | **Grammatik / Paradigma** ein- oder ausklappen |
| `u` / `t` | **Umschrift (IAST)** ein- oder ausblenden |

---

## 8. TSV-Importspezifikation

Eigene Wortschatzlisten müssen als Tabstopp-getrennte Textdateien (UTF-8, `.tsv` oder `.txt`) formatiert sein. Die erste Zeile muss folgende Spaltenüberschriften tragen:

```tsv
volume	lesson	native	transliteration	pos	gender	meaning_de	meaning_en	tags	notes
v1	1	अच्छा	acchā	adj	-	gut; in Ordnung	good; fine, nice	grundstufe;adjektiv	oft am Satzanfang
v1	1	किताब	kitāb	noun	f	Buch	book	grundstufe;alltag	< Arab./Pers.
```

- **volume:** Band-Kennung (z. B. `v1`, `payer_vol1`).
- **lesson:** Lektionsnummer (Ganzzahl, z. B. `1`, `2`).
- **native:** Wort in Originalschrift (z. B. Devanāgarī oder polytonisches Griechisch).
- **transliteration:** Wissenschaftliche Umschrift (IAST oder griechische Transliteration).
- **pos:** Wortart (`noun`, `verb`, `adj`, `adv`, `pron`, `num`, `prep`, `postp`, `conj`, `part`, `interj`, `ind`).
- **gender:** Grammatisches Geschlecht (`m`, `f`, `n`, `m/f` oder `-`).
- **meaning_de:** Deutsche Bedeutung (mehrere Bedeutungen durch Semikolon trennen; alternativ oder zusätzlich zu `meaning_en`).
- **meaning_en:** Optionale englische Bedeutung (wird beim TSV-Export getrennt ausgegeben, damit Sprach-Badges wie `EN` beim Re-Import erhalten bleiben; allgemein wird jede Spalte `meaning_<lang>` entsprechend getaggt).
- **tags:** Optionale Schlagworte, durch Semikolon getrennt.
- **notes:** Optionales Freitextfeld (10. Spalte, z. B. Etymologie, Rektion, Eselsbrücke). Bisherige 8- und 9-Spalten-Dateien ohne `meaning_en` / `notes` bleiben kompatibel; beim Export fliessen kuratierte Hinweise und persönliche Lernnotizen hier zusammen (ohne Tabs/Zeilenumbrüche).

### 8.1 Minimaler 3-Spalten-Lookup-TSV (Option A)

Für den schnellen Aufbau privater Lektionslisten ohne eigene Bedeutungsdefinitionen erkennt Alexis beim TSV-Import automatisch Dateien mit den Pflichtspalten `volume`, `lesson` und `lemma` (alternativ `native`) sowie optionalen Zusatzspalten (`pos`, `tags`, `notes`), sofern keine `meaning*`-Spalte vorhanden ist:

- **Offline-Abgleich:** Jeder Eintrag wird gegen den offenen Grundstock derselben Sprache (`hi-core`, `grc-core` oder `payer-sanskrit`) in drei Stufen abgeglichen (exakt, normalisiert ohne Diakritika/Nukta, sowie Transliteration/Beta Code).
- **Vorschau & Homographe:** Ein Vorschau-Dialog zeigt eindeutige Treffer, lässt mehrdeutige Treffer (z. B. je Wortart) gezielt auswählen und stellt für nicht gefundene Wörter eine 10-Spalten-TSV-Vorlage (inkl. vorausgefüllter Umschrift) zum Download bereit.
- **Sichere Speicherung:** Übernommene Einträge erhalten eine eigene neue Entry-ID im Zielkorpus; der Grundstock bleibt unverändert.
