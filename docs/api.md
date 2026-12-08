# REST API

Base path: `/wp-json/designvault/v1`. Requests mit Repository-Token senden `Authorization: Bearer <token>`. Erfolgsantworten enthalten `{ "data": ... }`, Fehler `{ "error": { "code", "message", "details" } }`.

## Tatsächlich registrierte Endpunkte

| Methode | Pfad | Zugriff | Zweck |
|---|---|---|---|
| GET | `/session` | gültiges Token | Repository und Tokenberechtigung auflösen |
| GET | `/repositories/{id}` | READ | Repository-Metadaten |
| GET | `/repositories/{id}/schema` | READ | gemeinsame JSON-Definition für Objekttypen, Kategorien, Pflichtfelder, Feldtypen und Standardwerte |
| GET | `/repositories/{id}/latest` | READ | aktuellen vollständigen Snapshot lesen |
| GET | `/repositories/{id}/versions` | READ | Versionsliste |
| GET | `/repositories/{id}/versions/{version}` | READ | Snapshot einer Version |
| GET | `/repositories/{id}/versions/compare?a={a}&b={b}` | READ | Unterschiede nach stabilen IDs |
| POST | `/repositories/{id}/versions` | READ-AND-WRITE | vollständigen Snapshot validieren und als neue Version speichern |
| POST | `/repositories/{id}/versions/{version}/restore` | READ-AND-WRITE | historischen Snapshot als neue Version wiederherstellen |
| POST | `/repositories/{id}/fonts` | READ-AND-WRITE | Fontdatei hochladen |
| GET | `/repositories/{id}/media?kind=font\|resource` | READ | Medien aus diesem Vault auflisten |
| POST | `/repositories/{id}/media` | READ-AND-WRITE | Bild- oder PDF-Ressource hochladen |
| POST | `/repositories` | WordPress-Admin | Repository erstellen |
| POST | `/repositories/{id}/tokens` | WordPress-Admin | Token ausstellen |
| DELETE | `/repositories/{id}/tokens/{token_id}` | WordPress-Admin | Token widerrufen |

Es gibt keine Branches. Das Modell speichert lineare, unveränderliche Versionen vollständiger Snapshots. Ein unveränderter Snapshot erzeugt keine neue Version.

## Snapshot

```json
{
  "system": {
    "colors": [{ "id": "color-brand", "type": "color", "properties": { "name": "Brand", "hex": "#1450A0" } }],
    "fonts": [],
    "paragraphStyles": [],
    "resources": []
  },
  "comment": "optional"
}
```

`config/object-schema.json` ist das Manifest: Es ordnet jeden Objekttyp genau einer Datei in `config/objects/` zu und listet die Dateien unter `config/lang/` für die Sprachtexte. Farben sind wie Fonts, Absatzformate und Ressourcen ein normaler Objekttyp. Die Objekttyp-Dateien enthalten sprachneutrale Kategorien, Pflichtfelder, Feldtypen und Standardwerte; Übersetzungen und Audit-Bezeichnungen stehen separat in den Sprachdateien. Ein neuer Typ wird in `object-schema.json` registriert und bekommt eine Datei in `objects/`; eine neue Sprache bekommt eine Datei in `lang/` und einen Manifest-Eintrag. Der authentifizierte Schema-Endpunkt liefert Definitionen und Sprachtexte gemeinsam aus. IDs sind die Identität der Objekte. Das Backend validiert gesetzte Referenzen und Zyklen.

Beim Speichern liefert das Backend `201` mit `status: saved`, `200` mit `status: unchanged` oder `422` mit `validation_error`. Schreibberechtigungen werden auf dem Server durch den Bearer-Token geprüft.

## Dateiaustausch und Adobe-Skripte

Der Webclient importiert DesignVault-JSON, CSS Custom Properties (HEX und `rgb()`) sowie IDML-RGB/CMYK-Farben. Importierte Objekte werden gegen den aktuell geladenen Snapshot nach ID verglichen. Identische Daten bleiben unverändert; abweichende IDs erfordern pro Konflikt eine explizite Auswahl zwischen Überspringen und Aktualisieren. Der bestätigte Snapshot wird mit einem einzigen POST gespeichert und erzeugt bei tatsächlicher Änderung eine Version.

