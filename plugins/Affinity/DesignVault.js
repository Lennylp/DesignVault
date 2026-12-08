/*
 * DesignVault for Affinity 3 scripting (SDK 3.3.x)
 * Read-only REST client. Creates editable vector swatches in the active document.
 * No token is written to a file, log, document node, or metadata.
 */
'use strict';

const { HttpRequestApi, HttpResponseApi } = require('affinity:network');
const { ColourApi } = require('affinity:colours');
const { BlendMode } = require('affinity:common');
const { AddChildNodesCommandBuilder, CompoundCommandBuilder } = require('/commands.js');
const { Dialog, DialogResult } = require('/dialog.js');
const { Document } = require('/document.js');
const { FillDescriptor } = require('/fills.js');
const { Curve, PolyCurve, Rectangle } = require('/geometry.js');
const { LineStyleDescriptor } = require('/linestyle.js');
const { ContainerNodeDefinition, PolyCurveNodeDefinition } = require('/nodes.js');

const DEFAULT_API = 'https://priewe.info/wp-json/designvault/v1';
const MARKER = 'DesignVault palette — imported vector swatches';

function isOk(result) { return (result?.value ?? result) == DialogResult.Ok.value; }
function alert(message) { const dlg = Dialog.create('DesignVault'); const col = dlg.addColumn(); col.addStaticText(String(message)); dlg.runModal(); }
function inputDialog() {
  const dlg = Dialog.create('DesignVault — Read-only Verbindung');
  const col = dlg.addColumn(); const group = col.addGroup('Vault');
  dlg.apiField = group.addTextBox('API-Adresse', DEFAULT_API);
  dlg.tokenField = group.addTextBox('READ-Token', '');
  dlg.initialWidth = 480;
  if (!isOk(dlg.runModal())) return null;
  return { api: String(dlg.apiField.value || '').trim().replace(/\/$/, ''), token: String(dlg.tokenField.value || '').trim() };
}
function confirmDialog(title, lines) {
  const dlg = Dialog.create(title); const col = dlg.addColumn();
  for (const line of lines) col.addStaticText(String(line || ' '));
  return isOk(dlg.runModal());
}
function get(url, token) {
  const request = HttpRequestApi.create(url, 'GET');
  HttpRequestApi.setHeaderValue(request, 'Authorization', 'Bearer ' + token);
  HttpRequestApi.setHeaderValue(request, 'Accept', 'application/json');
  const result = HttpRequestApi.do(request);
  const response = result && result.response;
  if (!response) throw new Error('Die Affinity-Netzwerkanfrage lieferte keine Antwort.');
  const status = HttpResponseApi.getStatusCode(response);
  let body;
  try { body = JSON.parse(HttpResponseApi.getContent(response)); }
  catch (_) { throw new Error('DesignVault hat keine gültige JSON-Antwort zurückgegeben.'); }
  if (status === 401) throw new Error('READ-Token ungültig oder widerrufen.');
  if (status === 403) throw new Error('Das Token darf diesen Vault nicht lesen.');
  if (status < 200 || status >= 300) throw new Error('DesignVault-Anfrage fehlgeschlagen (HTTP ' + status + ').');
  if (!body || !body.data) throw new Error('Die API-Antwort enthält keine Daten.');
  return body.data;
}
function hexToColour(hex) {
  const match = String(hex || '').trim().match(/^#?([\da-f]{6})$/i);
  if (!match) return null;
  const value = match[1];
  return ColourApi.createRGBA8({ r: parseInt(value.slice(0,2),16), g: parseInt(value.slice(2,4),16), b: parseInt(value.slice(4,6),16), alpha: 255 });
}
function cmykHex(cmyk) {
  if (!Array.isArray(cmyk) || cmyk.length !== 4 || !cmyk.every(n => Number.isFinite(Number(n)) && n >= 0 && n <= 100)) return null;
  const [c,m,y,k] = cmyk.map(Number).map(n => n / 100);
  return '#' + [c,m,y].map(n => Math.round(255 * (1-n) * (1-k)).toString(16).padStart(2,'0')).join('').toUpperCase();
}
function colourFor(item) {
  return hexToColour(item.properties?.hex || cmykHex(item.properties?.cmyk));
}
function makeSwatch(item, index) {
  const d = 30, gap = 12, perRow = 12, x = 24 + (index % perRow) * (d + gap), y = 24 + Math.floor(index / perRow) * (d + gap);
  const curve = PolyCurve.create(); curve.addCurve(Curve.createEllipse(new Rectangle(x, y, d, d)));
  const color = colourFor(item);
  const fill = FillDescriptor.createSolid(color, BlendMode.Normal);
  const none = FillDescriptor.createNone();
  const node = PolyCurveNodeDefinition.create(curve, fill, none, LineStyleDescriptor.createDefault(1), none);
  node.userDescription = String(item.properties?.name || item.id) + (item.properties?.pantone ? ' · ' + item.properties.pantone : '') + (item.properties?.ral ? ' · RAL ' + item.properties.ral : '');
  return node;
}
function applySwatches(doc, repository, colors) {
  const layerBuilder = AddChildNodesCommandBuilder.create();
  const layer = ContainerNodeDefinition.create('DesignVault — ' + String(repository.name || repository.id) + ' — Farben');
  layer.userDescription = MARKER + ' — ' + String(repository.id);
  layerBuilder.addNode(layer);
  const childrenBuilder = AddChildNodesCommandBuilder.create();
  colors.forEach((item, index) => childrenBuilder.addNode(makeSwatch(item, index)));
  const command = CompoundCommandBuilder.create()
    .addCommand(layerBuilder.createCommand(true))
    .addCommand(childrenBuilder.createCommand(false))
    .createCommand();
  doc.executeCommand(command);
}

function main() {
  const doc = Document.current;
  if (!doc) { alert('Öffne zuerst ein Dokument in Affinity.'); return; }
  const credentials = inputDialog();
  if (!credentials) return;
  if (!credentials.api || !/^https?:\/\//i.test(credentials.api) || !credentials.token) {
    alert('Bitte eine gültige API-Adresse und ein READ-Token eingeben.'); return;
  }
  let repository, snapshot, schema;
  try {
    const session = get(credentials.api + '/session', credentials.token);
    repository = session.repository;
    if (!repository?.id) throw new Error('Das Token hat keinen Vault zurückgegeben.');
    schema = get(credentials.api + '/repositories/' + encodeURIComponent(repository.id) + '/schema', credentials.token).schema;
    const latest = get(credentials.api + '/repositories/' + encodeURIComponent(repository.id) + '/latest', credentials.token);
    snapshot = latest.version && latest.version.snapshot;
    if (!snapshot) throw new Error('Der neueste Vault-Stand enthält keinen Snapshot.');
  } catch (error) {
    // Error messages are constructed locally; never show request URLs or headers.
    alert(error && error.message ? error.message : 'DesignVault konnte nicht gelesen werden.'); return;
  }
  const colorDefinition = Object.values(schema.objectTypes || {}).find(def => def.category === 'colors');
  const colors = colorDefinition ? (snapshot.colors || []).filter(item => item && item.type === 'color') : [];
  const supported = colors.filter(item => colourFor(item));
  const unsupportedColors = colors.length - supported.length;
  const styleCount = (snapshot.paragraphStyles || []).length, fontCount = (snapshot.fonts || []).length;
  const lines = [
    'Vault: ' + String(repository.name || repository.id),
    'Farben: ' + colors.length + ' (' + supported.length + ' als bearbeitbare Dokumentobjekte)',
    'Absatzformate: ' + styleCount + ' erkannt; SDK bietet keine API für wiederverwendbare Absatzstil-Presets.',
    'Fonts: ' + fontCount + ' erkannt; Dateien werden nicht kopiert, da das Vault-Modell keine Weitergabelizenz ausweist.',
    unsupportedColors ? unsupportedColors + ' Farben ohne HEX/CMYK werden ausgelassen.' : '',
    '', 'Prüfe vor dem Import den Ebenenstapel auf einen früheren DesignVault-Layer.',
    'Nur die unterstützten Farben werden nach Bestätigung eingefügt. Fortfahren?'
  ].filter(Boolean);
  if (!confirmDialog('DesignVault — Import prüfen', lines)) return;
  if (!supported.length) { alert('Es gibt keine Farben mit einem unterstützten HEX- oder CMYK-Wert.'); return; }
  try {
    applySwatches(doc, repository, supported);
    const report = [
      supported.length + ' Farbfelder als bearbeitbare Vektorobjekte eingefügt; Position: Dokumentursprung.',
      unsupportedColors ? 'Ausgelassene Farben: ' + colors.filter(item => !colourFor(item)).map(item => String(item.properties?.name || item.id)).join(', ') : '',
      styleCount ? 'Absatzformate nicht als Presets importiert: ' + (snapshot.paragraphStyles || []).map(item => {
        const props = item.properties || {};
        return String(props.name || item.id) + ' [' + Object.keys(props).map(key => key + '=' + JSON.stringify(props[key])).join('; ') + ']';
      }).join(' | ') : 'Keine Absatzformate vorhanden.',
      fontCount ? 'Fonts nicht kopiert (keine Lizenzfreigabe im Schema): ' + (snapshot.fonts || []).map(item => String(item.properties?.family || item.id) + ' ' + String(item.properties?.style || '')).join(', ') : 'Keine Fonts vorhanden.',
      'Vor einem weiteren Lauf den Layer „DesignVault — ' + String(repository.name || repository.id) + ' — Farben“ manuell entfernen, falls er bereits existiert.'
    ].filter(Boolean);
    alert(report.join('\n'));
  } catch (_) {
    alert('Affinity konnte die Farbfelder nicht einfügen. Es wurden keine Dateien oder Vault-Daten geändert.');
  }
}

main();
