import { useEffect, useMemo, useState, type FormEvent } from 'react'
import { ArrowUpRight, Check, Download, ExternalLink, Moon, Plus, RotateCcw, Sun, Trash2, Upload, X, FileInput } from 'lucide-react'
import { ApiError, compareVersions, getLatest, getVersion, getVersions, listVaultMedia, openSession, restoreVersion, saveVersion, uploadFontFile, uploadVaultResource, type DesignVaultMedia } from './api/client'
import type { Color, DesignSystem, Font, ParagraphStyle, Permission, Repository, Resource, ValidationError, VersionMeta, VersionRecord } from './types'
import { setLocale, t, type Language } from './i18n/messages'
import { exportCss, exportJson, mergeImport, objectsOf, parseImport, vaultFilename, type ImportedObject } from './importExport'

type Section = 'transfer' | 'colors' | 'fonts' | 'paragraphStyles' | 'resources' | 'history'
type QuickEntry = { repositoryId: string; name: string; repositoryName: string; token: string; permission: Permission }

const emptySystem = (): DesignSystem => ({ colors: [], fonts: [], paragraphStyles: [], resources: [] })

function loadQuickEntries(): QuickEntry[] {
  try {
    const parsed = JSON.parse(window.localStorage.getItem('designvault-repositories') || '[]')
    if (!Array.isArray(parsed)) return []
    return parsed.filter((item): item is QuickEntry => item && typeof item.repositoryId === 'string' && typeof item.token === 'string' && typeof item.name === 'string' && typeof item.repositoryName === 'string' && (item.permission === 'read' || item.permission === 'write'))
  } catch { return [] }
}

function parseHex(value: string): number[] | null {
  const match = value.trim().match(/^#?([\da-f]{3}|[\da-f]{6})$/i)
  if (!match) return null
  const hex = match[1].length === 3 ? [...match[1]].map(c => c + c).join('') : match[1]
  return [0, 2, 4].map(index => Number.parseInt(hex.slice(index, index + 2), 16))
}

function cmykFromHex(hex: string): number[] | null {
  const rgb = parseHex(hex)
  if (!rgb) return null
  const [r, g, b] = rgb.map(value => value / 255)
  const k = 1 - Math.max(r, g, b)
  if (k >= 1) return [0, 0, 0, 100]
  return [((1 - r - k) / (1 - k)) * 100, ((1 - g - k) / (1 - k)) * 100, ((1 - b - k) / (1 - k)) * 100, k * 100].map(v => Math.round(v))
}

function hexFromCmyk(cmyk: number[]): string | null {
  if (cmyk.length !== 4 || !cmyk.every(v => Number.isFinite(v) && v >= 0 && v <= 100)) return null
  const [c, m, y, k] = cmyk.map(v => v / 100)
  return `#${[c, m, y].map(v => Math.round(255 * (1 - v) * (1 - k)).toString(16).padStart(2, '0')).join('').toUpperCase()}`
}

/* ---- stable ids (spec §3.1): display names change, ids never do ---- */
function slug(value: string): string {
  const mapped = value.replace(/ä/g, 'ae').replace(/ö/g, 'oe').replace(/ü/g, 'ue').replace(/Ä/g, 'ae').replace(/Ö/g, 'oe').replace(/Ü/g, 'ue').replace(/ß/g, 'ss')
  const s = mapped.normalize('NFKD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')
  return s || 'item'
}
function uniqueId(prefix: string, base: string, taken: Set<string>): string {
  let id = `${prefix}-${base}`, n = 2
  while (taken.has(id)) id = `${prefix}-${base}-${n++}`
  return id
}

export default function App() {
  const [repository, setRepository] = useState<Repository | null>(null)
  const [permission, setPermission] = useState<Permission>('read')
  const [token, setToken] = useState('')
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)
  const [dark, setDark] = useState(() => window.localStorage.getItem('designvault-theme') === 'dark')
  const [language, setLanguage] = useState<Language>(() => {
    const stored = window.localStorage.getItem('designvault-language')
    const selected: Language = stored === 'de' || stored === 'de-ost' ? stored : 'en'
    setLocale(selected)
    return selected
  })
  const [quickEntries, setQuickEntries] = useState<QuickEntry[]>(loadQuickEntries)
  const [quickName, setQuickName] = useState('')
  const [quickSaving, setQuickSaving] = useState(false)
  const [quickNotice, setQuickNotice] = useState('')
  const [quickError, setQuickError] = useState('')
  const [quickOpening, setQuickOpening] = useState<string | null>(null)
  const [quickEntryErrors, setQuickEntryErrors] = useState<Record<string, string>>({})

  function changeLanguage(next: Language) { setLocale(next); setLanguage(next); window.localStorage.setItem('designvault-language', next) }
  function storeQuickEntries(next: QuickEntry[]) {
    try { window.localStorage.setItem('designvault-repositories', JSON.stringify(next)) }
    catch { setQuickError(t('quickStorageError')); return false }
    setQuickEntries(next)
    return true
  }

  async function saveQuickEntry() {
    setQuickError(''); setQuickNotice('')
    if (!token.trim()) { setQuickError(t('quickTokenRequired')); return }
    setQuickSaving(true)
    try {
      const session = await openSession(token.trim())
      const entry: QuickEntry = {
        repositoryId: session.repository.id,
        name: quickName.trim() || session.repository.name,
        repositoryName: session.repository.name,
        token: token.trim(),
        permission: session.permission,
      }
      if (!storeQuickEntries([...quickEntries.filter(item => item.repositoryId !== entry.repositoryId), entry])) return
      setQuickName('')
      setQuickNotice(t('quickSaved', { name: entry.name }))
    } catch (reason) {
      setQuickError(reason instanceof Error ? reason.message : t('openFailed'))
    } finally { setQuickSaving(false) }
  }

  async function openQuickEntry(entry: QuickEntry) {
    setQuickOpening(entry.repositoryId)
    setQuickEntryErrors(current => ({ ...current, [entry.repositoryId]: '' }))
    try {
      const session = await openSession(entry.token)
      const updated = { ...entry, repositoryName: session.repository.name, permission: session.permission }
      storeQuickEntries(quickEntries.map(item => item.repositoryId === entry.repositoryId ? updated : item))
      setToken(entry.token)
      setRepository(session.repository)
      setPermission(session.permission)
    } catch (reason) {
      setQuickEntryErrors(current => ({ ...current, [entry.repositoryId]: reason instanceof Error ? reason.message : t('invalidToken') }))
    } finally { setQuickOpening(null) }
  }

  function renameQuickEntry(repositoryId: string, name: string) {
    storeQuickEntries(quickEntries.map(entry => entry.repositoryId === repositoryId ? { ...entry, name } : entry))
  }

  function deleteQuickEntry(repositoryId: string) {
    storeQuickEntries(quickEntries.filter(entry => entry.repositoryId !== repositoryId))
    setQuickEntryErrors(current => { const next = { ...current }; delete next[repositoryId]; return next })
  }

  useEffect(() => {
    document.documentElement.dataset.theme = dark ? 'dark' : 'light'
    window.localStorage.setItem('designvault-theme', dark ? 'dark' : 'light')
  }, [dark])
  useEffect(() => { document.documentElement.lang = language === 'en' ? 'en' : 'de-DE' }, [language])

  async function submit(event: FormEvent) {
    event.preventDefault(); setError(''); setLoading(true)
    try {
      const result = await openSession(token.trim())
      setRepository(result.repository); setPermission(result.permission)
    } catch (reason) {
      if (reason instanceof ApiError && reason.code === 'repository_archived') setError(t('repositoryArchived'))
      else if (reason instanceof ApiError && reason.status === 401) setError(t('invalidToken'))
      else if (reason instanceof ApiError && reason.status === 403) setError(t('noPermission'))
      else setError(reason instanceof Error ? reason.message : t('openFailed'))
    } finally { setLoading(false) }
  }

  if (repository) return <Workspace repository={repository} permission={permission} token={token.trim()} dark={dark} toggleTheme={() => setDark(v => !v)} language={language} onLanguageChange={changeLanguage} onClose={() => { setRepository(null); setToken('') }} />

  return <main className="entry-shell">
    <nav className="topbar"><span className="brand">DesignVault</span><div className="topbar-controls"><LanguageSelect language={language} onChange={changeLanguage} /><ThemeButton dark={dark} toggle={() => setDark(v => !v)} /></div></nav>
    <section className="entry-content">
      <div className="eyebrow"><span className="eyebrow-line" /> {t('entryTagline')}</div>
      <h1>{t('heroLineOne')}<br />{t('heroLineTwo')}</h1>
      <p className="lead">{t('lead')}</p>
      <form className="open-card" onSubmit={submit}>
        <div className="field-group"><label htmlFor="access-token">{t('accessToken')}</label><div className="input-wrap"><input autoFocus id="access-token" type="password" autoComplete="current-password" spellCheck={false} placeholder={t('tokenPlaceholder')} value={token} onChange={e => setToken(e.target.value)} /></div><div className="field-hint">{t('tokenHint')}</div></div>
        <label className="quick-name-field">{t('quickName')}<input value={quickName} onChange={e => setQuickName(e.target.value)} placeholder={t('quickNamePlaceholder')} /></label>
        {error && <ErrorBanner message={error} onDismiss={() => setError('')} />}
        {quickError && <ErrorBanner message={quickError} onDismiss={() => setQuickError('')} />}
        {quickNotice && <div className="quick-notice" role="status">{quickNotice}</div>}
        <div className="entry-button-row">
          <button className="primary-button" type="submit" disabled={loading || quickSaving}><span>{loading ? t('connecting') : t('openRepository')}</span><ArrowUpRight size={17} /></button>
          <button className="secondary-button" type="button" onClick={() => void saveQuickEntry()} disabled={loading || quickSaving}>{quickSaving ? t('saving') : t('saveRepository')}</button>
        </div>
      </form>
      <QuickAccessList entries={quickEntries} openingId={quickOpening} errors={quickEntryErrors} onOpen={openQuickEntry} onRename={renameQuickEntry} onDelete={deleteQuickEntry} />
    </section>
  </main>
}

