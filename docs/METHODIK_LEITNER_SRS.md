# Methodik des 5-Fächer-Leitner-Systems & Spaced Repetition (SRS)
*Alexis — Vokabeltrainer & Korpus-Hub für Hindi, Sanskrit und Altgriechisch*

---

## 1. Didaktisches Grundprinzip

Alexis setzt auf eine zeitlich gestaffelte Wiederholung (*Spaced Repetition System / SRS*), die auf dem klassischen 5-Fächer-Lernkarteiprinzip von Sebastian Leitner basiert, kombiniert mit adaptiver Fälligkeitsberechnung.

Das Ziel besteht darin, Vokabeln im Langzeitgedächtnis zu verankern, indem eine Karte genau dann wiederholt wird, wenn die Vergessenskurve absinkt.

```
       [ Box 1: Täglich (1 Tag) ] ──────────┐ (bei Fehler / "Nochmal")
                   │ "Gut" / "Einfach"       │
                   ▼                         │
       [ Box 2: Kurzfristig (3 Tage) ] ──────┤
                   │ "Gut" / "Einfach"       │
                   ▼                         │
       [ Box 3: Mittelfristig (7 Tage) ] ────┤
                   │ "Gut" / "Einfach"       │
                   ▼                         │
       [ Box 4: Gefestigt (14–21 Tage) ] ────┤
                   │ "Gut" / "Einfach"       │
                   ▼                         │
       [ Box 5: Langzeitgedächtnis (30–45 Tage) ]
```

---

## 2. Intervall- & Boxenzuweisung

Jede Vokabel verfügt über einen Lernzustand (`StudyCardState`):

| Box | Bezeichnung | Standard-Intervall | Pädagogische Funktion |
| :--- | :--- | :--- | :--- |
| **Box 1** | Neu / Nochmal | **1 Tag** | Unbekannte, neu importierte oder falsch beantwortete Wörter. |
| **Box 2** | Erster Lernerfolg | **3 Tage** | Die Vokabel wurde mindestens einmal erfolgreich gewusst. |
| **Box 3** | Festigung | **7 Tage** | Sitzt im Kurz- bis Mittelfristgedächtnis. |
| **Box 4** | Vertiefung | **14–21 Tage** | Hohe Abrufsicherheit. |
| **Box 5** | Langzeitgedächtnis | **30–45 Tage** | Dauerhaft verankert; nur noch sporadische Auffrischung. |

---

## 3. Bewertungsstufen & Übergangsregeln

Beim Aufdecken einer Karte stehen 4 Bewertungen zur Verfügung (per Klick oder Tastenkombination `1`, `2`, `3`, `4` bzw. `Leertaste`):

### 1. Nochmal (`Taste 1`)
- **Regel**: Die Karte fällt **sofort auf Box 1 zurück**.
- **Neues Intervall**: 1 Tag.
- **Erfolgs-Streak**: Wird auf 0 zurückgesetzt.
- **Fehlzähler (`lapse_count`)**: Wird um +1 erhöht.
- **Fälligkeit**: Morgen fällig (`now + 1 Tag`).

### 2. Schwer (`Taste 2`)
- **Regel**: Die Karte verbleibt in der **aktuellen Box**.
- **Neues Intervall**: 1 Tag (kurze Nachprüfung, kein Boxenaufstieg).
- **Streak**: Bleibt unverändert.

### 3. Gut (`Taste 3` oder 2x `Leertaste`)
- **Regel**: Die Karte steigt um **+1 Box auf** (bis maximal Box 5).
- **Neues Intervall**:
  - Box 1 => Box 2: **3 Tage**
  - Box 2 => Box 3: **7 Tage**
  - Box 3 => Box 4: **14 Tage**
  - Box 4 => Box 5: **30 Tage**
- **Streak**: +1 Erfolg in Folge.

### 4. Einfach (`Taste 4`)
- **Regel**: Die Karte steigt um **+1 Box auf** und erhält einen **Bonus-Intervallsprung**:
  - Box 1 => Box 2: **5 Tage** (statt 3)
  - Box 2 => Box 3: **10 Tage** (statt 7)
  - Box 3 => Box 4: **21 Tage** (statt 14)
  - Box 4 => Box 5: **45 Tage** (statt 30)
- **Streak**: +2 Erfolge in Folge.

---

## 4. Berechnungsformel für Fälligkeiten

