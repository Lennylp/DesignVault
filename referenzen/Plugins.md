# DesignVault – Plugin-Strategie und Integrationen

> Kontextdokument für die weitere Entwicklung von DesignVault.  
> Stand: November 2026  
> Zielgruppe: Codex, Entwickler und Projektmitwirkende

## 1. Ausgangslage und Produktziel

DesignVault ist eine zentrale Plattform zur Verwaltung und Versionierung von Designsystemen. Ein Repository enthält strukturierte Designobjekte wie:

- Farben und Farbpaletten
- Typografie und Textstile
- Abstände, Raster und Layoutdefinitionen
- Logos, Icons und weitere Assets
- Komponenten und wiederverwendbare Designvorgaben
- perspektivisch Vorlagen und programmspezifische Presets

DesignVault soll für die aktuelle Entwicklungsphase zunächst für kleine Uni-Projektgruppen funktionieren. Es wird bewusst kein kommerzielles Enterprise-System vorausgesetzt.

### Produktprinzipien

1. **Keine eigene Desktop-App.** Nutzer sollen keine zusätzliche DesignVault-Anwendung installieren müssen.
2. **Keine Hintergrunddienste als Voraussetzung.** Keine lokalen Daemons, Agenten oder dauerhaft laufenden Synchronisationsprozesse.
3. **Einfache Installation.** Integrationen sollen nach Möglichkeit über die offiziellen Plugin-/Add-on-Verfahren der jeweiligen Plattform installierbar sein.
4. **Eine zentrale Plattform.** Web-Client, API und Repositories sind die zentrale Quelle der Wahrheit.
5. **Einheitliches Nutzungserlebnis.** Die Integrationen sollen sich wie Teile eines Produkts anfühlen, auch wenn technisch mehrere Plugin-Pakete nötig sind.
6. **Serverunabhängigkeit.** Integrationen kommunizieren ausschließlich über die versionierte DesignVault-REST-API. Sie dürfen nicht von WordPress oder PHP abhängig sein.
7. **Schrittweise Entwicklung.** Zuerst die wichtigsten Design-Workflows zuverlässig umsetzen, danach weitere Programme ergänzen.

## 2. Was „ein Plugin“ bedeuten soll

Ein einzelnes Plugin-Paket, das unverändert in Photoshop, Illustrator, InDesign, Premiere Pro, Figma und Google Slides läuft, ist technisch nicht realistisch. Die Programme bieten unterschiedliche Erweiterungs- und Berechtigungsmodelle.

Das gewünschte Produktgefühl soll trotzdem einheitlich sein:

- ein Produktname: **DesignVault**
- ein gemeinsames UI-/UX-Konzept
- ein gemeinsames API- und Datenmodell
- ein gemeinsames Authentifizierungs- und Repository-Konzept
- möglichst viel gemeinsam genutzter TypeScript-Code
- kleine, plattformspezifische Adapter für die jeweilige Host-Anwendung
- getrennte, plattformgerechte Installationspakete, wo erforderlich

Die Plugin-Implementierungen sollen keine eigene Geschäftslogik für Repositories, Rechte oder Versionierung enthalten. Diese Logik gehört in den Server bzw. den gemeinsamen API-Vertrag.

### Empfohlene Architektur

```text
DesignVault/
├── plugins/
│   ├── core/                  # Gemeinsame Plugin-Logik und UI-Bausteine
│   ├── adobe/
│   │   ├── shared/            # Gemeinsame Adobe-Hilfsfunktionen
│   │   ├── indesign/          # InDesign-Adapter und Paket
│   │   ├── illustrator/       # Illustrator-Adapter und Paket
│   │   ├── photoshop/         # Photoshop-Adapter und Paket
│   │   └── premiere/         # Später
│   ├── figma/                 # Figma-spezifischer Adapter und Paket
│   └── google-slides/         # Google Slides Add-on
├── web-client/
├── server/
└── docs/
```