function ThemeButton({ dark, toggle }: { dark: boolean; toggle: () => void }) {
  return <button className="icon-button" onClick={toggle} aria-label={dark ? t('switchLight') : t('switchDark')} title={dark ? t('switchLight') : t('switchDark')}>{dark ? <Sun size={16} /> : <Moon size={16} />}</button>
}
function QuickAccessList({ entries, openingId, errors, onOpen, onRename, onDelete }: { entries: QuickEntry[]; openingId: string | null; errors: Record<string, string>; onOpen: (entry: QuickEntry) => void; onRename: (id: string, name: string) => void; onDelete: (id: string) => void }) {
  const [editingId, setEditingId] = useState<string | null>(null)
  const [draftName, setDraftName] = useState('')
  return <section className="quick-access">
    <div className="quick-access-heading"><div><h2>{t('quickTitle')}</h2><p>{t(entries.length ? 'quickDescription' : 'quickEmpty')}</p></div></div>
    {entries.length > 0 && <div className="quick-access-list">
      {entries.map(entry => <article className="quick-entry" key={entry.repositoryId}>
        <button className="quick-entry-open" type="button" onClick={() => onOpen(entry)} disabled={openingId === entry.repositoryId}>
          <span className="quick-entry-name">{openingId === entry.repositoryId ? t('connecting') : entry.name}</span>
          <span className="quick-entry-meta">{entry.repositoryName} · {entry.permission === 'write' ? t('readWrite') : t('readOnly')}</span>
        </button>
        <div className="quick-entry-actions">
          {editingId === entry.repositoryId ? <>
            <input aria-label={t('quickName')} value={draftName} autoFocus onChange={event => setDraftName(event.target.value)} onKeyDown={event => { if (event.key === 'Enter') { onRename(entry.repositoryId, draftName.trim() || entry.repositoryName); setEditingId(null) } }} />
            <button className="text-button" type="button" onClick={() => { onRename(entry.repositoryId, draftName.trim() || entry.repositoryName); setEditingId(null) }}>{t('save')}</button>
            <button className="text-button" type="button" onClick={() => setEditingId(null)}>{t('cancel')}</button>
          </> : <>
            <button className="text-button" type="button" onClick={() => { setDraftName(entry.name); setEditingId(entry.repositoryId) }}>{t('quickRename')}</button>
            <button className="text-button danger-text" type="button" onClick={() => onDelete(entry.repositoryId)}>{t('delete')}</button>
          </>}
        </div>
        {errors[entry.repositoryId] && <p className="quick-entry-error" role="alert">{errors[entry.repositoryId]}</p>}
      </article>)}
    </div>}
  </section>
}
function LanguageSelect({ language, onChange }: { language: Language; onChange: (language: Language) => void }) {
  return <label className="language-select"><span className="sr-only">{t('language')}</span><select value={language} onChange={event => onChange(event.target.value as Language)} aria-label={t('language')}><option value="en">EN</option><option value="de">DE</option><option value="de-ost">DE Ost</option></select></label>
}
function ErrorBanner({ message, onDismiss }: { message: string; onDismiss: () => void }) {
  return <div className="error-banner" role="alert"><span className="error-icon">!</span><span>{message}</span><button type="button" className="dismiss-error" onClick={onDismiss} aria-label={t('close')}><X size={14} /></button></div>
}

const SECTIONS: { key: Section; label: 'sectionsColors' | 'sectionsFonts' | 'sectionsParagraphStyles' | 'sectionsResources' | 'sectionsHistory' }[] = [
  { key: 'colors', label: 'sectionsColors' },
  { key: 'fonts', label: 'sectionsFonts' },
  { key: 'paragraphStyles', label: 'sectionsParagraphStyles' },
  { key: 'resources', label: 'sectionsResources' },
  { key: 'history', label: 'sectionsHistory' },
]

