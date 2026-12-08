# DesignVault

DesignVault speichert Corporate-Design-Daten als vollständige, versionierte Snapshots. Das Backend ist ein WordPress-Plugin (PHP), der Webclient eine React-/TypeScript-Anwendung.

## Webclient

Nach dem Öffnen eines Repositorys steht **Import / Export** am Anfang der Sidebar.

- **JSON-Import:** DesignVault-Exportformat mit `formatVersion`, Repository-ID/Name/URL, tatsächlicher Snapshot-`version` und `system` mit `colors`, `fonts`, `paragraphStyles` und optional `resources`; alternativ ein Snapshot direkt.
- **CSS-Import:** Farbwerte aus CSS Custom Properties, z. B. `--brand-blue: #1450A0;` oder `rgb(...)`.
- **IDML-Import:** RGB- und CMYK-Farben aus IDML-Farbdefinitionen. Absatzformate und Assets werden derzeit nicht importiert.
- **Konflikte:** identische IDs und Daten werden übersprungen; abweichende Daten werden nur nach der Auswahl „Aktualisieren“ ersetzt. Neue Objekte sind vorausgewählt. Import benötigt ein READ-AND-WRITE-Token und speichert den gesamten Snapshot über die bestehende Versions-API als eine neue Version.
- **Export:** vollständiger JSON-Snapshot, CSS mit Farben, verlinkten Fonts und Absatzformat-Klassen sowie eine Google-Slides-kompatible `.pptx`-Palette.

CSS unterstützt HEX und `rgb()` Farben. JSON erhält IDs und alle unterstützten Systemfelder. Exportierte JSON-Dateien können wieder importiert werden. Der `.pptx`-Export enthält eine einzelne Folie mit ausschließlich dem Vault-Namen, dem kleinen Bearbeiten-Symbol, den Farbfeldern und der Trennlinie; Folieninhalt bleibt sonst leer.

## Plugins
Plugins sind kleine Skripte, die den Import von den Daten aus dem Vault erleichtern. Sie sind hier im Repo unter /plugins sortiert. Die Datei kann einfach heruntergeladen werden.

### InDesign
Ich empfehle, die InDesign-Datei in einen eigenen sonst leeren Ordner anzulegen.

1. Öffne das Skript-Fenster unter Fenster > Hilfsprogramme > Skripte.
2. Benutzer/User rechtsklicken und im Dateimanager öffnen.
3. Die runtergeladene .idjs in Script Panels kopieren.
4. Wenn es in der Liste im Skript Fenster erscheint: Doppelklicken, READ-Token eintragen und absaften.

## Berechtigungen

`READ` erlaubt Abruf und Export. `READ-AND-WRITE` erlaubt Änderungen, Import und neue Versionen. Das Backend prüft die Berechtigung bei jedem Schreibendpunkt. Der Webclient hält das aktuelle Token im Arbeitsspeicher; gespeicherte Schnellzugriffe im Browser werden nur auf ausdrückliche Nutzereingabe angelegt. Im WordPress-Admin kann ein verschlüsselt gespeichertes Token kopiert werden. Ältere Tokens, die vor dieser Funktion erzeugt wurden, sind nur als Hash vorhanden; **Replace and copy** widerruft so ein Token nach Bestätigung und erzeugt ein neues.

## Adobe-Skripte

InDesign und Illustrator verwenden jeweils eine einzelne Skriptdatei. Photoshop benötigt wegen der Netzwerkberechtigung ein UXP-Plugin-Paket:

- **InDesign:** [`plugins/InDesign/DesignVault.idjs`](plugins/InDesign/DesignVault.idjs). READ-Token eingeben; das Skript liest den Snapshot per HTTPS. InDesign: **Fenster → Hilfsprogramme → Skripte**, Skriptordner öffnen und Datei dort ablegen. Es übernimmt Farbfelder und Absatzformate; Fonts werden in den Dokumentordner kopiert, aber nicht in der laufenden Sitzung aktiviert. Siehe [Adobe UXP-Skripte für InDesign](https://developer.adobe.com/indesign/uxp/introduction/next-steps/script-and-plugin/).
- **Illustrator:** [`plugins/Illustrator/DesignVault.jsx`](plugins/Illustrator/DesignVault.jsx). Zuerst JSON im Webclient exportieren, dann in Illustrator **Datei → Skripten → Sonstige Skripten** wählen und die heruntergeladene Datei öffnen. RGB-Farben werden als Dokumentfarbfelder importiert; gleichnamige Farbfelder werden aktualisiert. Die Illustrator-ExtendScript-Sockets unterstützen kein TLS, daher fragt dieses Skript bewusst kein API-Token ab und verbindet sich nicht direkt mit dem Server. Siehe [Skripte in Illustrator ausführen](https://helpx.adobe.com/in/illustrator/desktop/automate-visualize-data/automate-actions/install-and-run-scripts.html).
- **Photoshop:** [`plugins/Photoshop/DesignVaultPlugin`](plugins/Photoshop/DesignVaultPlugin). Den Plugin-Ordner im UXP Developer Tool laden. Das Plugin fragt nach einem READ-Token, lädt die Vault-Farben über HTTPS und setzt die gewählte Farbe als Vordergrundfarbe. Das Dokument und seine Farbfelder werden nicht verändert. Das standalone `.psjs` kann keine Netzwerk-APIs verwenden; Photoshop erlaubt diese Berechtigung nur Plugins. Siehe [Photoshop UXP-Skripte](https://developer.adobe.com/photoshop/uxp/ps_reference/media/uxpscripting/) und [UXP-Netzwerkberechtigungen](https://developer.adobe.com/uxp/guides/how-to/recipes/network/).
- **Affinity 3:** [`plugins/Affinity/DesignVault.js`](plugins/Affinity/DesignVault.js). In **Settings > Scripting** Scripting aktivieren und **Access networks** erlauben. Das Skript fragt API-Adresse und READ-Token ab, löst den Vault über `/session` auf, zeigt eine Zusammenfassung und fügt nach Bestätigung HEX-/CMYK-Farben als bearbeitbare Vektorobjekte in einen eigenen Layer ein. Die Objekte werden am Dokumentursprung platziert. Das aktuelle SDK kann keine globalen Farbfelder oder wiederverwendbare Absatzstil-Presets anlegen; Fontdateien werden ohne Lizenznachweis nicht kopiert. Für detaillierte Grenzen und Herstelleranleitung siehe [docs/api.md](docs/api.md).


## Entwicklung und Qualität

```sh
cd web-client
npm install
npm run dev
npm run build
```

PHP-Tests im Backend:

```sh
cd server/php/wordpress-plugin
composer install
composer test
```

Die WordPress-REST-API und das Datenmodell sind in [docs/api.md](docs/api.md) dokumentiert.