Die bestehende Projektstruktur darf angepasst werden, wenn dies für eine saubere Implementierung notwendig ist. Bestehende Ordner wie `plugins/adobe/illustrator`, `plugins/adobe/inDesign`, `plugins/adobe/photoshop` und `plugins/figma` sollen jedoch erhalten oder sinnvoll in die finale Struktur überführt werden.

**Wichtig:** Gemeinsamer Code bedeutet nicht, dass alle Plattformen dieselben APIs besitzen. Jeder Adapter muss die Fähigkeiten seiner Host-Anwendung korrekt abbilden und nicht unterstützte Funktionen klar kennzeichnen.

## 3. Gemeinsame Plugin-Funktionen

Alle Integrationen sollen, soweit die jeweilige Plattform es zulässt, folgende gemeinsame Grundfunktionen haben:

### 3.1 Repository verbinden

- Repository über einen Link oder eine Repository-ID identifizieren.
- Zugriff mit einem DesignVault-Token autorisieren.
- Token sicher speichern, soweit die jeweilige Plattform sichere Speicherung ermöglicht.
- Repository-Name und aktuellen Zugriff anzeigen.
- Read-only- und Read-write-Rechte berücksichtigen.
- Repository wechseln und Verbindung trennen können.
- Verständliche Fehlermeldungen bei ungültigem Link, Token oder fehlenden Berechtigungen anzeigen.

Der Repository-Link ist kein Geheimnis und gewährt allein keinen Zugriff. Die Berechtigung kommt ausschließlich durch ein gültiges Token.

Tokens dürfen niemals in URL-Parametern, Logs oder Fehlermeldungen erscheinen. Bevorzugt wird `Authorization: Bearer <token>`.

### 3.2 Synchronisation

- Designobjekte aus dem Repository abrufen.
- Änderungen nur nach expliziter Nutzeraktion anwenden, sofern die Host-Anwendung keine sichere Vorschau-/Bestätigungslogik unterstützt.
- Vor dem Überschreiben bestehender lokaler Definitionen eine nachvollziehbare Vorschau anzeigen, wo technisch möglich.
- Nicht unterstützte Eigenschaften überspringen und transparent melden.
- Keine stillen destruktiven Änderungen.
- Synchronisationsstatus und Zeitpunkt des letzten Abrufs anzeigen.

### 3.3 Gemeinsames Mapping

Das zentrale DesignVault-Datenmodell soll nicht die internen Datenstrukturen eines einzelnen Programms kopieren. Stattdessen werden neutrale Designobjekte definiert, die ein Host-Adapter in die jeweilige Anwendung übersetzt.

Beispiele:

- `color` → InDesign-Farbfeld, Illustrator-Farbfeld, Photoshop-Farbe, Figma Paint Style
- `typography` → InDesign-Absatz-/Zeichenformat, Illustrator-Textformat, Photoshop-Textformat, Figma Text Style
- `asset` → verknüpftes oder platziertes Asset, soweit unterstützt
- `component` → Host-spezifische Komponente oder Bibliotheksstruktur, soweit unterstützt

Jede Integration muss dokumentieren, welche Eigenschaften vollständig, teilweise oder gar nicht unterstützt werden.

## 4. Integrationen im Einzelnen

## 4.1 Adobe InDesign

**Priorität: Sehr hoch – bevorzugte erste Integration**

InDesign ist für den ersten echten Plugin-Prototyp besonders interessant, weil es umfangreiche Layout- und Typografie-Workflows bietet.

### Geplante Funktionen

- Repository verbinden und wechseln
- Farbfelder aus DesignVault abrufen und aktualisieren
- Absatzformate anlegen und aktualisieren
- Zeichenformate anlegen und aktualisieren
- Formatdefinitionen aus dem Repository mit dem Dokument vergleichen
- Fehlende Schriften erkennen und melden
- Dokumentbezogene Font-Bereitstellung vorbereiten bzw. unterstützen
- Synchronisationsvorschau und verständliche Statusmeldungen

### Absatz- und Zeichenformate

DesignVault soll semantische Formatdefinitionen speichern, zum Beispiel:

- `Heading / H1`
- `Heading / H2`
- `Body / Default`
- `Caption / Small`
- `Label / Emphasis`

Ein InDesign-Adapter übersetzt diese Definitionen in native Absatz- und Zeichenformate.

Beim Synchronisieren soll der Nutzer erkennen können:

- welches Format neu angelegt wird
- welches Format aktualisiert wird
- welche Eigenschaften geändert werden
- welche Eigenschaften im aktuellen Dokument nicht angewendet werden können

### Dokumentbezogene Fonts

**Bevorzugter Ansatz: InDesign `Document Fonts`-Ordner.**

Schriftdateien sollen nicht pauschal systemweit installiert werden. Wenn Lizenz und technische Rahmenbedingungen es erlauben, sollen benötigte Fontdateien in einem `Document Fonts`-Ordner neben dem InDesign-Dokument bereitgestellt werden.

InDesign kann Fonts aus einem `Document Fonts`-Ordner verwenden, der sich am Speicherort des Dokuments befindet. Diese Schriften sind dokumentbezogen und werden nicht als allgemeine Systemfonts für alle Programme bereitgestellt.

Wichtige Einschränkungen:

- Die Schriftdatei muss rechtmäßig für diese Nutzung und Weitergabe bereitgestellt werden dürfen.
- Adobe-Fonts und andere lizenzgebundene Schriften dürfen nicht einfach aus einem bestehenden Fontdienst kopiert werden.
- Das Plugin muss vor der Bereitstellung die Lizenz-/Nutzungsinformation anzeigen oder auf eine bestätigte Berechtigung verweisen.
- Die genaue technische Umsetzung muss mit der verfügbaren InDesign-UXP-/Dateisystem-API der unterstützten InDesign-Versionen geprüft werden.
- Es darf nicht versprochen werden, dass eine neu bereitgestellte Schrift in jedem laufenden Dokument sofort ohne erneutes Öffnen verfügbar wird.
- Wenn eine Schrift nicht rechtmäßig bereitgestellt werden kann, soll DesignVault nur den Status „nicht verfügbar“ melden und eine legale Bezugsquelle bzw. lokale Aktivierung voraussetzen.

Die Fontverwaltung ist zunächst ein optionaler Workflow. Sie darf keine Voraussetzung für das Öffnen eines Repositories sein.

## 4.2 Adobe Illustrator

**Priorität: Sehr hoch**

Illustrator ist für Corporate-Design-Systeme zentral.

### Geplante Funktionen

- Repository verbinden
- Farbfelder abrufen, anlegen und aktualisieren
- Globale Farben bzw. entsprechende native Farbdefinitionen berücksichtigen
- Text- und Zeichenformatierungen anwenden, soweit die Illustrator-API dies unterstützt
- Grafikstile perspektivisch synchronisieren
- Logos, Icons und andere Assets aus dem Repository platzieren oder herunterladen
- Fehlende Schriftfamilien und Schriftschnitte erkennen

### Einschränkungen

Illustrator besitzt nicht dasselbe Absatzformatmodell wie InDesign. Die Integration darf daher keine identische Absatzformatfunktion versprechen.

Schriften sollen nicht systemweit installiert werden. Die InDesign-`Document Fonts`-Funktion darf nicht als allgemeine Lösung für Illustrator dargestellt werden. Eine dokumentbezogene Fontlösung für Illustrator muss separat technisch geprüft werden. Bis dahin: Fontverfügbarkeit prüfen und fehlende Schriften anzeigen.

## 4.3 Adobe Photoshop

**Priorität: Hoch**

Photoshop soll DesignVault vor allem für Farben, Textgestaltung und wiederverwendbare Assets nutzen.

### Geplante Funktionen

- Repository verbinden
- Farben und Farbvorgaben abrufen
- Textformatdefinitionen als Orientierung bzw. auf unterstützte Textebenen anwenden
- Logos, Icons und Assets abrufen bzw. platzieren
- Fehlende Schriften erkennen
- Dokument- und Ebenenbezug berücksichtigen

### Einschränkungen