function Workspace({ repository, permission, token, dark, toggleTheme, language, onLanguageChange, onClose }: { repository: Repository; permission: Permission; token: string; dark: boolean; toggleTheme: () => void; language: Language; onLanguageChange: (language: Language) => void; onClose: () => void }) {
  const canWrite = permission === 'write'
  const [system, setSystem] = useState<DesignSystem>(emptySystem())
  const [baseline, setBaseline] = useState<string>('')          // JSON of last saved/loaded system
  const [currentVersion, setCurrentVersion] = useState(0)
  const [active, setActive] = useState<Section>('colors')
  const [comment, setComment] = useState('')
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [errors, setErrors] = useState<ValidationError[]>([])
  const [importItems, setImportItems] = useState<ImportedObject[]>([])
  const [parsedImport, setParsedImport] = useState<DesignSystem | null>(null)
  const [selectedImports, setSelectedImports] = useState<string[]>([])
  const [conflictChoices, setConflictChoices] = useState<Record<string, 'update' | 'skip'>>({})
  const [importBusy, setImportBusy] = useState(false)

  const serialized = useMemo(() => JSON.stringify(system), [system])
  const dirty = serialized !== baseline

  useEffect(() => {
    let cancelled = false
    setLoading(true)
    getLatest(repository.id, token)
      .then(record => { if (cancelled) return; const snap = normalize(record.snapshot); setSystem(snap); setBaseline(JSON.stringify(snap)); setCurrentVersion(record.version) })
      .catch(reason => { if (!cancelled) setError(reason instanceof Error ? reason.message : t('loadError')) })
      .finally(() => { if (!cancelled) setLoading(false) })
    return () => { cancelled = true }
  }, [repository.id, token])

  function patch(next: Partial<DesignSystem>) { setSystem(prev => ({ ...prev, ...next })) }

  async function save() {
    setSaving(true); setError(''); setErrors([]); setNotice('')
    try {
      const result = await saveVersion(repository.id, token, system, comment.trim())
      if (result.status === 'unchanged') { setNotice(t('unchanged')); return }
      if (result.version) {
        const snap = normalize(result.version.snapshot)
        setSystem(snap); setBaseline(JSON.stringify(snap)); setCurrentVersion(result.version.version); setComment('')
        setNotice(t('saved', { version: result.version.version }))
      }
    } catch (reason) {
      if (reason instanceof ApiError && reason.status === 422) {
        const details = reason.details as { errors?: ValidationError[] } | undefined
        setErrors(details?.errors ?? [])
        setError(t('invalidDesign'))
      } else setError(reason instanceof Error ? reason.message : t('saveError'))
    } finally { setSaving(false) }
  }

  async function restore(version: number) {
    setSaving(true); setError('')
    try {
      const record = await restoreVersion(repository.id, token, version)
      const snap = normalize(record.snapshot)
      setSystem(snap); setBaseline(JSON.stringify(snap)); setCurrentVersion(record.version)
      setActive('colors'); setNotice(t('restored', { version: record.version, source: version }))
    } catch (reason) { setError(reason instanceof Error ? reason.message : t('saveError')) }
    finally { setSaving(false) }
  }

  const errorsById = useMemo(() => { const m: Record<string, string[]> = {}; for (const e of errors) { (m[e.objectId] ||= []).push(e.message) } return m }, [errors])

  return <div className="workspace">
    <aside className="sidebar">
      <button className="brand brand-plain" onClick={onClose}>DesignVault</button>
      <div className="side-label">{repository.name}</div>
      <nav className="side-nav">
        <button className={`side-link ${active === 'transfer' ? 'selected' : ''}`} onClick={() => { setActive('transfer'); setError(''); setErrors([]) }}><span>Import / Export</span></button>
        {SECTIONS.map(section => <button key={section.key} className={`side-link ${active === section.key ? 'selected' : ''}`} onClick={() => { setActive(section.key); setError(''); setErrors([]) }}>
          <span>{t(section.label)}</span>
          {section.key !== 'history' && section.key !== 'transfer' && <span className="nav-count">{system[section.key].length}</span>}
        </button>)}
      </nav>
    </aside>

    <main className="repo-main">
      <header className="repo-topbar">
        <div className="repo-topbar-title">{repository.name}</div>
        <div className="repo-actions">
          <span className="version-tag" title={t('versionCurrent')}>{t('versionLabel', { version: currentVersion })}{dirty ? ' •' : ''}</span>
          <span className={canWrite ? 'access-pill write' : 'access-pill'}><span />{canWrite ? t('readWrite') : t('readOnly')}</span>
          <LanguageSelect language={language} onChange={onLanguageChange} />
          <ThemeButton dark={dark} toggle={toggleTheme} />
        </div>
      </header>

      <section className="repo-content">
        {canWrite && <div className="save-bar">
          <input className="save-comment" placeholder={t('saveComment')} value={comment} onChange={e => setComment(e.target.value)} disabled={active === 'history'} />
          <button className="primary-small" onClick={() => void save()} disabled={!dirty || saving || active === 'history'}><Check size={16} /> {saving ? t('saving') : t('save')}</button>
          {dirty && <span className="dirty-hint">{t('unsaved')}</span>}
        </div>}

        {error && <ErrorBanner message={error} onDismiss={() => setError('')} />}
        {notice && <div className="success-banner" role="status"><Check size={16} />{notice}<button aria-label={t('close')} onClick={() => setNotice('')}><X size={14} /></button></div>}
        {errors.length > 0 && <div className="error-banner" role="alert"><span className="error-icon">!</span><span>{errors.map(e => e.message).join(' · ')}</span></div>}

        {loading ? <div className="empty-state"><span className="loader" /><p>{t('connecting')}</p></div> : active === 'transfer' ? (
          <ImportExportView system={system} repository={repository} version={currentVersion} canWrite={canWrite} items={importItems} selected={selectedImports} choices={conflictChoices} busy={importBusy}
            onFile={async file => { setError(''); try { const parsed = await parseImport(file); const items=objectsOf(parsed); if (items.some(item => !item.id)) throw new Error('Jedes Objekt benötigt eine stabile ID.'); setParsedImport(parsed); setImportItems(items); setSelectedImports(items.map(item=>item.id)); setConflictChoices({}) } catch(reason) { setParsedImport(null); setImportItems([]); setSelectedImports([]); setError(reason instanceof Error ? reason.message : 'Datei konnte nicht gelesen werden.') } }}
            onSelect={(id, checked) => setSelectedImports(current => checked ? [...current,id] : current.filter(value=>value!==id))}
            onChoice={(id, choice) => setConflictChoices(current=>({...current,[id]:choice}))}
            onImport={async () => { const imported=parsedImport; if(!imported)return; setImportBusy(true);setError('');try { const merged=mergeImport(system,imported,selectedImports,conflictChoices); const result=await saveVersion(repository.id,token,merged.system,`Import: ${merged.added} neu, ${merged.updated} aktualisiert, ${merged.skipped} übersprungen`); const snap=normalize(result.version?.snapshot ?? merged.system);setSystem(snap);setBaseline(JSON.stringify(snap));if(result.version)setCurrentVersion(result.version.version);setNotice(result.status==='unchanged'?'Import enthielt keine Änderungen.':`${merged.added} neu, ${merged.updated} aktualisiert, ${merged.skipped} übersprungen; Version ${result.version?.version} gespeichert.`);setImportItems([]);setSelectedImports([]);setParsedImport(null) } catch(reason){setError(reason instanceof Error?reason.message:'Import konnte nicht gespeichert werden.')}finally{setImportBusy(false)} }}
          />
        ) : active === 'colors' ? (
          <ColorsEditor colors={system.colors} canWrite={canWrite} errorsById={errorsById} onChange={colors => patch({ colors })} />
        ) : active === 'fonts' ? (
          <FontsEditor system={system} canWrite={canWrite} token={token} repoId={repository.id} errorsById={errorsById} onChange={fonts => patch({ fonts })} onError={setError} />
        ) : active === 'paragraphStyles' ? (
          <ParagraphStylesEditor system={system} canWrite={canWrite} errorsById={errorsById} onChange={paragraphStyles => patch({ paragraphStyles })} />
        ) : active === 'resources' ? (
          <ResourcesEditor resources={system.resources} canWrite={canWrite} token={token} repoId={repository.id} onChange={resources => patch({ resources })} onError={setError} />
        ) : (
          <HistoryView repoId={repository.id} token={token} canWrite={canWrite} currentVersion={currentVersion} onRestore={restore} onError={setError} />
        )}
      </section>
    </main>
  </div>
}

function normalize(snapshot: DesignSystem | undefined): DesignSystem {
  return {
    colors: snapshot?.colors ?? [],
    fonts: snapshot?.fonts ?? [],
    paragraphStyles: snapshot?.paragraphStyles ?? [],
    resources: snapshot?.resources ?? [],
  }
}

function property<T>(object: { properties: Record<string, any> }, key: string, fallback: T): T {
  const value = object.properties[key]
  return value === undefined || value === null ? fallback : value as T
}
function setProperties<T extends { id: string; properties: Record<string, any> }, P extends Record<string, unknown>>(items: T[], id: string, patch: P): T[] {
  return items.map(item => item.id === id ? { ...item, properties: { ...item.properties, ...patch } } : item)
}