Für jede bewertete Karte wird der nächste Fälligkeitszeitpunkt nach folgender Formel berechnet:

```
next_due = aktuelle_zeit + (intervall_tage x 86400 Sekunden)
```

Wird beim Start einer Sitzung der Schalter **„Nur fällige Wiederholungen (Spaced Repetition)“** aktiviert (Standard beim Start), filtert die Datenbankabfrage ausschliesslich Einträge mit:

```
s.next_due <= aktuelle_zeit
```

Ist der Schalter deaktiviert (oder wird nach Abschluss einer fälligen Sitzung *„Alle Karten erneut durchgehen“* gewählt), läuft der freie **Lern- & Drillmodus**, in dem alle Vokabeln der gewählten Lektionen geübt werden können, unabhängig vom Fälligkeitsdatum.

---

## 5. Philologische Besonderheiten & Geschlechts-Zwang

Bei flektierenden Sprachen (Sanskrit, Hindi, Latein, Griechisch) ist das grammatische Geschlecht integraler Bestandteil der lexikalischen Identität:

1. **Substantiv-Kennzeichnung**:
   - Jedes Nomen weist zwingend das Geschlecht auf:
     - `m.` (Maskulinum)
     - `f.` (Femininum)
     - `n.` (Neutrum)
     - `m./f.` (Maskulin / Feminin bei belebten Nomina)
2. **Karten-Layout**:
   - Statusleiste oben: Farbiger Badge (`m. (Maskulinum)` / `f. (Femininum)`).
   - Lösungsseite: Das Geschlechts-Kürzel steht direkt vor der deutschen Übersetzung (z.B. `[m.] Zimmer`, `[f.] Buch`), um die Kongruenz im Satzbau zu sichern.

---

## 6. Duplikat-Eliminierung & Konsolidierung

1. **Gleiches Lemma mit mehreren Bedeutungen**:
   - Kommt ein Lemma mehrfach vor (z.B. `जी` als Höflichkeitspartikel und als `ja`), wird **keine zweite Karte** erzeugt.
   - Die Bedeutungen werden auf einer einzigen Karte als nummerierte Teilbedeutungen zusammengefasst.
2. **Mehrfachauswahl über Bände & Lektionen**:
   - Werden z.B. *Lektion 1 + 2 + 3* gemeinsam ausgewählt, wird jedes Lemma in der Sitzung **höchstens einmal** abgefragt (`GROUP BY e.lemma_native`).
   - Existieren abweichende Lernstände, hat die Karte mit der **niedrigeren Box** (höhere Dringlichkeit) Vorrang.

---

## 7. Umkehrbare Lernrichtung (Hindi ⇄ Deutsch)

Alexis unterstützt zwei Lernrichtungen, die jederzeit per Klick auf den Schalter **`⇄ Richtung`** im Trainer-Header oder über die Tastenkombination **`r`** gewechselt werden können:

1. **Zielsprache ➔ Deutsch (z.B. Hindi ➔ DE)**:
   - **Vorderseite**: Devanagari-Schriftbild (`दुकान`), Umschrift (IAST), Wortart und grammatisches Geschlecht.
   - **Rückseite**: Deutsche Übersetzung mit Geschlechts-Pill (`f. Geschäft, Laden`) und Notizen.
2. **Deutsch ➔ Zielsprache (z.B. DE ➔ Hindi)**:
   - **Vorderseite**: Deutsche Bedeutung(en) in grosser Serifschrift sowie Wortart (`Substantiv`) und Aufforderung zum Geschlechtsabruf (`Geschlecht: ?`).
   - **Rückseite**: Das gesuchte Wort in Devanagari (`दुकान`), IAST-Umschrift (`dukān`), zwingende Geschlechtsauflösung (`f. (Femininum)`) und Referenzbedeutung.

---

## 8. Abfragereihenfolge: Zufällig (Standard) oder Alphabetisch

Alexis startet standardmässig im **Zufallsmodus (`Shuffle`)** und erlaubt jederzeit das Umschalten der Abfragereihenfolge:

1. **Zufall (Shuffle / Random, Standard)**:
   - Die ausgewählte Vokabelmenge wird nach dem Fisher-Yates-Algorithmus (im SQLite-Backend via `ORDER BY RANDOM()`) gemischt.
