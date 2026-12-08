import type { Language } from '../types'
export type { Language } from '../types'

const en = {
  accessToken: 'VAULT TOKEN', tokenPlaceholder: 'dv_…', tokenHint: 'Bearer token. Kept in memory unless saved for quick access in this browser.',
  heroLineOne: 'One system,', heroLineTwo: 'many applications.', lead: 'Enter a Vault token.', entryTagline: 'VAULT ACCESS',
  connecting: 'Connecting…', openRepository: 'Continue', invalidToken: 'Invalid or revoked token.', noPermission: 'Insufficient permissions.', openFailed: 'Could not open Vault.',
  workspace: 'Workspace', overview: 'Overview', colors: 'Colors', typography: 'Paragraph styles', fontAssets: 'Font assets', spacing: 'Spacing', layouts: 'Layouts', assets: 'Assets', components: 'Components',
  readWrite: 'Read / write', readOnly: 'Read-only',
  foundationDescription: 'Objects in this Vault.', allItems: 'All items', search: 'Filter objects…',
  addImport: 'Add / Import', createObject: 'Create object', importFile: 'Import data', export: 'Export', branch: 'Branch', version: 'Version', branchLabel: 'BRANCH',
  emptyTitle: 'No objects', emptyDescription: 'Create an object or import data.', noResults: 'No matches.',
  name: 'Name', value: 'Value', create: 'Create', cancel: 'Cancel', saving: 'Saving…', type: 'Type', invalidObject: 'Name and at least one value are required.',
  importTitle: 'Import data', importFormat: 'Format', css: 'CSS palette', markdown: 'Markdown palette', font: 'Font file', idml: 'IDML styles', chooseFile: 'Choose file', pasteText: 'Paste CSS or Markdown',
  importAction: 'Import', importSuccess: 'Imported {count} objects.', importError: 'Could not read the file.', importFailed: 'Import failed.', selectFile: 'Select a file first.', noColorsFound: 'No colors found.', fileTooLargeHint: 'Maximum file size is 15 MB.', markdownHint: 'Use “Name: #hex” or a Markdown table.',
  json: 'JSON', exportCss: 'CSS variables', exported: 'Exported {branch} at {version}.', saveError: 'Could not save.', loadError: 'Could not load objects.',
  branchName: 'Branch name', createBranch: 'Create branch', newBranch: 'New branch', createBranchFrom: 'From {branch}', branchCreated: 'Created branch {branch}.', branchError: 'Could not create branch.', exportError: 'Export failed.',
  addObject: 'Add {type}', count: '{count} items', searchLabel: 'Search',
  language: 'Language', switchLight: 'Switch to light theme', switchDark: 'Switch to dark theme', close: 'Close',
  apiNotConfigured: 'API address is not configured.', networkError: 'Server is unreachable.', requestFailed: 'Request failed.', repositoryNotFound: 'Vault not found.', repositoryArchived: 'This Vault is archived and cannot be opened.',
  objectCreated: 'Created {type}.', objectUpdated: 'Updated {type}.', editObject: 'Edit', saveChanges: 'Save changes', hexRgb: 'HEX / RGB', colorReferences: 'Color values', cmyk: 'CMYK', ral: 'RAL', pantone: 'Pantone', openFile: 'Open file', fontFamily: 'Family: {family}', fontWeight: 'Weight: {weight}',
  colorValueHint: 'Example: #a85f7d or rgb(168 95 125)',
  sectionsColors: 'Colors', sectionsFonts: 'Fonts', sectionsParagraphStyles: 'Paragraph styles', sectionsHistory: 'Version history',
  versionCurrent: 'Current version', versionLabel: 'Version {version}', saveComment: 'Comment (optional)', save: 'Save changes', unsaved: 'Unsaved changes',
  unchanged: 'No changes — nothing was saved.', saved: 'Version {version} saved.', restored: 'Version {version} restored from version {source}.',
  invalidDesign: 'The design system is invalid and was not saved.', colorsCount: '{count} color(s)', colorsDescription: 'Color values are maintained manually (no conversion).',
  addColor: 'Add color', colorName: 'Name', delete: 'Delete', notes: 'Notes', notesPlaceholder: 'Add a note…', previewText: 'Font preview text', previewTextPlaceholder: 'Type preview text…', noColors: 'No colors', addFirstColor: 'Add the first color.',
  fontsCount: '{count} font face(s)', family: 'Family', style: 'Style', postscriptName: 'PostScript name', used: 'Used', unused: 'Not used',
  usedByStyle: 'Used by a paragraph style', noFonts: 'No fonts', uploadFontsHint: 'Upload font faces (OTF, TTF, WOFF, WOFF2).', upload: 'Upload font', uploading: 'Uploading…', uploadFailed: 'Font upload failed.',
  paragraphCount: '{count} paragraph style(s)', sizePt: 'Size (pt)', leading: 'Leading', color: 'Color', choose: '— choose —', basedOn: 'Based on', nextStyle: 'Next style', none: '— none —',
  noParagraphStyles: 'No paragraph styles', addFirstParagraphStyle: 'Add the first paragraph style.', addParagraphStyle: 'Add paragraph style',
  compare: 'Compare:', versionA: 'Version A', versionB: 'Version B', compareAction: 'Compare', view: 'View', restore: 'Restore', noVersions: 'No versions yet',
  colorsLabel: 'Colors', paragraphStylesLabel: 'Paragraph styles', comparison: 'Comparison',
  commentSaved: 'Comment (optional)',
  hexLabel: 'RGB', hexToCmyk: 'RGB → CMYK', cmykToHex: 'CMYK → RGB', colorConversionNote: 'Standard conversion without ICC profiles; CMYK results can vary by print profile.', invalidHex: 'Enter a valid 3- or 6-digit RGB value first.', invalidCmyk: 'Enter four CMYK values between 0 and 100 first.',
  fontDownload: 'Download cut', fontFamilyCut: 'Font family and cut',
  sectionsResources: 'Resources', resourcesDescription: 'Links and image URLs saved with this Vault.', resourceName: 'Resource name', resourceType: 'Type', resourceLink: 'Link', resourceImage: 'Image URL', resourceUrl: 'URL', resourceDescription: 'Description', resourceOpen: 'Open resource', resourcesEmpty: 'No resources yet', resourcesEmptyDescription: 'Add a link to a shared folder, image, or other design resource.', resourceAdd: 'Add resource',
  quickTitle: 'Saved Vaults', quickDescription: 'Open a Vault directly from this browser.', quickEmpty: 'Save a token for quick access on this device.', quickName: 'Display name', quickNamePlaceholder: 'For example: Brand system', quickTokenRequired: 'Enter a Vault token first.', quickStorageError: 'Browser storage is unavailable. The Vault could not be saved.', saveRepository: 'Save for later', quickSaved: 'Saved “{name}” for quick access.', quickRename: 'Rename',
} as const