function ImportExportView({ system, repository, version, canWrite, items, selected, choices, busy, onFile, onSelect, onChoice, onImport }: {
  system: DesignSystem; repository: Repository; version: number; canWrite: boolean; items: ImportedObject[]; selected: string[]; choices: Record<string,'update'|'skip'>; busy: boolean
  onFile: (file: File) => void; onSelect: (id: string, checked: boolean) => void; onChoice: (id: string, choice: 'update'|'skip') => void; onImport: () => void
}) {
  const [dragging,setDragging]=useState(false)
  function download(name: string, content: string, type: string) { const url=URL.createObjectURL(new Blob([content],{type})); const link=document.createElement('a');link.href=url;link.download=name;link.click();URL.revokeObjectURL(url) }
  const index = new Map<string,unknown>()
  for (const item of objectsOf(system)) index.set(`${item.type}:${item.id}`,item.value)
  return <div className="transfer-view">
    <div className="section-heading"><div><h1>Import / Export</h1><p>Designsysteme als versionierte Snapshots übertragen.</p></div></div>
    <section className="transfer-card"><h2><FileInput size={18}/> Import</h2><p>IDML, JSON oder CSS auswählen. Objekte werden vor dem Speichern geprüft.</p>
      <label className={`drop-zone ${dragging?'dragging':''}`} onDragOver={e=>{e.preventDefault();setDragging(true)}} onDragLeave={()=>setDragging(false)} onDrop={e=>{e.preventDefault();setDragging(false);const file=e.dataTransfer.files[0];if(file)onFile(file)}}>
        <Upload size={23}/><span>Zum Auswählen klicken oder Datei hier ablegen</span><small>.idml · .json · .css</small><input type="file" accept=".idml,.json,.css" onChange={e=>{const file=e.target.files?.[0];if(file)onFile(file);e.currentTarget.value=''}} />
      </label>
      {items.length>0&&<><div className="import-summary">{items.length} erkannt · {items.filter(item=>!index.has(`${item.type}:${item.id}`)).length} neu · {items.filter(item=>index.has(`${item.type}:${item.id}`)&&JSON.stringify(index.get(`${item.type}:${item.id}`))===JSON.stringify(item.value)).length} identisch</div>
        <div className="import-list">{items.map(item=>{const old=index.get(`${item.type}:${item.id}`),same=old!==undefined&&JSON.stringify(old)===JSON.stringify(item.value),conflict=old!==undefined&&!same;return <div className="import-row" key={`${item.type}:${item.id}`}><input type="checkbox" checked={selected.includes(item.id)} disabled={!canWrite||same} onChange={e=>onSelect(item.id,e.target.checked)}/><div><b>{item.name}</b><small>{item.type} · {item.id}</small><small>{conflict?'Konflikt: vorhandene ID mit abweichenden Daten':same?'Identisch · wird übersprungen':'Wird neu angelegt'}</small></div>{conflict&&<select value={choices[item.id]||'skip'} disabled={!canWrite} onChange={e=>onChoice(item.id,e.target.value as 'update'|'skip')}><option value="skip">Überspringen</option><option value="update">Aktualisieren</option></select>}</div>})}</div>
        <button className="primary-small" disabled={!canWrite||busy||selected.length===0} onClick={onImport}><Check size={16}/>{busy?'Speichern…':`Auswahl importieren (${selected.length})`}</button>{!canWrite&&<p className="transfer-note">Import benötigt ein READ-AND-WRITE-Token.</p>}
      </>}
    </section>
    <section className="transfer-card"><h2>Export</h2><p>{repository.name} · Version {version} · aktueller geladener Stand</p><div className="transfer-actions"><button className="outline-button" onClick={()=>download(vaultFilename(repository.name,'json'),exportJson(repository,version,system),'application/json')}><Download size={15}/> JSON vollständig</button><button className="outline-button" onClick={()=>download(vaultFilename(repository.name,'css'),exportCss(system),'text/css')}><Download size={15}/> CSS-Farbwerte</button></div></section>
  </div>
}

/* ------------------------------------------------------------- Colors */

function ColorsEditor({ colors, canWrite, errorsById, onChange }: { colors: Color[]; canWrite: boolean; errorsById: Record<string, string[]>; onChange: (colors: Color[]) => void }) {
  const [conversionErrors, setConversionErrors] = useState<Record<string, string>>({})
  const [propertyChoice, setPropertyChoice] = useState<Record<string,string>>({})
  function update(id: string, p: Record<string,unknown>) { onChange(setProperties(colors,id,p)) }
  function add() {
    const taken = new Set(colors.map(c => c.id))
    onChange([...colors, { id: uniqueId('color', slug('Neue Farbe'), taken), type: 'color', properties: { name: 'Neue Farbe' } }])
  }
  function remove(id: string) { onChange(colors.filter(c => c.id !== id)) }
  const optionalProperties: Array<{key:string;label:string;initial:unknown}> = [
    {key:'hex',label:'RGB',initial:'#000000'}, {key:'cmyk',label:'CMYK',initial:[0,0,0,100]},
    {key:'pantone',label:'Pantone',initial:''}, {key:'ral',label:'RAL',initial:''}, {key:'notes',label:t('notes'),initial:''},
  ]
  function addProperty(color: Color, key: string) { const definition=optionalProperties.find(item=>item.key===key);if(!definition)return;update(color.id,{[key]:definition.initial});setPropertyChoice(current=>({...current,[color.id]:''})) }
  function removeProperty(color: Color,key:string) { const next={...color.properties};delete next[key];onChange(colors.map(item=>item.id===color.id?{...item,properties:next}:item)) }
  function hexToCmyk(color: Color) {
    const result = cmykFromHex(property(color,'hex',''))
    if (!result) { setConversionErrors(current => ({ ...current, [color.id]: t('invalidHex') })); return }
    setConversionErrors(current => ({ ...current, [color.id]: '' }))
    update(color.id, { cmyk: result })
  }
  function cmykToRgb(color: Color, values: number[]) {
    const result = hexFromCmyk(values)
    if (!result) { setConversionErrors(current => ({ ...current, [color.id]: t('invalidCmyk') })); return }
    setConversionErrors(current => ({ ...current, [color.id]: '' }))
    update(color.id, { hex: result })
  }

  return <div>
    <div className="section-heading"><div><h1>{t('colors')}</h1><p>{t('colorsCount', { count: colors.length })} · {t('colorsDescription')}</p></div></div>
    <div className="object-list">
      {colors.map(color => {
        const cmyk = property(color,'cmyk',[] as number[])
        const hasHex = color.properties.hex !== undefined
        const hasCmyk = Array.isArray(color.properties.cmyk)
        const hasPantone = color.properties.pantone !== undefined
        const hasRal = color.properties.ral !== undefined
        const hasNotes = color.properties.notes !== undefined
        const choices = optionalProperties.filter(item=>color.properties[item.key]===undefined)
        return <div key={color.id} className="object-card color-card" style={cardError(errorsById[color.id])}>
          <div className="color-swatch" style={{ background: swatchColor(color) }} aria-hidden />
          <div className="record-actions">{canWrite && <button className="icon-button danger delete-record" onClick={() => remove(color.id)} aria-label={t('delete')}><Trash2 size={15} /> <span>{t('delete')}</span></button>}</div>
          <div className="field-row">
            <label className="df">{t('name')} *<input required value={color.properties.name} disabled={!canWrite} onChange={e => update(color.id, { name: e.target.value })} /></label>
          </div>
          {hasHex&&<label className="df property-with-remove">RGB<input value={property(color,'hex','')} disabled={!canWrite} onChange={e=>{const value=e.target.value;update(color.id,{hex:value});setConversionErrors(current=>({...current,[color.id]:''}))}} />{canWrite&&<button type="button" aria-label="RGB-Eigenschaft löschen" onClick={()=>removeProperty(color,'hex')}><X size={14}/></button>}</label>}
          {hasCmyk&&<div className="component-group"><div className="component-group-title"><span>CMYK</span>{hasHex&&canWrite&&<button className="conversion-button" type="button" onClick={()=>hexToCmyk(color)}>RGB → CMYK</button>}</div>{(['C','M','Y','K'] as const).map((ch,i)=><label key={ch} className="df mini property-with-remove">{ch}<input type="number" min={0} max={100} value={cmyk[i]??0} disabled={!canWrite} onChange={e=>{const next=Array.from({length:4},(_,j)=>clamp(Number(j===i?e.target.value:cmyk[j]??0),100));update(color.id,{cmyk:next});setConversionErrors(current=>({...current,[color.id]:''}))}} />{canWrite&&i===0&&<button type="button" aria-label="CMYK-Eigenschaft löschen" onClick={()=>removeProperty(color,'cmyk')}><X size={14}/></button>}</label>)}</div>}
          {hasCmyk&&!hasHex&&canWrite&&<button className="conversion-button" type="button" onClick={()=>cmykToRgb(color,cmyk)}>CMYK → RGB</button>}
          {hasPantone&&<label className="df property-with-remove">Pantone<input value={property(color,'pantone','')} disabled={!canWrite} placeholder="300 C" onChange={e=>update(color.id,{pantone:e.target.value})} />{canWrite&&<button type="button" aria-label="Pantone-Eigenschaft löschen" onClick={()=>removeProperty(color,'pantone')}><X size={14}/></button>}</label>}
          {hasRal&&<label className="df property-with-remove">RAL<input value={property(color,'ral','')} disabled={!canWrite} placeholder="RAL 5015" onChange={e=>update(color.id,{ral:e.target.value})} />{canWrite&&<button type="button" aria-label="RAL-Eigenschaft löschen" onClick={()=>removeProperty(color,'ral')}><X size={14}/></button>}</label>}
          {hasNotes&&<label className="df property-with-remove">{t('notes')}<textarea value={property(color,'notes','')} disabled={!canWrite} onChange={e=>update(color.id,{notes:e.target.value})} />{canWrite&&<button type="button" aria-label="Notiz löschen" onClick={()=>removeProperty(color,'notes')}><X size={14}/></button>}</label>}
          {canWrite&&choices.length>0&&<div className="add-property-row"><select aria-label="Eigenschaft hinzufügen" value={propertyChoice[color.id]||''} onChange={e=>{const key=e.target.value;setPropertyChoice(current=>({...current,[color.id]:''}));if(key)addProperty(color,key)}}><option value="">+ Eigenschaft hinzufügen…</option>{choices.map(item=><option key={item.key} value={item.key}>{item.label}</option>)}</select></div>}
          {(hasHex||hasCmyk)&&<p className="conversion-note">Vorschau: RGB, sonst CMYK.</p>}
          {conversionErrors[color.id] && <div className="field-error" role="alert">{conversionErrors[color.id]}</div>}
          {errorsById[color.id]?.map((m, i) => <div key={i} className="field-error">{m}</div>)}
        </div>
      })}
      {colors.length === 0 && <div className="empty-state"><h3>{t('noColors')}</h3><p>{t('addFirstColor')}</p></div>}
    </div>
    {canWrite && <button className="add-at-bottom" onClick={add}><Plus size={16} /> {t('addColor')}</button>}
  </div>
}