2. **Alphabetisch / Lehrbuch-Sequenz**:
   - Vokabeln werden in der didaktischen Reihenfolge der Lektion bzw. des Alphabets vorgelegt.
   - Umschaltbar über den Schalter **`🔀 Zufall`** / **`🔀 A–Z`** im Trainer-Header, die Checkbox in der Gliederungsauswahl oder mit der Taste **`s`** (Auswahl wird in `localStorage` gespeichert).

---

## 9. Struktur & Format importfähiger TSV-Dateien

Alexis akzeptiert tabulatorgetrennte Textdateien (`.tsv`, `.txt`, UTF-8). Die erste Zeile muss als Spaltenkopf formatiert sein. Folgende Spalten werden interpretiert:

| Spalte | Status | Standard / Typ | Bedeutung & Funktion |
| :--- | :--- | :--- | :--- |
| **`volume`** | Optional | `v1` (String) | Kennung des Bandes. Neue Bände (z.B. `v2`, `v3`) werden im UI automatisch registriert. |
| **`lesson`** | Optional | `1` (Integer) | Lektionsnummer (z.B. `1`, `2`, `14`). Erzeugt bei neuen Werten automatisch neue Lektionskarten. |
| **`native`** | **Pflicht** | Text (Devanāgarī) | Das Lemma in Originalschrift (`किताब`). Dient als Deduplizierungsschlüssel. |
| **`transliteration`** | Empfohlen | Text (IAST) | Wissenschaftliche Umschrift (`kitāb`). |
| **`pos`** | Empfohlen | Text | Wortart (`noun`, `subst`, `verb`, `adj`, `adv`, `prep`, `postp`, `pron`, `ptk`). |
| **`gender`** | **Pflicht bei Nomen** | `m` / `f` / `n` / `m/f` | Grammatisches Geschlecht des Lemmas (`m` = Maskulinum, `f` = Femininum, `-` = nicht zutreffend). |
| **`meaning_de`** | **Pflicht** (oder `meaning_en`) | Text | Deutsche Übersetzung. Spalten nach Muster `meaning_<lang>` (z. B. `meaning_de`, `meaning_en`) bewahren ihre Sprachkennung beim Import/Export; jede andere Spalte mit Teilstring `meaning` wird als `de` erkannt. |
| **`meaning_en`** | Optional | Text | Englische Übersetzung (wird beim Export getrennt ausgegeben, damit Fallback-Badges erhalten bleiben). |
| **`tags`** | Optional | Semikolon-Liste | Themen-Tags (`schule;gegenstaende;a1`) für gezielte Abfragen. |
| **`notes`** | Optional | Text | Einzeilige Hinweise / Lernnotizen. |

### Beispiel einer gültigen TSV-Datei (Tabstopps als `\t`):

```tsv
volume	lesson	native	transliteration	pos	gender	meaning_de	meaning_en	tags
v1	1	अच्छा	acchā	adj	-	1. gut; 2. aha!, ach so!; (nun) gut	good; fine, nice	adjektive;begruessung;a1
v1	1	अध्यापक	adhyāpak	noun	m	Lehrer	teacher	beruf;personen;a1
v1	1	अध्यापिका	adhyāpikā	noun	f	Lehrerin		beruf;personen;a1
v1	1	किताब	kitāb	noun	f	Buch	book	schule;gegenstaende;a1
```

---

## 10. Tastaturkürzel-Referenz

| Taste | Kontext | Aktion |
| :--- | :--- | :--- |
| **`Leertaste`** oder **`Enter`** | Vorderseite | Karte aufdecken |
| **`Leertaste`** | Rückseite (aufgedeckt) | Schnellbewertung: **3 (Gut)** |
| **`1`** | Rückseite (aufgedeckt) | Bewertung: **1 (Nochmal)** |
| **`2`** | Rückseite (aufgedeckt) | Bewertung: **2 (Schwer)** |
| **`3`** | Rückseite (aufgedeckt) | Bewertung: **3 (Gut)** |
| **`4`** | Rückseite (aufgedeckt) | Bewertung: **4 (Einfach)** |
| **`r`** | Immer | Lernrichtung umkehren (**Hindi ➔ DE** ⇄ **DE ➔ Hindi**) |
| **`s`** | Immer | Reihenfolge umschalten (**Alphabetisch** ⇄ **Zufall / Shuffle**) |
| **`u`** oder **`t`** | Immer | Umschrift (IAST / Transliteration) ein-/ausblenden |
