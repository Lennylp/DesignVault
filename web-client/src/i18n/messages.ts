const en = {
  accessToken: 'REPOSITORY TOKEN', tokenPlaceholder: 'dv_…', tokenHint: 'Bearer token. Kept in memory only.',
  heroLineOne: 'One system,', heroLineTwo: 'many applications.', lead: 'Enter a repository token.', entryTagline: 'REPOSITORY ACCESS',
  connecting: 'Connecting…', openRepository: 'Continue', invalidToken: 'Invalid or revoked token.', noPermission: 'Insufficient permissions.', openFailed: 'Could not open repository.',
  workspace: 'Workspace', overview: 'Overview', colors: 'Colors', typography: 'Paragraph styles', fontAssets: 'Font assets', spacing: 'Spacing', layouts: 'Layouts', assets: 'Assets', components: 'Components',
  readWrite: 'Read / write', readOnly: 'Read-only',
  foundationDescription: 'Objects in this repository.', allItems: 'All items', search: 'Filter objects…',
  addImport: 'Add / Import', createObject: 'Create object', importFile: 'Import data', export: 'Export', branch: 'Branch', version: 'Version', branchLabel: 'BRANCH',
  emptyTitle: 'No objects', emptyDescription: 'Create an object or import data.', noResults: 'No matches.',
  name: 'Name', value: 'Value', create: 'Create', cancel: 'Cancel', saving: 'Saving…', type: 'Type', invalidObject: 'Name and at least one value are required.',
  importTitle: 'Import data', importFormat: 'Format', css: 'CSS palette', markdown: 'Markdown palette', font: 'Font file', idml: 'IDML styles', chooseFile: 'Choose file', pasteText: 'Paste CSS or Markdown',
  importAction: 'Import', importSuccess: 'Imported {count} objects.', importError: 'Could not read the file.', importFailed: 'Import failed.', selectFile: 'Select a file first.', noColorsFound: 'No colors found.', fileTooLargeHint: 'Maximum file size is 15 MB.', markdownHint: 'Use “Name: #hex” or a Markdown table.',
  json: 'JSON', exportCss: 'CSS variables', exported: 'Exported {branch} at {version}.', saveError: 'Could not save.', loadError: 'Could not load objects.',
  branchName: 'Branch name', createBranch: 'Create branch', newBranch: 'New branch', createBranchFrom: 'From {branch}', branchCreated: 'Created branch {branch}.', branchError: 'Could not create branch.', exportError: 'Export failed.',
  addObject: 'Add {type}', count: '{count} items', searchLabel: 'Search',
  language: 'Language', switchLight: 'Switch to light theme', switchDark: 'Switch to dark theme', close: 'Close',
  apiNotConfigured: 'API address is not configured.', networkError: 'Server is unreachable.', requestFailed: 'Request failed.', repositoryNotFound: 'Repository not found.', repositoryArchived: 'This repository is archived and cannot be opened.',
  objectCreated: 'Created {type}.', objectUpdated: 'Updated {type}.', editObject: 'Edit', saveChanges: 'Save changes', hexRgb: 'HEX / RGB', colorReferences: 'Color values', cmyk: 'CMYK', ral: 'RAL', pantone: 'Pantone', openFile: 'Open file', fontFamily: 'Family: {family}', fontWeight: 'Weight: {weight}',
  colorValueHint: 'Example: #a85f7d or rgb(168 95 125)',
  sectionsColors: 'Colors', sectionsFonts: 'Fonts', sectionsParagraphStyles: 'Paragraph styles', sectionsHistory: 'Version history',
  versionCurrent: 'Current version', versionLabel: 'Version {version}', saveComment: 'Comment (optional)', save: 'Save changes', unsaved: 'Unsaved changes',
  unchanged: 'No changes — nothing was saved.', saved: 'Version {version} saved.', restored: 'Version {version} restored from version {source}.',
  invalidDesign: 'The design system is invalid and was not saved.', colorsCount: '{count} color(s)', colorsDescription: 'Color values are maintained manually (no conversion).',
  addColor: 'Add color', colorName: 'Name', delete: 'Delete', noColors: 'No colors', addFirstColor: 'Add the first color.',
  fontsCount: '{count} font face(s)', family: 'Family', style: 'Style', postscriptName: 'PostScript name', used: 'Used', unused: 'Not used',
  usedByStyle: 'Used by a paragraph style', noFonts: 'No fonts', uploadFontsHint: 'Upload font faces (OTF, TTF, WOFF, WOFF2).', upload: 'Upload font', uploading: 'Uploading…', uploadFailed: 'Font upload failed.',
  paragraphCount: '{count} paragraph style(s)', sizePt: 'Size (pt)', leading: 'Leading', color: 'Color', choose: '— choose —', basedOn: 'Based on', nextStyle: 'Next style', none: '— none —',
  noParagraphStyles: 'No paragraph styles', addFirstParagraphStyle: 'Add the first paragraph style.', addParagraphStyle: 'Add paragraph style',
  compare: 'Compare:', versionA: 'Version A', versionB: 'Version B', compareAction: 'Compare', view: 'View', restore: 'Restore', noVersions: 'No versions yet',
  colorsLabel: 'Colors', paragraphStylesLabel: 'Paragraph styles', comparison: 'Comparison',
  commentSaved: 'Comment (optional)',
} as const