/* ------------------------------------------------------------- Fonts */

function FontsEditor({ system, canWrite, token, repoId, errorsById, onChange, onError }: { system: DesignSystem; canWrite: boolean; token: string; repoId: string; errorsById: Record<string, string[]>; onChange: (fonts: Font[]) => void; onError: (m: string) => void }) {
  const [uploading, setUploading] = useState(false)
  const [media,setMedia]=useState<DesignVaultMedia[]>([])
  const [mediaLoading,setMediaLoading]=useState(false)
  const [previewText, setPreviewText] = useState('AaBbCc 123')
  const fonts = system.fonts
  const usedFontIds = useMemo(() => new Set(system.paragraphStyles.map(p => property(p,'fontId',''))), [system.paragraphStyles])
  useEffect(()=>{let active=true;setMediaLoading(true);listVaultMedia(repoId,token,'font').then(items=>{if(active)setMedia(items)}).catch(()=>{}).finally(()=>{if(active)setMediaLoading(false)});return()=>{active=false}},[repoId,token])
  function update(id: string, p: Record<string,unknown>) { onChange(setProperties(fonts,id,p)) }
  function remove(id: string) { if (usedFontIds.has(id)) return; onChange(fonts.filter(f => f.id !== id)) }

  async function upload(files: FileList | null) {
    if (!files || files.length === 0) return
    setUploading(true); onError('')
    try {
      const taken = new Set(fonts.map(f => f.id))
      const added: Font[] = []
      for (const file of Array.from(files)) {
        const meta = await uploadFontFile(repoId, token, file)
        const id = uniqueId('font', slug(`${meta.family} ${meta.style}`), taken)
        taken.add(id)
        added.push({ id, type:'font', properties:{ family: meta.family, style: meta.style, postscriptName: meta.postscriptName, file: meta.file, storageRef: meta.storageRef } })
      }
      onChange([...fonts, ...added])
    } catch (reason) { onError(reason instanceof Error ? reason.message : 'Font-Upload fehlgeschlagen.') }
    finally { setUploading(false) }
  }
  function chooseMedia(id:string){const item=media.find(value=>value.id===id);if(!item)return;const base=item.fileName.replace(/\.[^.]+$/,'');const family=base.replace(/[-_ ]*(regular|book|medium|semibold|demibold|bold|black|light|thin|italic|oblique)([-_ ]*(italic|oblique))?$/i,'')||base;const style=/italic|oblique/i.test(base)?'Italic':'Regular';const taken=new Set(fonts.map(f=>f.id));onChange([...fonts,{id:uniqueId('font',slug(`${family} ${style}`),taken),type:'font',properties:{family,style,postscriptName:'',file:item.url,storageRef:item.id}}])}

  return <div>
    <div className="section-heading fonts-heading"><div><h1>{t('sectionsFonts')}</h1><p>{t('fontsCount', { count: fonts.length })}</p></div><input className="font-preview-input" aria-label={t('previewText')} placeholder={t('previewTextPlaceholder')} value={previewText} onChange={event => setPreviewText(event.target.value)} /></div>
    <div className="object-list">
      {fonts.map(font => {const family=property<string>(font,'family',''),fontStyle=property<string>(font,'style',''),file=property<string>(font,'file','');return <div key={font.id} className="object-card" style={cardError(errorsById[font.id])}>
          {file && <style>{`@font-face{font-family:"dv-preview-${cssFontId(font.id)}";src:url("${file.replace(/["\\]/g, '')}");font-style:normal;font-weight:400;font-display:swap;}`}</style>}
          <div className="font-preview" style={file ? { fontFamily: `"dv-preview-${cssFontId(font.id)}", sans-serif` } : undefined} aria-label={`${family} ${fontStyle} preview`}>{previewText || family}</div>
          <div className="record-actions">{canWrite && <button className="icon-button danger delete-record" disabled={usedFontIds.has(font.id)} title={usedFontIds.has(font.id) ? t('usedByStyle') : t('delete')} onClick={() => remove(font.id)} aria-label={t('delete')}><Trash2 size={15} /> <span>{t('delete')}</span></button>}</div>
          <div className="field-row">
            <label className="df">{t('family')} *<input value={family} disabled={!canWrite} onChange={e => update(font.id, { family: e.target.value })} /></label>
          </div>
          <div className="field-row">
            <label className="df">{t('style')} *<input value={fontStyle} disabled={!canWrite} onChange={e => update(font.id, { style: e.target.value })} /></label>
          </div>
          <div className="field-row">
            <label className="df property-with-remove">{t('postscriptName')}<input value={property(font,'postscriptName','')} disabled={!canWrite} onChange={e => update(font.id, { postscriptName: e.target.value })} />{canWrite&&font.properties.postscriptName!==undefined&&<button type="button" aria-label="PostScript-Eigenschaft löschen" onClick={()=>{const p={...font.properties};delete p.postscriptName;onChange(fonts.map(item=>item.id===font.id?{...item,properties:p}:item))}}><X size={14}/></button>}</label>
          </div>
          <div className="font-file-row">
            <span className="font-file">{file ? file.split('/').pop() : '—'}</span>
            {file && <a className="file-link" href={file} download target="_blank" rel="noreferrer"><Download size={14} />{t('fontDownload')}</a>}
            <span className={usedFontIds.has(font.id) ? 'usage-pill used' : 'usage-pill'}>{usedFontIds.has(font.id) ? t('used') : t('unused')}</span>
          </div>
          {errorsById[font.id]?.map((m, i) => <div key={i} className="field-error">{m}</div>)}
        </div>})}
      {fonts.length === 0 && <div className="empty-state"><h3>{t('noFonts')}</h3><p>{t('uploadFontsHint')}</p></div>}
    </div>
    {canWrite && <div className="media-add-actions"><label className="add-at-bottom"><Upload size={16} /> {uploading ? t('uploading') : t('upload')}<input type="file" accept=".otf,.ttf,.woff,.woff2" multiple style={{ display: 'none' }} disabled={uploading} onChange={e => { void upload(e.target.files); e.target.value = '' }} /></label><select aria-label="Font aus Vault-Medien auswählen" disabled={mediaLoading||!media.length} defaultValue="" onChange={e=>{chooseMedia(e.target.value);e.currentTarget.value=''}}><option value="">{mediaLoading?'Medien werden geladen…':media.length?'Vorhandenen Vault-Font hinzufügen…':'Keine Vault-Fonts vorhanden'}</option>{media.map(item=><option key={item.id} value={item.id}>{item.fileName}</option>)}</select></div>}
  </div>
}