Photoshop besitzt kein direkt mit InDesign vergleichbares Absatzformat-System. Die Integration muss daher auf tatsächlich unterstützte Photoshop-Text- und Ebenenfunktionen zugeschnitten werden.

Keine systemweite Fontinstallation durch DesignVault. Eine dokumentbezogene Fontbereitstellung ist für Photoshop separat zu untersuchen; die InDesign-`Document Fonts`-Lösung gilt nicht automatisch für Photoshop.

## 4.4 Figma

**Priorität: Hoch**

Figma ist für kollaborative Uni-Projekte besonders relevant und soll möglichst früh nach den ersten Adobe-Integrationen berücksichtigt werden.

### Geplante Funktionen

- Repository verbinden
- Farben bzw. Paint Styles synchronisieren
- Text Styles synchronisieren
- Variablen bzw. Design Tokens perspektivisch synchronisieren
- Komponenten und Assets perspektivisch abrufen oder übertragen
- Vorhandene lokale Definitionen erkennen
- Konflikte und nicht unterstützte Eigenschaften anzeigen

### Font-Einschränkung

Die Figma Plugin API kann Fonts verwenden, die dem Figma-Editor bereits zur Verfügung stehen. `loadFontAsync()` lädt eine Schrift für die Bearbeitung im Plugin, lädt aber keine beliebige Fontdatei aus dem Internet.

Daher gilt:

- DesignVault darf nicht behaupten, beliebige Fontdateien direkt in Figma aktivieren zu können.
- Die benötigten Fonts müssen bereits in Figma verfügbar sein, beispielsweise als unterstützte Figma-Fonts, Organisationsfonts oder lokal verfügbare Fonts im jeweiligen Setup.
- Das Plugin kann fehlende Fonts erkennen und melden.
- Die Fontverfügbarkeit ist von der eigentlichen Synchronisation der Text Styles zu trennen.

## 4.5 Google Slides

**Priorität: Mittel**

Google Slides ist für Uni-Gruppenarbeiten nützlich, insbesondere für Präsentationen.

Die Integration sollte zunächst bewusst schlank bleiben.

### Geplante Funktionen

- DesignVault-Repository verbinden
- Farben aus DesignVault abrufen und auf ausgewählte Elemente anwenden
- Textformatierungen wie Schriftfamilie, Schriftgröße, Schriftschnitt und Farbe übertragen, soweit durch die Google Slides API unterstützt
- Präsentationsvorlagen bzw. Master-Layouts perspektivisch bereitstellen
- Einfache Designprüfung bzw. Hinweise auf Abweichungen

### Technische Umsetzung

Google Slides bietet Google Apps Script und die Google Slides API. Ein Google Slides Add-on kann Menüs, Dialoge und Sidebars bereitstellen und über Apps Script Slides-Inhalte bearbeiten.

Diese Integration ist technisch unabhängig von Adobe UXP und Figma. Sie soll aber denselben DesignVault-API-Vertrag und dieselbe Repository-Logik verwenden.

### Font-Einschränkung

Google Slides kann nur Schriften nutzen, die in der Google-Umgebung verfügbar sind. Das Add-on kann nicht einfach beliebige Fontdateien vom DesignVault-Server in Google Slides installieren.

Nicht verfügbare Fonts müssen angezeigt und durch verfügbare Alternativen ersetzt oder vom Nutzer bewusst behandelt werden.

## 4.6 Premiere Pro

**Priorität: Niedrig – später prüfen**

Premiere Pro ist für den ersten MVP nicht notwendig. Es macht Sinn, wenn DesignVault später auch Motion-Design- und Video-Corporate-Designs verwalten soll.

### Denkbare spätere Funktionen

- Markenfarben und Farbpaletten abrufen
- Titel- und Textgestaltungsvorgaben anzeigen
- Motion-Design-Vorgaben dokumentieren
- Logos und Grafiken bereitstellen
- Export- und Formatvorgaben dokumentieren
- Vorlagen und wiederverwendbare Assets verwalten, sofern die APIs dies erlauben