export type MessageKey = keyof typeof en
const de: Record<MessageKey, string> = {
  accessToken: 'VAULT-TOKEN', tokenPlaceholder: 'dv_…', tokenHint: 'Bearer-Token. Bleibt im Arbeitsspeicher, bis es für den Schnellzugriff in diesem Browser gespeichert wird.',
  heroLineOne: 'Ein System,', heroLineTwo: 'viele Anwendungen.', lead: 'Vault-Token eingeben.', entryTagline: 'VAULT-ZUGRIFF',
  connecting: 'Verbindung wird hergestellt…', openRepository: 'Öffnen', invalidToken: 'Token ungültig oder widerrufen.', noPermission: 'Unzureichende Berechtigung.', openFailed: 'Vault konnte nicht geöffnet werden.',
  workspace: 'Arbeitsbereich', overview: 'Übersicht', colors: 'Farben', typography: 'Absatzformate', fontAssets: 'Schriftdateien', spacing: 'Abstände', layouts: 'Layouts', assets: 'Assets', components: 'Komponenten',
  readWrite: 'Lesen / Schreiben', readOnly: 'Nur Lesen',
  foundationDescription: 'Objekte in diesem Vault.', allItems: 'Alle Einträge', search: 'Objekte filtern…',
  addImport: 'Hinzufügen / Importieren', createObject: 'Objekt erstellen', importFile: 'Daten importieren', export: 'Export', branch: 'Branch', version: 'Version', branchLabel: 'BRANCH',
  emptyTitle: 'Keine Objekte', emptyDescription: 'Objekt erstellen oder Daten importieren.', noResults: 'Keine Treffer.',
  name: 'Name', value: 'Wert', create: 'Erstellen', cancel: 'Abbrechen', saving: 'Wird gespeichert…', type: 'Typ', invalidObject: 'Name und mindestens ein Wert sind erforderlich.',
  importTitle: 'Daten importieren', importFormat: 'Format', css: 'CSS-Palette', markdown: 'Markdown-Palette', font: 'Schriftdatei', idml: 'IDML-Stile', chooseFile: 'Datei auswählen', pasteText: 'CSS oder Markdown einfügen',
  importAction: 'Importieren', importSuccess: '{count} Objekte importiert.', importError: 'Datei konnte nicht gelesen werden.', importFailed: 'Import fehlgeschlagen.', selectFile: 'Zuerst eine Datei auswählen.', noColorsFound: 'Keine Farben gefunden.', fileTooLargeHint: 'Maximale Dateigröße: 15 MB.', markdownHint: '„Name: #hex“ oder eine Markdown-Tabelle verwenden.',
  json: 'JSON', exportCss: 'CSS-Variablen', exported: '{branch} in Version {version} exportiert.', saveError: 'Speichern fehlgeschlagen.', loadError: 'Objekte konnten nicht geladen werden.',
  branchName: 'Branch-Name', createBranch: 'Branch erstellen', newBranch: 'Neuer Branch', createBranchFrom: 'Ausgehend von {branch}', branchCreated: 'Branch {branch} erstellt.', branchError: 'Branch konnte nicht erstellt werden.', exportError: 'Export fehlgeschlagen.',
  addObject: '{type} hinzufügen', count: '{count} Einträge', searchLabel: 'Suche',
  language: 'Sprache', switchLight: 'Hellmodus aktivieren', switchDark: 'Dunkelmodus aktivieren', close: 'Schließen',
  apiNotConfigured: 'API-Adresse ist nicht konfiguriert.', networkError: 'Server ist nicht erreichbar.', requestFailed: 'Anfrage fehlgeschlagen.', repositoryNotFound: 'Vault nicht gefunden.', repositoryArchived: 'Dieser Vault ist archiviert und kann nicht geöffnet werden.',
  objectCreated: '{type} erstellt.', objectUpdated: '{type} aktualisiert.', editObject: 'Bearbeiten', saveChanges: 'Änderungen speichern', hexRgb: 'HEX / RGB', colorReferences: 'Farbwerte', cmyk: 'CMYK', ral: 'RAL', pantone: 'Pantone', openFile: 'Datei öffnen', fontFamily: 'Familie: {family}', fontWeight: 'Schnitt: {weight}',
  colorValueHint: 'Beispiel: #a85f7d oder rgb(168 95 125)',
  sectionsColors: 'Farben', sectionsFonts: 'Fonts', sectionsParagraphStyles: 'Absatzformate', sectionsHistory: 'Versionshistorie',
  versionCurrent: 'Aktueller Stand', versionLabel: 'Stand {version}', saveComment: 'Kommentar (optional)', save: 'Änderung speichern', unsaved: 'Ungespeicherte Änderungen',
  unchanged: 'Keine Änderungen – es wurde nichts gespeichert.', saved: 'Stand {version} gespeichert.', restored: 'Stand {version} aus Stand {source} wiederhergestellt.',
  invalidDesign: 'Das Designsystem ist ungültig und wurde nicht gespeichert.', colorsCount: '{count} Farbe(n)', colorsDescription: 'Farbwerte werden manuell gepflegt (keine Umrechnung).',
  addColor: 'Neue Farbe', colorName: 'Name', delete: 'Löschen', notes: 'Notizen', notesPlaceholder: 'Notiz hinzufügen …', previewText: 'Font-Vorschautext', previewTextPlaceholder: 'Vorschautext eingeben …', noColors: 'Keine Farben', addFirstColor: 'Lege die erste Farbe an.',
  fontsCount: '{count} Schriftschnitt(e)', family: 'Familie', style: 'Schnitt', postscriptName: 'PostScript-Name', used: 'Verwendet', unused: 'Nicht verwendet',
  usedByStyle: 'Wird von einem Absatzformat verwendet', noFonts: 'Keine Fonts', uploadFontsHint: 'Lade Schriftschnitte hoch (OTF, TTF, WOFF, WOFF2).', upload: 'Font hochladen', uploading: 'Lädt hoch…', uploadFailed: 'Font-Upload fehlgeschlagen.',
  paragraphCount: '{count} Absatzformat(e)', sizePt: 'Größe (pt)', leading: 'Zeilenabstand', color: 'Farbe', choose: '— wählen —', basedOn: 'Basiert auf', nextStyle: 'Nächstes Format', none: '— keins —',
  noParagraphStyles: 'Keine Absatzformate', addFirstParagraphStyle: 'Lege das erste Absatzformat an.', addParagraphStyle: 'Neues Absatzformat',
  compare: 'Vergleichen:', versionA: 'Stand A', versionB: 'Stand B', compareAction: 'Vergleichen', view: 'Ansehen', restore: 'Wiederherstellen', noVersions: 'Noch keine Stände',
  colorsLabel: 'Farben', paragraphStylesLabel: 'Absatzformate', comparison: 'Vergleich',
  commentSaved: 'Kommentar (optional)',
  hexLabel: 'RGB', hexToCmyk: 'RGB → CMYK', cmykToHex: 'CMYK → RGB', colorConversionNote: 'Standardumrechnung ohne ICC-Profil; CMYK-Ergebnisse können je nach Druckprofil abweichen.', invalidHex: 'Bitte zuerst einen gültigen RGB-Wert im HEX-Format mit 3 oder 6 Stellen eingeben.', invalidCmyk: 'Bitte vier CMYK-Werte zwischen 0 und 100 eingeben.',
  fontDownload: 'Schriftschnitt herunterladen', fontFamilyCut: 'Schriftfamilie und Schriftschnitt',
  sectionsResources: 'Ressourcen', resourcesDescription: 'Links und Bild-URLs, die mit diesem Vault gespeichert werden.', resourceName: 'Ressourcenname', resourceType: 'Typ', resourceLink: 'Link', resourceImage: 'Bild-URL', resourceUrl: 'URL', resourceDescription: 'Beschreibung', resourceOpen: 'Ressource öffnen', resourcesEmpty: 'Noch keine Ressourcen', resourcesEmptyDescription: 'Füge einen Link zu einem freigegebenen Ordner, Bild oder einer anderen Designressource hinzu.', resourceAdd: 'Ressource hinzufügen',
  quickTitle: 'Gespeicherte Vaults', quickDescription: 'Öffne einen Vault direkt in diesem Browser.', quickEmpty: 'Speichere ein Token für den Schnellzugriff auf diesem Gerät.', quickName: 'Anzeigename', quickNamePlaceholder: 'Zum Beispiel: Brand-System', quickTokenRequired: 'Gib zuerst ein Vault-Token ein.', quickStorageError: 'Der Browserspeicher ist nicht verfügbar. Der Vault konnte nicht gespeichert werden.', saveRepository: 'Für später speichern', quickSaved: '„{name}” wurde für den Schnellzugriff gespeichert.', quickRename: 'Umbenennen',
}