function cssFontId(value: string) { return value.replace(/[^a-zA-Z0-9_-]/g, '-') }

/* ------------------------------------------------------------- Paragraph styles */

function ParagraphStylesEditor({ system, canWrite, errorsById, onChange }: { system: DesignSystem; canWrite: boolean; errorsById: Record<string, string[]>; onChange: (styles: ParagraphStyle[]) => void }) {
  const styles = system.paragraphStyles
  const [propertyChoice, setPropertyChoice] = useState<Record<string,string>>({})
  function update(id: string, p: Record<string,unknown>) { onChange(setProperties(styles,id,p)) }
  const paragraphProperties: Array<{key:string;label:string;initial:unknown;kind?:'boolean'|'number'|'select';options?:string[]}> = [
    {key:'fontStyle',label:'Schriftschnitt',initial:'Regular'}, {key:'capitalization',label:'Groß-/Kleinschreibung',initial:'normal',kind:'select',options:['normal','allCaps','smallCaps','titleCase','sentenceCase']},
    {key:'justification',label:'Ausrichtung',initial:'left',kind:'select',options:['left','center','right','justify']}, {key:'tracking',label:'Laufweite',initial:0,kind:'number'},
    {key:'horizontalScale',label:'Horizontale Skalierung (%)',initial:100,kind:'number'}, {key:'verticalScale',label:'Vertikale Skalierung (%)',initial:100,kind:'number'},
    {key:'underline',label:'Unterstrichen',initial:false,kind:'boolean'}, {key:'strikeThru',label:'Durchgestrichen',initial:false,kind:'boolean'},
    {key:'baselineShift',label:'Grundlinienversatz (pt)',initial:0,kind:'number'}, {key:'leftIndent',label:'Einzug links (pt)',initial:0,kind:'number'},
    {key:'rightIndent',label:'Einzug rechts (pt)',initial:0,kind:'number'}, {key:'firstLineIndent',label:'Einzug erste Zeile (pt)',initial:0,kind:'number'},
    {key:'lastLineIndent',label:'Einzug letzte Zeile (pt)',initial:0,kind:'number'}, {key:'spaceBefore',label:'Abstand davor (pt)',initial:0,kind:'number'},
    {key:'spaceAfter',label:'Abstand danach (pt)',initial:0,kind:'number'}, {key:'keepWithNext',label:'Mit folgendem Absatz zusammenhalten',initial:false,kind:'boolean'},
    {key:'keepAllLinesTogether',label:'Alle Zeilen zusammenhalten',initial:false,kind:'boolean'}, {key:'hyphenation',label:'Silbentrennung',initial:true,kind:'boolean'},
    {key:'startParagraph',label:'Absatz beginnen',initial:'anywhere',kind:'select',options:['anywhere','next_column','next_frame','next_page','next_odd_page','next_even_page']},
    {key:'paragraphDirection',label:'Textrichtung',initial:'left_to_right',kind:'select',options:['left_to_right','right_to_left']},
  ]
  function addProperty(style: ParagraphStyle) { const key=propertyChoice[style.id], definition=paragraphProperties.find(item=>item.key===key);if(!definition)return;update(style.id,{[key]:definition.initial});setPropertyChoice(current=>({...current,[style.id]:''})) }
  function add() {
    const taken = new Set(styles.map(s => s.id))
    onChange([...styles, { id: uniqueId('ps', slug('Neues Absatzformat'), taken), type:'paragraphStyle', properties:{ name:'Neues Absatzformat' } }])
  }
  function remove(id: string) { onChange(styles.filter(s => s.id !== id)) }

  return <div>
    <div className="section-heading"><div><h1>{t('sectionsParagraphStyles')}</h1><p>{t('paragraphCount', { count: styles.length })}</p></div></div>
    <div className="object-list">
      {styles.map(style => {const choices=paragraphProperties.filter(item=>style.properties[item.key]===undefined);return <div key={style.id} className="object-card" style={cardError(errorsById[style.id])}>
        <div className="field-row">
          <label className="df">{t('name')} *<input value={property(style,'name','')} disabled={!canWrite} onChange={e => update(style.id, { name: e.target.value })} /></label>
        </div>
        <div className="field-row">
          <label className="df mini">{t('sizePt')}<input type="number" value={property(style,'pointSize',12)} disabled={!canWrite} onChange={e => update(style.id, { pointSize: Number(e.target.value) })} /></label>{canWrite&&style.properties.pointSize!==undefined&&<button className="remove-property" type="button" aria-label="Schriftgröße löschen" onClick={()=>{const p={...style.properties};delete p.pointSize;onChange(styles.map(value=>value.id===style.id?{...value,properties:p}:value))}}><X size={14}/></button>}
        </div>
        <div className="field-row">
          <label className="df mini">{t('leading')}<input value={property(style,'leading','auto')} disabled={!canWrite} onChange={e => update(style.id, { leading: e.target.value==='auto'?'auto':Number(e.target.value) })} /></label>{canWrite&&style.properties.leading!==undefined&&<button className="remove-property" type="button" aria-label="Zeilenabstand löschen" onClick={()=>{const p={...style.properties};delete p.leading;onChange(styles.map(value=>value.id===style.id?{...value,properties:p}:value))}}><X size={14}/></button>}
        </div>
        <div className="field-row">
          <label className="df">{t('fontFamilyCut')}<select value={property(style,'fontId','')} disabled={!canWrite} onChange={e => update(style.id, { fontId: e.target.value || undefined })}><option value="">{t('none')}</option>{Array.from(new Set(system.fonts.map(font => property(font,'family','')))).map(family => <optgroup key={family} label={family}>{system.fonts.filter(font => property(font,'family','') === family).map(font => <option key={font.id} value={font.id}>{property(font,'style','') || property(font,'postscriptName','') || t('style')} ({family})</option>)}</optgroup>)}</select></label>
        </div>
        <div className="field-row">
          <label className="df">{t('color')}<select value={property(style,'colorId','')} disabled={!canWrite} onChange={e => update(style.id, { colorId: e.target.value || undefined })}><option value="">{t('none')}</option>{system.colors.map(c => <option key={c.id} value={c.id}>{property(c,'name',c.id)}</option>)}</select></label>
        </div>
        <div className="field-row">
          <label className="df">{t('basedOn')}<select value={property(style,'basedOnId','')??''} disabled={!canWrite} onChange={e => update(style.id, { basedOnId: e.target.value || undefined })}><option value="">{t('none')}</option>{styles.filter(s => s.id !== style.id).map(s => <option key={s.id} value={s.id}>{property(s,'name',s.id)}</option>)}</select></label>
        </div>
        <div className="field-row">
          <label className="df">{t('nextStyle')}<select value={property(style,'nextStyleId','')??''} disabled={!canWrite} onChange={e => update(style.id, { nextStyleId: e.target.value || undefined })}><option value="">{t('none')}</option>{styles.filter(s => s.id !== style.id).map(s => <option key={s.id} value={s.id}>{property(s,'name',s.id)}</option>)}</select></label>
        </div>
        {paragraphProperties.filter(item=>style.properties[item.key]!==undefined).map(item=><div className="field-row property-editor-row" key={item.key}><label className="df">{item.label}{item.kind==='boolean'?<input type="checkbox" checked={Boolean(style.properties[item.key])} disabled={!canWrite} onChange={e=>update(style.id,{[item.key]:e.target.checked})}/>:item.kind==='select'?<select value={String(style.properties[item.key])} disabled={!canWrite} onChange={e=>update(style.id,{[item.key]:e.target.value})}>{item.options?.map(option=><option key={option} value={option}>{option.replaceAll('_',' ')}</option>)}</select>:<input type={item.kind==='number'?'number':'text'} value={String(style.properties[item.key]??'')} disabled={!canWrite} onChange={e=>update(style.id,{[item.key]:item.kind==='number'?Number(e.target.value):e.target.value})}/>}</label>{canWrite&&<button className="remove-property" type="button" aria-label={`${item.label} löschen`} onClick={()=>{const p={...style.properties};delete p[item.key];onChange(styles.map(value=>value.id===style.id?{...value,properties:p}:value))}}><X size={14}/></button>}</div>)}
        {canWrite&&choices.length>0&&<div className="add-property-row"><select aria-label="Eigenschaft hinzufügen" value={propertyChoice[style.id]||''} onChange={e=>setPropertyChoice(current=>({...current,[style.id]:e.target.value}))}><option value="">Eigenschaft hinzufügen…</option>{choices.map(item=><option key={item.key} value={item.key}>{item.label}</option>)}</select><button className="outline-button" type="button" disabled={!propertyChoice[style.id]} onClick={()=>addProperty(style)}><Plus size={14}/> Hinzufügen</button></div>}
        <div className="record-actions">{canWrite && <button className="icon-button danger delete-record" onClick={() => remove(style.id)} aria-label={t('delete')}><Trash2 size={15} /> <span>{t('delete')}</span></button>}</div>
        {errorsById[style.id]?.map((m, i) => <div key={i} className="field-error">{m}</div>)}
      </div>})}
      {styles.length === 0 && <div className="empty-state"><h3>{t('noParagraphStyles')}</h3><p>{t('addFirstParagraphStyle')}</p></div>}
    </div>
    {canWrite && <button className="add-at-bottom" onClick={add}><Plus size={16} /> {t('addParagraphStyle')}</button>}
  </div>
}

