# Design Vault

Design Vault ist die affengeile Anwendung, welche den Discord-Gruppenchat etwas entschlanken wird.
Bitte Gatekeepen, damit es nur die Movers und Shakers nutzen.

Der Webclient lässt sich unter https://priewe.info/designVault/ erreichen.
Die Plugins für die Anwendungen lassen sich unter /plugins finden. Es werden mit der Zeit hoffentlich mehr :)

## Accounts oder so?
Es gibt keine Accounts. Alles, was in Vaults gemacht wird, ist anonym. Jedes Vault hat einen READ- und einen READ-AND-WRITE Token.
Mit diesen Tokens könnt ihr euch anmelden, dann werdet ihr direkt zu dem richtigen Vault verlinkt und könnt starten.
Die Vaults und die Tokens kann nur der Admin erstellen, löschen oder ansehen. Hier einfach "ihr wisst schon fragen".

### Tokens
Klingt cooler als es ist. Mit dem READ-AND-WRITE Token könnt ihr euch im Webclient anmelden. Da könnt ihr an Farben, Absatzformaten etc. rumschrauben. Die Fontdateien könnt ihr auch dort hochladen.

Mit dem READ-Token könnt ihr in die Plugins eingeben. Die Plugins lesen dann automatisch das Vault und tragen alle wichtigen Daten ein. Bereits bestehende Absatzformate oder Farbfelder werden evtl. überschrieben. Denkt daran, wenn ihr es bei bestehenden Projekten nutzt. Die Plugins können nur Lesen, weil John sonst mitbekommt, dass wir nicht die offizielle Bibliothek nutzen.

## Plugins
Plugins sind kleine Skripte, die den Import von den Daten aus dem Vault erleichtern. Sie sind hier im Repo unter /plugins sortiert. Die Datei kann einfach heruntergeladen werden.

### InDesign
Ich empfehle, die InDesign-Datei in einen eigenen sonst leeren Ordner anzulegen.

1. Öffne das Skript-Fenster unter Fenster > Hilfsprogramme > Skripte.
2. Benutzer/User rechtsklicken und im Dateimanager öffnen.
3. Die runtergeladene .idjs in Script Panels kopieren.
4. Wenn es in der Liste im Skript Fenster erscheint: Doppelklicken, READ-Token eintragen und absaften.