const deOst: Record<MessageKey, string> = {
  accessToken: 'Vault-Schlüssel', tokenPlaceholder: 'dv_…', tokenHint: 'Dein Schlüssel bleibt im Arbeitsspeicher, bis de ihn für den Schnellzugriff in diesem Browser speicherst.',
  heroLineOne: 'Een System,', heroLineTwo: 'allerhand Anwendungen.', lead: 'Na, denn gib ma den Vault-Schlüssel ein.', entryTagline: 'REIN IN DEN VAULT',
  connecting: 'Nu wird erscht ma verbunden…', openRepository: 'Na, uffmachen!', invalidToken: 'Der Schlüssel is falsch oder wurde zurückjebommert.', noPermission: 'Dafür haste keene Berechtigung, Genosse.', openFailed: 'Vault ließ sich nich uffmachen.',
  workspace: 'Arbeitsstube', overview: 'Überblick', colors: 'Farben', typography: 'Absatzformate', fontAssets: 'Schriftdateien', spacing: 'Abstände', layouts: 'Layouts', assets: 'Zeugs', components: 'Bausteine',
  readWrite: 'Lesen / Schreiben', readOnly: 'Nur kieken', foundationDescription: 'Die ganzen Objekte hier im Vault.', allItems: 'Alles, was da is', search: 'Objekte durchforsten…',
  addImport: 'Dazutun / Reinladen', createObject: 'Objekt basteln', importFile: 'Daten reinholen', export: 'Raus damit', branch: 'Branch', version: 'Stand', branchLabel: 'ARBEITSZWEIG',
  emptyTitle: 'Hier is ja nüscht!', emptyDescription: 'Mach ma een Objekt oder lad Daten rein.', noResults: 'Nüscht jefunden. Nu such ma richtich.',
  name: 'Name', value: 'Wert', create: 'Nu erstellen', cancel: 'Ach, lass ma', saving: 'Wird weggespeichert…', type: 'Sorte', invalidObject: 'Name und wenigstens een Wert müssen schon sein.',
  importTitle: 'Daten rinholen', importFormat: 'Format', css: 'CSS-Farbpalette', markdown: 'Markdown-Farbpalette', font: 'Schriftdatei', idml: 'IDML-Formate', chooseFile: 'Datei aussuchen', pasteText: 'CSS oder Markdown hier rinpasten',
  importAction: 'Nu importieren', importSuccess: '{count} Objekte sind rinjekommen. Läuft!', importError: 'Datei ließ sich nich lesen.', importFailed: 'Mit dem Import is wohl wat schiefjejangen.', selectFile: 'Erst ma ne Datei aussuchen, wa.', noColorsFound: 'Keine Farben jefunden.', fileTooLargeHint: 'Mehr als 15 MB? Nu übertreib ma nich.', markdownHint: '„Name: #hex“ oder ne Markdown-Tabelle nehmen.',
  json: 'JSON', exportCss: 'CSS-Variablen', exported: '{branch} wurde in Stand {version} rausjeschrieben.', saveError: 'Speichern hat nich jeklappt.', loadError: 'Die Objekte ließen sich nich laden.',
  branchName: 'Name vom Branch', createBranch: 'Branch anlegen', newBranch: 'Neuer Branch', createBranchFrom: 'Ausgehend von {branch}', branchCreated: 'Branch {branch} is fertsch.', branchError: 'Branch ließ sich nich anlegen.', exportError: 'Export hat nich jeklappt.',
  addObject: '{type} dazutun', count: '{count} Einträge', searchLabel: 'Such ma',
  language: 'Sprache', switchLight: 'Licht anmachen', switchDark: 'Licht ausmachen', close: 'Zumachen',
  apiNotConfigured: 'API-Adresse is noch nich eingestellt.', networkError: 'Server is nich zu erreichen. Vielleicht macht der grad Mittag.', requestFailed: 'Anfrage is schiefjejangen.', repositoryNotFound: 'Vault is nich uffzutreiben.', repositoryArchived: 'Der Vault liegt schon im Archiv und bleibt zu.',
  objectCreated: '{type} is erstellt. Nu is es da.', objectUpdated: '{type} wurde auf Vordermann jebracht.', editObject: 'Bearbeiten', saveChanges: 'Änderungen festhalten', hexRgb: 'HEX / RGB', colorReferences: 'Farbwerte', cmyk: 'CMYK', ral: 'RAL', pantone: 'Pantone', openFile: 'Datei uffmachen', fontFamily: 'Familie: {family}', fontWeight: 'Schnitt: {weight}',
  colorValueHint: 'Zum Beispiel: #a85f7d oder rgb(168 95 125)',
  sectionsColors: 'Farben', sectionsFonts: 'Schriftkram', sectionsParagraphStyles: 'Absatzformate', sectionsHistory: 'Was bisher geschah',
  versionCurrent: 'So isses jetzt', versionLabel: 'Stand {version}', saveComment: 'Kommentar (wenn de willst)', save: 'Änderung festhalten', unsaved: 'Änderungen noch nich gespeichert',
  unchanged: 'Is alles beim Alten. Nüscht wurde gespeichert.', saved: 'Stand {version} is gespeichert. Fein!', restored: 'Stand {version} aus Stand {source} wiederhergestellt.',
  invalidDesign: 'Das Designsystem hat een Problem und wurde lieber nich gespeichert.', colorsCount: '{count} Farben', colorsDescription: 'Farbwerte werden von Hand gepflegt. Da wird nüscht umgerechnet.',
  addColor: 'Neue Farbe dazutun', colorName: 'Wie soll se heißen?', delete: 'Weg damit', notes: 'Notizen', notesPlaceholder: 'Notiz dazuschreiben …', previewText: 'Font-Vorschautext', previewTextPlaceholder: 'Vorschautext eingeben …', noColors: 'Keine Farben da.', addFirstColor: 'Na los, leg ma die erste Farbe an.',
  fontsCount: '{count} Schriftschnitte', family: 'Familie', style: 'Schnitt', postscriptName: 'PostScript-Name', used: 'Im Einsatz', unused: 'Liegt nur rum', usedByStyle: 'Wird von eenem Absatzformat benutzt', noFonts: 'Keine Schriftarten da.', uploadFontsHint: 'Lad deine Schriften hoch (OTF, TTF, WOFF, WOFF2).', upload: 'Schrift hochladen', uploading: 'Wird hochgeladen…', uploadFailed: 'Der Font-Upload is schiefjejangen.',
  paragraphCount: '{count} Absatzformate', sizePt: 'Größe (pt)', leading: 'Zeilenabstand', color: 'Farbe', choose: '— such dir wat aus —', basedOn: 'Basiert uff', nextStyle: 'Nächstes Format', none: '— keens —',
  noParagraphStyles: 'Keine Absatzformate da.', addFirstParagraphStyle: 'Leg ma das erste Absatzformat an.', addParagraphStyle: 'Neues Absatzformat',
  compare: 'Vergleichen:', versionA: 'Stand A', versionB: 'Stand B', compareAction: 'Nu vergleichen', view: 'Ankieken', restore: 'Wieder hinbiegen', noVersions: 'Noch keene Stände vorhanden.',
  colorsLabel: 'Farben', paragraphStylesLabel: 'Absatzformate', comparison: 'Der Vergleich', commentSaved: 'Kommentar (wenn de willst)',
  hexLabel: 'RGB', hexToCmyk: 'RGB → CMYK', cmykToHex: 'CMYK → RGB', colorConversionNote: 'Standardumrechnung ohne ICC-Profil; CMYK kann je nach Druckprofil anders ausfallen.', invalidHex: 'Gib erst ma een gültigen RGB-Wert im HEX-Format mit 3 oder 6 Stellen ein.', invalidCmyk: 'Gib vier CMYK-Werte zwischen 0 und 100 ein.',
  fontDownload: 'Schriftschnitt runterladen', fontFamilyCut: 'Schriftfamilie und Schriftschnitt',
  sectionsResources: 'Ressourcen', resourcesDescription: 'Links und Bildadressen, die mit dem Vault gespeichert werden.', resourceName: 'Name der Ressource', resourceType: 'Sorte', resourceLink: 'Link', resourceImage: 'Bildadresse', resourceUrl: 'URL', resourceDescription: 'Beschreibung', resourceOpen: 'Ressource uffmachen', resourcesEmpty: 'Noch keene Ressourcen', resourcesEmptyDescription: 'Füg eenen Link zu eenem freigegebenen Ordner, Bild oder sonstiger Designressource hinzu.', resourceAdd: 'Ressource dazutun',
  quickTitle: 'Gespeicherte Vaults', quickDescription: 'Mach eenen Vault direkt in diesem Browser uff.', quickEmpty: 'Speicher een Token für den Schnellzugriff auf diesem Gerät.', quickName: 'Anzeigename', quickNamePlaceholder: 'Zum Beispiel: Brand-System', quickTokenRequired: 'Gib erst ma een Vault-Token ein.', quickStorageError: 'Der Browserspeicher is nich verfügbar. Der Vault konnte nich gespeichert werden.', saveRepository: 'Für später speichern', quickSaved: '„{name}“ is für den Schnellzugriff gespeichert.', quickRename: 'Umbenennen',
}

let currentLanguage: Language = 'en'
export function setLocale(language: Language) { currentLanguage = language }
export function getLocale(): Language { return currentLanguage }

let schemaLabels: Partial<Record<Language, Record<string, unknown>>> = {}
export function setSchemaTranslations(translations: Partial<Record<Language, Record<string, unknown>>>) { schemaLabels = translations }
export function schemaLabel(key: string): string {
  const selected = schemaLabels[currentLanguage]?.[key]
  const fallback = schemaLabels.de?.[key]
  return typeof selected === 'string' ? selected : typeof fallback === 'string' ? fallback : key
}

export function t(key: MessageKey, values: Record<string, string | number> = {}): string {
  const template = (currentLanguage === 'de-ost' ? deOst : currentLanguage === 'de' ? de : en)[key]
  return template.replace(/\{(\w+)\}/g, (_, name: string) => String(values[name] ?? `{${name}}`))
}