/* ------------------------------------------------------------- Resources */

function ResourcesEditor({ resources, canWrite, token, repoId, onChange, onError }: { resources: Resource[]; canWrite: boolean; token:string; repoId:string; onChange: (resources: Resource[]) => void; onError:(message:string)=>void }) {
  const [media,setMedia]=useState<DesignVaultMedia[]>([]),[busy,setBusy]=useState(false)
  useEffect(()=>{let active=true;listVaultMedia(repoId,token,'resource').then(items=>{if(active)setMedia(items)}).catch(()=>{});return()=>{active=false}},[repoId,token])
  function update(id: string, patch: Record<string,unknown>) { onChange(setProperties(resources,id,patch)) }
  function add() {
    const taken = new Set(resources.map(resource => resource.id))
    onChange([...resources, { id: uniqueId('resource', 'new-resource', taken), type:'resource', properties:{ name:'',type:'link',url:'' } }])
  }
  function remove(id: string) { onChange(resources.filter(resource => resource.id !== id)) }
  function addMedia(item:DesignVaultMedia){const taken=new Set(resources.map(resource=>resource.id));onChange([...resources,{id:uniqueId('resource',slug(item.fileName),taken),type:'resource',properties:{name:item.title||item.fileName,type:item.mimeType.startsWith('image/')?'image':'link',url:item.url,storageRef:item.id}}])}
  async function upload(file:File){setBusy(true);try{const item=await uploadVaultResource(repoId,token,file);setMedia(current=>[item,...current]);addMedia(item)}catch(reason){onError(reason instanceof Error?reason.message:'Upload fehlgeschlagen.')}finally{setBusy(false)}}
  function isHttpUrl(value: string) {
    try { const url = new URL(value); return url.protocol === 'https:' || url.protocol === 'http:' } catch { return false }
  }

  return <div>
    <div className="section-heading"><div><h1>{t('sectionsResources')}</h1><p>{t('resourcesDescription')}</p></div></div>
    <div className="object-list">
      {resources.map(resource => {const name=property<string>(resource,'name',''),kind=property<string>(resource,'type','link'),url=property<string>(resource,'url','');return <article key={resource.id} className="object-card resource-card">
        <div className="resource-fields">
          <label className="df">{t('resourceName')} *<input value={name} disabled={!canWrite} onChange={event => update(resource.id, { name: event.target.value })} /></label>
          <label className="df">{t('resourceType')} *<select value={kind} disabled={!canWrite} onChange={event => update(resource.id, { type: event.target.value })}><option value="link">{t('resourceLink')}</option><option value="image">{t('resourceImage')}</option></select></label>
          <label className="df">{t('resourceUrl')} *<input type="url" value={url} disabled={!canWrite} placeholder="https://…" onChange={event => update(resource.id, { url: event.target.value })} /></label>
          {resource.properties.description!==undefined&&<label className="df property-with-remove">{t('resourceDescription')}<textarea rows={2} value={property(resource,'description','')} disabled={!canWrite} onChange={event => update(resource.id, { description: event.target.value })} />{canWrite&&<button type="button" aria-label="Beschreibung löschen" onClick={()=>update(resource.id,{description:undefined})}><X size={14}/></button>}</label>}
        </div>
        {kind === 'image' && isHttpUrl(url) && <img className="resource-preview" src={url} alt={name || t('resourceImage')} loading="lazy" />}
        {isHttpUrl(url) && <a className="resource-open" href={url} target="_blank" rel="noreferrer"><ExternalLink size={15} />{t('resourceOpen')}</a>}
        <div className="record-actions">{canWrite && <button className="icon-button danger delete-record" type="button" aria-label={t('delete')} onClick={() => remove(resource.id)}><Trash2 size={15} /> <span>{t('delete')}</span></button>}</div>
      </article>})}
      {resources.length === 0 && <div className="empty-state"><h3>{t('resourcesEmpty')}</h3><p>{t('resourcesEmptyDescription')}</p></div>}
    </div>
    {canWrite && <div className="media-add-actions"><button className="add-at-bottom" type="button" onClick={add}><Plus size={16} /> {t('resourceAdd')}</button><label className="add-at-bottom"><Upload size={16}/>{busy?'Wird hochgeladen…':'Datei hochladen'}<input type="file" accept="image/*,.svg,.pdf" hidden disabled={busy} onChange={e=>{const file=e.target.files?.[0];if(file)void upload(file);e.currentTarget.value=''}}/></label><select aria-label="Vorhandene Vault-Ressource auswählen" defaultValue="" onChange={e=>{const item=media.find(value=>value.id===e.target.value);if(item)addMedia(item);e.currentTarget.value=''}}><option value="">Vorhandene Vault-Medien…</option>{media.map(item=><option key={item.id} value={item.id}>{item.fileName}</option>)}</select></div>}
  </div>
}

/* ------------------------------------------------------------- History */

