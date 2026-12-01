#target illustrator
/*
 * DesignVault.jsx — standalone Illustrator ExtendScript (Illustrator CC+).
 * Imports RGB colors from a DesignVault JSON export as document swatches.
 * Illustrator's ExtendScript Socket API is plain TCP without TLS, so this
 * script deliberately uses the downloaded JSON export instead of transmitting
 * a bearer token over an insecure connection.
 */
(function () {
  "use strict";
  function fail(message) { alert("DesignVault\n\n" + message); }
  function readSystem(file) {
    file.encoding = "UTF-8";
    if (!file.open("r")) throw new Error("Die JSON-Datei kann nicht geöffnet werden.");
    var text = file.read(); file.close();
    var parsed = JSON.parse(text);
    var system = parsed && (parsed.system || parsed.snapshot || parsed);
    if (!system || !system.colors || !(system.colors instanceof Array)) throw new Error("JSON enthält kein DesignVault-Farbfeld colors.");
    return system;
  }
  function rgbColor(hex) {
    var value = hex.replace(/^#/, "");
    if (!/^[0-9a-f]{6}$/i.test(value)) return null;
    var color = new RGBColor();
    color.red = parseInt(value.substring(0, 2), 16);
    color.green = parseInt(value.substring(2, 4), 16);
    color.blue = parseInt(value.substring(4, 6), 16);
    return color;
  }
  try {
    if (!app.documents.length) throw new Error("Bitte zuerst ein Illustrator-Dokument öffnen.");
    var file = File.openDialog("DesignVault-JSON-Export auswählen", "JSON:*.json");
    if (!file) return;
    var system = readSystem(file), valid = [], skipped = 0;
    for (var i = 0; i < system.colors.length; i++) {
      var source = system.colors[i];
      if (!source || source.type !== "color" || !source.properties || !source.properties.name) { skipped++; continue; }
      var flattened = { id: source.id };
      for (var key in source.properties) if (source.properties.hasOwnProperty(key)) flattened[key] = source.properties[key];
      source = flattened;
      if (!rgbColor(String(source.hex || "")) && !(source.cmyk instanceof Array && source.cmyk.length === 4)) { skipped++; continue; }
      valid.push(source);
    }
    if (!valid.length) throw new Error("Keine Farben mit gültigem HEX-Wert gefunden.");
    if (!confirm("" + valid.length + " RGB-Farbe(n) in das aktive Dokument importieren?\nVorhandene gleichnamige Farbfelder werden aktualisiert.")) return;
    var doc = app.activeDocument, imported = 0, errors = 0;
    for (var j = 0; j < valid.length; j++) {
      try {
        var sourceColor = valid[j], swatch, color = rgbColor(String(sourceColor.hex || ""));
        if (!color && sourceColor.cmyk instanceof Array && sourceColor.cmyk.length === 4) { color = new CMYKColor(); color.cyan=Number(sourceColor.cmyk[0]); color.magenta=Number(sourceColor.cmyk[1]); color.yellow=Number(sourceColor.cmyk[2]); color.black=Number(sourceColor.cmyk[3]); }
        try { swatch = doc.swatches.getByName(String(sourceColor.name)); }
        catch (_) { swatch = doc.swatches.add(); swatch.name = String(sourceColor.name); }
        swatch.color = color;
        imported++;
      } catch (_) { errors++; }
    }
    alert("DesignVault — Illustrator\n\nImportiert/aktualisiert: " + imported + "\nUngültig übersprungen: " + skipped + "\nFehler: " + errors);
  } catch (error) { fail(error && error.message ? error.message : "Import fehlgeschlagen."); }
}());