### Nicht Teil des ersten MVP

- Vollständige Verwaltung von Premiere-Sequenzen
- Automatische Erstellung komplexer Motion-Graphics
- Synchronisation beliebiger Premiere-Projekte
- Fontinstallation oder Aktivierung

Premiere Pro unterstützt UXP-Erweiterungen. Die tatsächlichen API-Möglichkeiten für die geplanten DesignVault-Funktionen müssen vor einer Implementierung geprüft werden.

## 4.7 PDF Export – DesignVault Design Specification

**Priorität: Hoch**

Der PDF-Export soll keine klassische Host-Anwendungs-Integration sein. Er soll eine zentrale Exportfunktion des Web-Clients bzw. Servers sein.

Ziel ist ein PDF, das sich ein wenig wie Markdown anfühlt: Eine strukturierte, gut lesbare und reproduzierbare Darstellung eines DesignVault-Repositories.

### Anwendungsfälle

- Designsystem-Dokumentation für Gruppenarbeiten
- Übergabe an Teammitglieder
- Übersicht über Farben und Typografie
- Dokumentation von Komponenten und Assets
- Versionsbezogene Dokumentation eines Designsystems
- Abgabe oder Präsentation eines Designsystems

### Mögliche Inhalte

1. Titelblatt mit Repository-Name und Beschreibung
2. Metadaten: Repository-ID, Version/Commit, Exportdatum
3. Inhaltsverzeichnis
4. Farbpalette mit Farbfeldern, Namen, HEX-, RGB- und ggf. CMYK-Werten
5. Typografie mit Schriftfamilie, Schriftschnitt, Größen und Beispieltexten
6. Abstände, Raster und Layout-Tokens
7. Logos, Icons und Assets mit Vorschau
8. Komponenten mit Beschreibung und Eigenschaften
9. Änderungsübersicht bzw. Versionsinformationen
10. Lizenz- und Fontverfügbarkeitshinweise, sofern gepflegt

### Technische Leitidee

DesignVault soll eine strukturierte, maschinenlesbare Designsystembeschreibung besitzen. Daraus können unterschiedliche Ausgabeformate erzeugt werden:

- PDF als gut gestaltete Dokumentation
- JSON als maschinenlesbarer Export
- perspektivisch Markdown als textbasierte Dokumentation

Der PDF-Export soll reproduzierbar sein: Derselbe Repository-Stand soll bei gleichem Exportlayout zu inhaltlich identischen Ergebnissen führen.

Der Export soll nicht voraussetzen, dass InDesign, Illustrator oder eine andere Adobe-Anwendung installiert ist.

## 5. Technische Plattformstrategie

### Adobe

Adobe bietet mit UXP eine gemeinsame moderne Erweiterungsplattform für mehrere Creative-Cloud-Anwendungen, darunter Photoshop, InDesign und Premiere Pro. Die Anwendungen haben dennoch jeweils eigene Host-APIs und Funktionsumfänge.

Empfehlung:

- Gemeinsame UI- und API-Client-Bibliotheken entwickeln.
- Pro Adobe-Anwendung einen eigenen Host-Adapter und ein passendes Plugin-Manifest bereitstellen.
- Illustrator-Unterstützung und die jeweils aktuelle UXP-/Scripting-Unterstützung vor der Implementierung konkret verifizieren.
- Keine Annahme treffen, dass ein für Photoshop gebautes UXP-Paket ohne Anpassung in InDesign oder Illustrator funktioniert.

### Figma

Figma benötigt eine eigene Plugin-Implementierung auf Basis der Figma Plugin API. Gemeinsame TypeScript-Module können wiederverwendet werden, die Host-Integration bleibt separat.

### Google Slides

Google Slides benötigt ein eigenes Google Apps Script Add-on. Die Integration ist ebenfalls separat, nutzt aber denselben API-Vertrag.

### Web-Client und PDF

Repository-Verwaltung und PDF-Export sollen zunächst im Web-Client stattfinden. Dadurch muss für den PDF-Export kein zusätzliches Plugin installiert werden.