function HistoryView({ repoId, token, canWrite, currentVersion, onRestore, onError }: { repoId: string; token: string; canWrite: boolean; currentVersion: number; onRestore: (v: number) => void; onError: (m: string) => void }) {
  const [versions, setVersions] = useState<VersionMeta[]>([])
  const [loading, setLoading] = useState(true)
  const [viewing, setViewing] = useState<VersionRecord | null>(null)
  const [a, setA] = useState<number | ''>('')
  const [b, setB] = useState<number | ''>('')
  const [diff, setDiff] = useState<Record<string, { added: unknown[]; removed: unknown[]; changed: unknown[] }> | null>(null)

  useEffect(() => {
    let cancelled = false
    setLoading(true)
    getVersions(repoId, token).then(list => { if (!cancelled) setVersions(list) }).catch(r => { if (!cancelled) onError(r instanceof Error ? r.message : 'Fehler') }).finally(() => { if (!cancelled) setLoading(false) })
    return () => { cancelled = true }
  }, [repoId, token, currentVersion, onError])

  async function view(v: number) { try { const record = await getVersion(repoId, token, v); setViewing({ ...record, snapshot: normalize(record.snapshot) }) } catch (r) { onError(r instanceof Error ? r.message : 'Fehler') } }
  async function runCompare() { if (a === '' || b === '') return; try { setDiff((await compareVersions(repoId, token, Number(a), Number(b))).diff) } catch (r) { onError(r instanceof Error ? r.message : 'Fehler') } }

  return <div>
    <div className="section-heading"><div><h1>Versionshistorie</h1><p>{versions.length} Stand/Stände</p></div></div>

    <div className="compare-bar">
      <span>Vergleichen:</span>
      <select value={a} onChange={e => setA(e.target.value ? Number(e.target.value) : '')}><option value="">Stand A</option>{versions.map(v => <option key={v.version} value={v.version}>Stand {v.version}</option>)}</select>
      <select value={b} onChange={e => setB(e.target.value ? Number(e.target.value) : '')}><option value="">Stand B</option>{versions.map(v => <option key={v.version} value={v.version}>Stand {v.version}</option>)}</select>
      <button className="outline-button" disabled={a === '' || b === ''} onClick={() => void runCompare()}>Vergleichen</button>
    </div>
    {diff && <DiffView diff={diff} onClose={() => setDiff(null)} />}

    {loading ? <div className="empty-state"><span className="loader" /></div> : <div className="object-list">
      {versions.map(v => <div key={v.version} className="object-card version-row">
        <div className="version-main"><span className="version-tag">Stand {v.version}</span><span className="version-desc">{v.changeDescription?.split('\n').map((l, i) => <span key={i} className="desc-line">{l}</span>)}</span></div>
        <div className="version-meta">{v.createdAt ? new Date(v.createdAt).toLocaleString() : ''}{v.comment ? ` · „${v.comment}“` : ''}</div>
        <div className="version-actions">
          <button className="outline-button" onClick={() => void view(v.version)}>Ansehen</button>
          {canWrite && <button className="outline-button" onClick={() => onRestore(v.version)}><RotateCcw size={14} /> Wiederherstellen</button>}
        </div>
      </div>)}
      {versions.length === 0 && <div className="empty-state"><h3>Noch keine Stände</h3></div>}
    </div>}

    {viewing && <div className="dialog-backdrop" onMouseDown={e => { if (e.target === e.currentTarget) setViewing(null) }}>
      <section className="action-dialog" role="dialog" aria-modal="true">
        <div className="dialog-heading"><h2>Stand {viewing.version}</h2><button className="icon-button" onClick={() => setViewing(null)} aria-label={t('close')}><X size={17} /></button></div>
        <div className="snapshot-view">
          <h3>Farben ({viewing.snapshot.colors.length})</h3>{viewing.snapshot.colors.map(c => <div key={c.id} className="snap-line"><span className="color-swatch tiny" style={{ background: swatchColor(c) }} /> {property(c,'name',c.id)} — {colorSummary(c)}</div>)}
          <h3>Fonts ({viewing.snapshot.fonts.length})</h3>{viewing.snapshot.fonts.map(f => <div key={f.id} className="snap-line">{property(f,'family','')} {property(f,'style','')}</div>)}
          <h3>Absatzformate ({viewing.snapshot.paragraphStyles.length})</h3>{viewing.snapshot.paragraphStyles.map(s => <div key={s.id} className="snap-line">{property(s,'name',s.id)} — {property(s,'pointSize','—')}/{property(s,'leading','auto')} pt</div>)}
          <h3>{t('sectionsResources')} ({viewing.snapshot.resources.length})</h3>{viewing.snapshot.resources.map(resource => <div key={resource.id} className="snap-line">{property(resource,'name',resource.id)} — {property(resource,'url','')}</div>)}
        </div>
      </section>
    </div>}
  </div>
}

function DiffView({ diff, onClose }: { diff: Record<string, { added: unknown[]; removed: unknown[]; changed: unknown[] }>; onClose: () => void }) {
  const labels: Record<string, string> = { colors: t('colors'), fonts: t('sectionsFonts'), paragraphStyles: t('sectionsParagraphStyles'), resources: t('sectionsResources') }
  const nameOf = (o: unknown) => { const r = o as { name?: string; family?: string; style?: string; id?: string; properties?:Record<string,unknown> }; const p=r.properties||{}; return String(p.name||[p.family,p.style].filter(Boolean).join(' ')||r.name||[r.family,r.style].filter(Boolean).join(' ')||r.id||'?') }
  return <div className="diff-box">
    <div className="diff-head"><strong>Vergleich</strong><button className="icon-button" onClick={onClose} aria-label={t('close')}><X size={14} /></button></div>
    {Object.keys(labels).map(cat => {
      const c = diff[cat]; if (!c) return null
      if (!c.added.length && !c.removed.length && !c.changed.length) return null
      return <div key={cat} className="diff-cat"><h4>{labels[cat]}</h4>
        {c.added.map((o, i) => <div key={`a${i}`} className="diff-line add">+ {nameOf(o)}</div>)}
        {c.removed.map((o, i) => <div key={`r${i}`} className="diff-line del">− {nameOf(o)}</div>)}
        {c.changed.map((o, i) => <div key={`c${i}`} className="diff-line chg">~ {nameOf(o)}</div>)}
      </div>
    })}
  </div>
}

/* ------------------------------------------------------------- helpers */

function clamp(n: number, max = 100): number { return Number.isFinite(n) ? Math.max(0, Math.min(max, n)) : 0 }
function cardError(messages?: string[]) { return messages && messages.length ? { borderColor: 'var(--danger, #c01c28)' } : undefined }
function cmykToCss(value: number[]): string {
  if (!Array.isArray(value) || value.length < 4) return '#ddd'
  const [c, m, y, k] = value.map(v => (Number(v) || 0) / 100)
  const r = Math.round(255 * (1 - c) * (1 - k)), g = Math.round(255 * (1 - m) * (1 - k)), b = Math.round(255 * (1 - y) * (1 - k))
  return `rgb(${r}, ${g}, ${b})`
}
/** Display-only preview colour (never stored): prefer RGB, then CMYK. */
function swatchColor(color: Color): string {
  const hex = parseHex(property(color,'hex',''))
  if (hex) return `rgb(${hex.join(', ')})`
  const cmyk=property(color,'cmyk',[] as number[])
  if (Array.isArray(cmyk)&&cmyk.length===4) return cmykToCss(cmyk)
  return '#ddd'
}
function colorSummary(color: Color): string {
  const parts: string[] = []
  const hex=property(color,'hex',''),cmyk=property(color,'cmyk',[] as number[]),pantone=property(color,'pantone',''),ral=property(color,'ral','')
  if (parseHex(hex)) parts.push(`RGB ${hex}`)
  if (Array.isArray(cmyk)&&cmyk.length===4) parts.push(`CMYK ${cmyk.join(' ')}`)
  if (pantone) parts.push(`Pantone ${pantone}`)
  if (ral) parts.push(ral)
  return parts.join(' · ') || '—'
}
