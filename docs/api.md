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

`config/object-schema.json` ist das kleine Manifest des Schemas. Farbregeln stehen getrennt in `config/colors.json`; jeder weitere Objekttyp hat eine eigene Datei in `config/objects/`. Diese Dateien enthalten nur sprachunabhängige Kategorien, Pflichtfelder, Feldtypen und Standardwerte. Der Webclient hält die Übersetzungen in `web-client/src/i18n/messages.ts`; Sprache und Darstellung sind reine Client-Aufgaben. Ein neuer Typ wird mit einer JSON-Datei ergänzt und kann generisch bearbeitet und importiert werden. Für externe Programme stellt der authentifizierte Schema-Endpunkt die zusammengeführte, sprachneutrale Definition bereit. IDs sind die Identität der Objekte. Das Backend validiert gesetzte Referenzen und Zyklen.

Beim Speichern liefert das Backend `201` mit `status: saved`, `200` mit `status: unchanged` oder `422` mit `validation_error`. Schreibberechtigungen werden auf dem Server durch den Bearer-Token geprüft.

## Dateiaustausch und Adobe-Skripte

Der Webclient importiert DesignVault-JSON, CSS Custom Properties (HEX und `rgb()`) sowie IDML-RGB/CMYK-Farben. Importierte Objekte werden gegen den aktuell geladenen Snapshot nach ID verglichen. Identische Daten bleiben unverändert; abweichende IDs erfordern pro Konflikt eine explizite Auswahl zwischen Überspringen und Aktualisieren. Der bestätigte Snapshot wird mit einem einzigen POST gespeichert und erzeugt bei tatsächlicher Änderung eine Version.

JSON- und CSS-Exporte werden im Browser aus dem geladenen Snapshot erstellt; dafür existieren keine separaten Server-Endpunkte. CSS enthält die gültigen HEX-Farbwerte. Die IDML-Unterstützung importiert derzeit keine Schrift-, Absatzformat- oder Asset-Daten.

Das InDesign- und Photoshop-UXP-Skript ruft `/session`, `/repositories/{id}/schema` und `/repositories/{id}/latest` mit einem READ-Bearer-Token auf. Die Skripte lesen die Snapshot-Kategorien für Farben, Fonts und Absatzformate aus dem Serverschema. Durch DesignVault hochgeladene Medien werden mit `_designvault_repository_id` und Medientyp markiert und in der WordPress-Mediathek den Kategorien „DesignVault Fonts“ oder „DesignVault Assets“ zugeordnet. Die Font-Auswahl filtert vorhandene Mediathek-Dateien zusätzlich nach Font-MIME-Typ; Ressourcen-Auswahl zeigt nur Ressourcen des aktuellen Vaults. Beim endgültigen Löschen eines Vaults löscht das Plugin nur dessen eigene markierte Medien; allgemeine Mediathek-Dateien bleiben erhalten. Das Illustrator-ExtendScript importiert lokal ausgewählte JSON-Exporte und sendet keine API-Anfrage, weil seine native Socket-API keine TLS-Verbindung ermöglicht.

Ein JSON-Dateiexport enthält `formatVersion: 1` als Schemaformatversion und `version` als tatsächliche Vault-Version. Die Metadaten enthalten Repository-ID, -Name und -URL, aber niemals ein Zugriffstoken.