## 6. Sicherheit und Rechte

Alle Integrationen müssen dieselben serverseitigen Regeln einhalten:

- Read-only-Tokens dürfen keine Änderungen durchführen.
- Read-write-Tokens dürfen nur im erlaubten Repository arbeiten.
- Tokens müssen widerrufbar sein.
- Tokens dürfen nicht im Klartext auf dem Server gespeichert werden.
- Tokens dürfen nicht in URLs, Logs oder Fehlermeldungen auftauchen.
- API-Anfragen müssen serverseitig authentifiziert und autorisiert werden.
- Ein Repository-Link allein ist keine Berechtigung.
- Plugin-Pakete dürfen keine Server-Secrets enthalten.
- Die Plugins dürfen keine Berechtigungsprüfungen nur im Client durchführen; der Server ist maßgeblich.

## 7. MVP-Roadmap

### Phase 1 – Grundlage

- Gemeinsamer API-Client und Authentifizierungsablauf
- Repository über Link und Token öffnen
- Read-only-/Read-write-Rechte anzeigen und respektieren
- Gemeinsames Datenmodell für Farben, Typografie und Assets
- Web-Client als zentrale Repository-Verwaltung
- PDF-Export einer Repository-Dokumentation

### Phase 2 – Erste Adobe-Integration

Mit InDesign starten:

- Repository verbinden
- Farbfelder synchronisieren
- Absatzformate synchronisieren
- Zeichenformate synchronisieren
- Fontverfügbarkeit prüfen
- Dokumentbezogene Fontbereitstellung als gesonderte, lizenzabhängige Funktion untersuchen

### Phase 3 – Weitere Designprogramme

- Illustrator: Farben und Assets
- Photoshop: Farben, Textvorgaben und Assets
- Figma: Farben, Text Styles und Variablen

Die Reihenfolge kann nach Aufwand und tatsächlichem Nutzen für die Projektgruppe angepasst werden.

### Phase 4 – Präsentation und Video

- Google Slides Add-on
- Premiere Pro Integration nur bei erkennbarem Bedarf

## 8. Installations- und UX-Anforderungen

Die Nutzer sind nicht zwingend technisch versiert. Installation und Verbindung müssen deshalb so einfach wie möglich sein.

Gewünschter Ablauf:

1. Nutzer installiert das passende DesignVault-Plugin über den offiziellen bzw. einfachsten unterstützten Installationsweg.
2. Nutzer öffnet das Plugin in seiner Anwendung.
3. Nutzer fügt Repository-Link und Token ein oder übernimmt diese aus dem Web-Client.
4. Plugin zeigt Repository-Name und Zugriffsrechte.
5. Nutzer kann synchronisieren.

Keine manuelle Konfiguration von API-URLs, Ports, lokalen Servern oder Hintergrundprozessen als normaler Installationsschritt.

Wenn eine Plattform eine kompliziertere Installation erzwingt, muss das in der Dokumentation klar benannt werden. Es darf keine „Ein-Klick-Installation“ versprochen werden, die die Plattform tatsächlich nicht unterstützt.

## 9. Arbeitsregeln für Codex

- Dieses Dokument ist eine Produkt- und Architekturvorgabe, keine Aufforderung, alle Integrationen sofort zu implementieren.
- Zuerst die bestehende Projektstruktur und den aktuellen Entwicklungsstand prüfen.
- Nicht alle Plugin-Ordner gleichzeitig mit Platzhaltercode füllen.
- Zunächst die gemeinsame API- und Plugin-Architektur festlegen.
- Den ersten funktionsfähigen Host-Adapter bewusst klein halten.
- Vor der Implementierung jeder Host-Integration die aktuellen offiziellen APIs und Mindestversionen prüfen.
- Keine Fähigkeiten einer Plattform erfinden oder von einer anderen Plattform übertragen.
- Nicht unterstützte Funktionen in einer Capability-Matrix dokumentieren.
- Keine Fontdateien ohne geklärte Lizenz-/Weitergaberechte herunterladen, kopieren oder verteilen.
- Keine systemweite Fontinstallation und keine eigene Desktop-App einführen.
- Keine automatische destruktive Synchronisation.
- API-Verträge und gemeinsame Datentypen zentral halten.
- Die Web-Client- und Plugin-Implementierungen dürfen nicht direkt von WordPress/PHP abhängen.

