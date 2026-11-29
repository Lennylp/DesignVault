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
}

let currentLanguage: Language = 'en'
export function setLocale(language: Language) { currentLanguage = language }

export function t(key: MessageKey, values: Record<string, string | number> = {}): string {
  const template = (currentLanguage === 'de' ? de : en)[key]
  return template.replace(/\{(\w+)\}/g, (_, name: string) => String(values[name] ?? `{${name}}`))
}