export type MessageKey = keyof typeof en
export type Language = 'en' | 'de'

const de: Record<MessageKey, string> = {
  accessToken: 'REPOSITORY-TOKEN', tokenPlaceholder: 'dv_…', tokenHint: 'Bearer-Token. Wird nur im Arbeitsspeicher gehalten.',
  heroLineOne: 'Ein System,', heroLineTwo: 'viele Anwendungen.', lead: 'Repository-Token eingeben.', entryTagline: 'REPOSITORY-ZUGRIFF',
  connecting: 'Verbindung wird hergestellt…', openRepository: 'Öffnen', invalidToken: 'Token ungültig oder widerrufen.', noPermission: 'Unzureichende Berechtigung.', openFailed: 'Repository konnte nicht geöffnet werden.',
  workspace: 'Arbeitsbereich', overview: 'Übersicht', colors: 'Farben', typography: 'Absatzformate', fontAssets: 'Schriftdateien', spacing: 'Abstände', layouts: 'Layouts', assets: 'Assets', components: 'Komponenten',
  readWrite: 'Lesen / Schreiben', readOnly: 'Nur Lesen',
  foundationDescription: 'Objekte in diesem Repository.', allItems: 'Alle Einträge', search: 'Objekte filtern…',
  addImport: 'Hinzufügen / Importieren', createObject: 'Objekt erstellen', importFile: 'Daten importieren', export: 'Export', branch: 'Branch', version: 'Version', branchLabel: 'BRANCH',
  emptyTitle: 'Keine Objekte', emptyDescription: 'Objekt erstellen oder Daten importieren.', noResults: 'Keine Treffer.',
  name: 'Name', value: 'Wert', create: 'Erstellen', cancel: 'Abbrechen', saving: 'Wird gespeichert…', type: 'Typ', invalidObject: 'Name und mindestens ein Wert sind erforderlich.',
  importTitle: 'Daten importieren', importFormat: 'Format', css: 'CSS-Palette', markdown: 'Markdown-Palette', font: 'Schriftdatei', idml: 'IDML-Stile', chooseFile: 'Datei auswählen', pasteText: 'CSS oder Markdown einfügen',
  importAction: 'Importieren', importSuccess: '{count} Objekte importiert.', importError: 'Datei konnte nicht gelesen werden.', importFailed: 'Import fehlgeschlagen.', selectFile: 'Zuerst eine Datei auswählen.', noColorsFound: 'Keine Farben gefunden.', fileTooLargeHint: 'Maximale Dateigröße: 15 MB.', markdownHint: '„Name: #hex“ oder eine Markdown-Tabelle verwenden.',
  json: 'JSON', exportCss: 'CSS-Variablen', exported: '{branch} in Version {version} exportiert.', saveError: 'Speichern fehlgeschlagen.', loadError: 'Objekte konnten nicht geladen werden.',
  branchName: 'Branch-Name', createBranch: 'Branch erstellen', newBranch: 'Neuer Branch', createBranchFrom: 'Ausgehend von {branch}', branchCreated: 'Branch {branch} erstellt.', branchError: 'Branch konnte nicht erstellt werden.', exportError: 'Export fehlgeschlagen.',
  addObject: '{type} hinzufügen', count: '{count} Einträge', searchLabel: 'Suche',
  language: 'Sprache', switchLight: 'Hellmodus aktivieren', switchDark: 'Dunkelmodus aktivieren', close: 'Schließen',
  apiNotConfigured: 'API-Adresse ist nicht konfiguriert.', networkError: 'Server ist nicht erreichbar.', requestFailed: 'Anfrage fehlgeschlagen.', repositoryNotFound: 'Repository nicht gefunden.', repositoryArchived: 'Dieses Repository ist archiviert und kann nicht geöffnet werden.',
  objectCreated: '{type} erstellt.', objectUpdated: '{type} aktualisiert.', editObject: 'Bearbeiten', saveChanges: 'Änderungen speichern', hexRgb: 'HEX / RGB', colorReferences: 'Farbwerte', cmyk: 'CMYK', ral: 'RAL', pantone: 'Pantone', openFile: 'Datei öffnen', fontFamily: 'Familie: {family}', fontWeight: 'Schnitt: {weight}',
  colorValueHint: 'Beispiel: #a85f7d oder rgb(168 95 125)',
  sectionsColors: 'Farben', sectionsFonts: 'Fonts', sectionsParagraphStyles: 'Absatzformate', sectionsHistory: 'Versionshistorie',
  versionCurrent: 'Aktueller Stand', versionLabel: 'Stand {version}', saveComment: 'Kommentar (optional)', save: 'Änderung speichern', unsaved: 'Ungespeicherte Änderungen',
  unchanged: 'Keine Änderungen – es wurde nichts gespeichert.', saved: 'Stand {version} gespeichert.', restored: 'Stand {version} aus Stand {source} wiederhergestellt.',
  invalidDesign: 'Das Designsystem ist ungültig und wurde nicht gespeichert.', colorsCount: '{count} Farbe(n)', colorsDescription: 'Farbwerte werden manuell gepflegt (keine Umrechnung).',
  addColor: 'Neue Farbe', colorName: 'Name', delete: 'Löschen', noColors: 'Keine Farben', addFirstColor: 'Lege die erste Farbe an.',
  fontsCount: '{count} Schriftschnitt(e)', family: 'Familie', style: 'Schnitt', postscriptName: 'PostScript-Name', used: 'Verwendet', unused: 'Nicht verwendet',
  usedByStyle: 'Wird von einem Absatzformat verwendet', noFonts: 'Keine Fonts', uploadFontsHint: 'Lade Schriftschnitte hoch (OTF, TTF, WOFF, WOFF2).', upload: 'Font hochladen', uploading: 'Lädt hoch…', uploadFailed: 'Font-Upload fehlgeschlagen.',
  paragraphCount: '{count} Absatzformat(e)', sizePt: 'Größe (pt)', leading: 'Zeilenabstand', color: 'Farbe', choose: '— wählen —', basedOn: 'Basiert auf', nextStyle: 'Nächstes Format', none: '— keins —',
  noParagraphStyles: 'Keine Absatzformate', addFirstParagraphStyle: 'Lege das erste Absatzformat an.', addParagraphStyle: 'Neues Absatzformat',
  compare: 'Vergleichen:', versionA: 'Stand A', versionB: 'Stand B', compareAction: 'Vergleichen', view: 'Ansehen', restore: 'Wiederherstellen', noVersions: 'Noch keine Stände',
  colorsLabel: 'Farben', paragraphStylesLabel: 'Absatzformate', comparison: 'Vergleich',
  commentSaved: 'Kommentar (optional)',
}

let currentLanguage: Language = 'en'
export function setLocale(language: Language) { currentLanguage = language }

export function t(key: MessageKey, values: Record<string, string | number> = {}): string {
  const template = (currentLanguage === 'de' ? de : en)[key]
  return template.replace(/\{(\w+)\}/g, (_, name: string) => String(values[name] ?? `{${name}}`))
}