## 10. Capability-Matrix (vorläufig)

| Funktion | InDesign | Illustrator | Photoshop | Figma | Google Slides | Premiere |
|---|---|---|---|---|---|---|
| Repository verbinden | Ja | Ja | Ja | Ja | Ja | Später |
| Farben synchronisieren | Ziel | Ziel | Ziel | Ziel | Ziel | Später |
| Absatzformate | Ziel | Nicht gleichwertig | Nicht gleichwertig | Text Styles | Textformatierung | Später |
| Zeichen-/Textstile | Ziel | Teilweise | Teilweise | Text Styles | Textformatierung | Später |
| Variablen/Tokens | Host-Mapping prüfen | Host-Mapping prüfen | Host-Mapping prüfen | Ziel | Eingeschränkt | Später |
| Assets | Ziel | Ziel | Ziel | Ziel | Ziel | Später |
| Fontverfügbarkeit prüfen | Ziel | Ziel | Ziel | Teilweise | Eingeschränkt | Später |
| Dokumentbezogene Fonts | `Document Fonts` prüfen/nutzen | Separat prüfen | Separat prüfen | Nicht durch Plugin aus dem Web installierbar | Nicht durch Add-on installierbar | Separat prüfen |
| PDF-Dokumentation | Zentral im Web-Client | Zentral im Web-Client | Zentral im Web-Client | Zentral im Web-Client | Zentral im Web-Client | Zentral im Web-Client |

„Ziel“ bedeutet eine geplante Funktion, nicht die Zusicherung, dass alle technischen Details bereits verifiziert oder implementiert sind.

## 11. Offizielle technische Referenzen

Diese Quellen sollen vor konkreten Implementierungsentscheidungen erneut geprüft werden, da sich Plugin-APIs und unterstützte Versionen ändern können.

### Adobe UXP

- UXP Überblick: https://developer.adobe.com/uxp/
- UXP Guides: https://developer.adobe.com/uxp/guides/
- Photoshop UXP: https://developer.adobe.com/photoshop/uxp/
- Premiere Pro UXP: https://developer.adobe.com/premiere-pro/uxp/
- InDesign UXP: https://developer.adobe.com/indesign/uxp/
- Adobe Fontinstallation in InDesign: https://helpx.adobe.com/indesign/desktop/fonts/install-and-activate-fonts.html
- InDesign Dokumente verpacken: https://helpx.adobe.com/indesign/desktop/print/preflight/package-files-for-output.html

### Figma

- Plugin API: https://developers.figma.com/docs/plugins/
- `loadFontAsync`: https://developers.figma.com/docs/plugins/api/properties/figma-loadfontasync/

### Google Slides

- Google Slides mit Apps Script erweitern: https://developers.google.com/apps-script/guides/slides/
- Google Slides API: https://developers.google.com/workspace/slides/api

---

## Zusammenfassung

DesignVault soll **ein Produkt mit mehreren schlanken Integrationen** sein, nicht eine Sammlung unabhängiger Plugins.

Die zentrale API und das gemeinsame Datenmodell bilden das Fundament. Die Host-Adapter übersetzen diese Daten in die jeweiligen Anwendungen.

Für die erste Entwicklungsphase sind Web-Client, Repository-Verbindung, PDF-Dokumentation und eine fokussierte InDesign-Integration am wichtigsten. Illustrator, Photoshop und Figma folgen. Google Slides ist eine sinnvolle Ergänzung für Gruppenpräsentationen. Premiere Pro bleibt vorerst optional.

Eine eigene Desktop-App, lokale Hintergrunddienste und systemweite Fontinstallation sind ausdrücklich nicht Bestandteil des geplanten MVPs.