JSON- und CSS-Exporte werden im Browser aus dem geladenen Snapshot erstellt; dafür existieren keine separaten Server-Endpunkte. CSS enthält Farbvariablen, `@font-face`-Regeln für verlinkte Fonts und Klassen mit den exportierten Absatzformat-Eigenschaften. Die IDML-Unterstützung importiert derzeit keine Schrift-, Absatzformat- oder Asset-Daten.

Das InDesign-UXP-Skript und das Photoshop-UXP-Plugin rufen `/session`, `/repositories/{id}/schema` und `/repositories/{id}/latest` mit einem READ-Bearer-Token auf. Die Clients lesen die Snapshot-Kategorien für Farben, Fonts und Absatzformate aus dem Serverschema. Durch DesignVault hochgeladene Medien werden mit `_designvault_repository_id` und Medientyp markiert und in der WordPress-Mediathek den Kategorien „DesignVault Fonts“ oder „DesignVault Assets“ zugeordnet. Die Font-Auswahl filtert vorhandene Mediathek-Dateien zusätzlich nach Font-MIME-Typ; Ressourcen-Auswahl zeigt nur Ressourcen des aktuellen Vaults. Beim endgültigen Löschen eines Vaults löscht das Plugin nur dessen eigene markierte Medien; allgemeine Mediathek-Dateien bleiben erhalten. Das Illustrator-ExtendScript importiert lokal ausgewählte JSON-Exporte und sendet keine API-Anfrage, weil seine native Socket-API keine TLS-Verbindung ermöglicht.

### Affinity und Google Slides

`plugins/Affinity/DesignVault.js` ist ein Skript für Affinity 3 (Scripting-SDK 3.3.x). Es liest ausschließlich `/session`, `/repositories/{id}/schema` und `/repositories/{id}/latest`; das READ-Token bleibt im Arbeitsspeicher. Bestätigte HEX- und CMYK-Farben werden als benannte, bearbeitbare Vektorobjekte in einem separaten Dokument-Layer erzeugt. Das SDK dokumentiert keinen Zugriff auf die globale Farbfelder-Palette und keine API zum Erstellen wiederverwendbarer Absatzstil-Presets. Absatzformate werden daher gezählt, aber nicht als importiert ausgegeben. Fontdateien werden nicht kopiert: das Vault-Schema enthält keinen Lizenz- oder Weitergabe-Nachweis. Pantone-/RAL-Namen bleiben an den Vektorobjekten erhalten, stellen aber keine geprüfte Farbumrechnung dar. Die Farbfelder werden am Dokumentursprung eingesetzt; vor dem Import sollte dort Platz sein. Prüfe den vorhandenen Layer vor einem erneuten Lauf, um Duplikate zu vermeiden.

Affinity 3 hat Scripting standardmäßig ausgeschaltet. Aktiviere es unter **Settings > Scripting**, erlaube **Access networks** und importiere `plugins/Affinity/DesignVault.js` in die Scripts Panel. Das Skript benötigt keine Dateisystemberechtigung. Affinity Scripting ist laut Hersteller noch Beta. Dokumentation: [Scripting](https://www.affinity.studio/help/scripting-in-affinity/), [Einstellungen](https://www.affinity.studio/help/desktop-settings-scripting/), [SDK 3.3.3](https://sdk.affinity.studio/33000/js/apis.html).

Der Button **Google Slides Palette (.pptx)** exportiert eine Folie aus dem aktuell geladenen Snapshot. Die einzelne Folie enthält nur den Vault-Namen, ein kleines Vektorbearbeiten-Symbol, geordnete Farbfelder mit Auswahlmarkierung und eine Linie auf weißem Grund. Bei großen Paletten werden die Kreise auf Folgezeilen umbrochen. Der Adapter `exportSlidesPalette` nimmt nur einen Vault-Namen und Snapshot entgegen und kann später hinter einem Google Slides API-Client wiederverwendet werden. Es werden keine Beispiel-Farben ergänzt; Farben ohne HEX oder CMYK führen zu einer verständlichen Fehlermeldung. In Google Slides lässt sich die Datei über **Datei > Folien importieren** einfügen.

Ein JSON-Dateiexport enthält `formatVersion: 1` als Schemaformatversion und `version` als tatsächliche Vault-Version. Die Metadaten enthalten Repository-ID, -Name und -URL, aber niemals ein Zugriffstoken.
