import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react'
import { ArrowUpRight, Check, ChevronDown, Download, FileCode2, Layers3, Moon, Plus, Search, Shapes, Sun, Upload, X } from 'lucide-react'
import { ApiError, createBranch, exportBranch, getAttributeSchema, getBranchObjects, getBranches, openSession, saveObjects, uploadImport, type Branch } from './api/client'
import type { AttributeDefinition, AttributeSchema, DesignObject, ObjectDefinition, Permission, Repository } from './types'
import { setLocale, t, type Language } from './i18n/messages'

const sections = [
  { type: 'color', key: 'colors' as const, icon: Shapes },
  { type: 'typography', key: 'typography' as const, icon: FileCode2 },
  { type: 'fontAsset', key: 'fontAssets' as const, icon: FileCode2 },
]

export default function App() {
  const [repository, setRepository] = useState<Repository | null>(null)
  const [permission, setPermission] = useState<Permission>('read')
  const [token, setToken] = useState('')
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)
  const [dark, setDark] = useState(() => window.localStorage.getItem('designvault-theme') === 'dark')
  const [language, setLanguage] = useState<Language>(() => {
    const stored = window.localStorage.getItem('designvault-language') === 'de' ? 'de' : 'en'
    setLocale(stored)
    return stored
  })

  function changeLanguage(next: Language) {
    setLocale(next)
    setLanguage(next)
    window.localStorage.setItem('designvault-language', next)
  }

  useEffect(() => {
    document.documentElement.dataset.theme = dark ? 'dark' : 'light'
    window.localStorage.setItem('designvault-theme', dark ? 'dark' : 'light')
  }, [dark])

  useEffect(() => { document.documentElement.lang = language }, [language])

  async function submit(event: FormEvent) {
    event.preventDefault()
    setError('')
    setLoading(true)
    try {
      const result = await openSession(token.trim())
      setRepository(result.repository)
      setPermission(result.permission)
    } catch (reason) {
      if (reason instanceof ApiError && reason.code === 'repository_archived') setError(t('repositoryArchived'))
      else if (reason instanceof ApiError && reason.status === 401) setError(t('invalidToken'))
      else if (reason instanceof ApiError && reason.status === 403) setError(t('noPermission'))
      else setError(reason instanceof Error ? reason.message : t('openFailed'))
    } finally { setLoading(false) }
  }

  if (repository) return <RepositoryView repository={repository} permission={permission} token={token.trim()} dark={dark} toggleTheme={() => setDark(v => !v)} language={language} onLanguageChange={changeLanguage} onClose={() => { setRepository(null); setToken('') }} />

  return <main className="entry-shell">
    <nav className="topbar"><span className="brand">DesignVault</span><div className="topbar-controls"><LanguageSelect language={language} onChange={changeLanguage} /><ThemeButton dark={dark} toggle={() => setDark(v => !v)} /></div></nav>
    <section className="entry-content">
      <div className="eyebrow"><span className="eyebrow-line" /> {t('entryTagline')}</div>
      <h1>{t('heroLineOne')}<br />{t('heroLineTwo')}</h1>
      <p className="lead">{t('lead')}</p>
      <form className="open-card" onSubmit={submit}>
        <div className="field-group"><label htmlFor="access-token">{t('accessToken')}</label><div className="input-wrap"><input autoFocus id="access-token" type="password" autoComplete="current-password" spellCheck={false} placeholder={t('tokenPlaceholder')} value={token} onChange={e => setToken(e.target.value)} /></div><div className="field-hint">{t('tokenHint')}</div></div>
        {error && <ErrorBanner message={error} onDismiss={() => setError('')} />}
        <button className="primary-button" type="submit" disabled={loading}><span>{loading ? t('connecting') : t('openRepository')}</span><ArrowUpRight size={17} /></button>
      </form>
    </section>
  </main>
}

function ThemeButton({ dark, toggle }: { dark: boolean; toggle: () => void }) {
  return <button className="icon-button" onClick={toggle} aria-label={dark ? t('switchLight') : t('switchDark')} title={dark ? t('switchLight') : t('switchDark')}>{dark ? <Sun size={16} /> : <Moon size={16} />}</button>
}

function LanguageSelect({ language, onChange }: { language: Language; onChange: (language: Language) => void }) {
  return <label className="language-select"><span className="sr-only">{t('language')}</span><select value={language} onChange={event => onChange(event.target.value as Language)} aria-label={t('language')}><option value="en">EN</option><option value="de">DE</option></select></label>
}

function ErrorBanner({ message, onDismiss }: { message: string; onDismiss: () => void }) {
  return <div className="error-banner" role="alert"><span className="error-icon">!</span><span>{message}</span><button type="button" className="dismiss-error" onClick={onDismiss} aria-label={t('close')}><X size={14} /></button></div>
}

function RepositoryView({ repository, permission, token, dark, toggleTheme, language, onLanguageChange, onClose }: { repository: Repository; permission: Permission; token: string; dark: boolean; toggleTheme: () => void; language: Language; onLanguageChange: (language: Language) => void; onClose: () => void }) {
  const [activeType, setActiveType] = useState('overview')
  const [objects, setObjects] = useState<DesignObject[]>([])
  const [attributeSchema, setAttributeSchema] = useState<AttributeSchema>({})
  const [branches, setBranches] = useState<Branch[]>([])
  const [activeBranch, setActiveBranch] = useState('main')
  const [version, setVersion] = useState('0.1')
  const [selectedObject, setSelectedObject] = useState('')
  const [query, setQuery] = useState('')
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [dialog, setDialog] = useState<'create' | 'import' | 'branch' | null>(null)
  const [editingObjectId, setEditingObjectId] = useState('')
  const [objectName, setObjectName] = useState('')
  const [objectValue, setObjectValue] = useState('')
  const [cmyk, setCmyk] = useState(['', '', '', ''])
  const [ral, setRal] = useState('')
  const [pantone, setPantone] = useState('')
  const [importFormat, setImportFormat] = useState<'css' | 'markdown' | 'font' | 'idml'>('css')
  const [importText, setImportText] = useState('')
  const [importFile, setImportFile] = useState<File | null>(null)
  const [branchName, setBranchName] = useState('')
  const grouped = useMemo(() => Object.fromEntries(sections.map(section => [section.type, objects.filter(object => normalizeType(object.type) === section.type || (section.type === 'fontAsset' && object.type === 'asset' && ['otf', 'ttf', 'woff', 'woff2'].includes(String(object.format || '').toLowerCase())))])), [objects])
  const current = sections.find(section => section.type === activeType)
  const visibleObjects = (grouped[activeType] || []).filter(object => JSON.stringify(object).toLowerCase().includes(query.toLowerCase()))
  const visibleObjectIds = visibleObjects.map(object => object.id).join('|')

  useEffect(() => {
    let cancelled = false
    setLoading(true)
    async function loadBranch() {
      try {
        const branchList = await getBranches(repository.id, token)
        if (cancelled) return
        setBranches(branchList)
        const branch = branchList.some(item => item.name === activeBranch) ? activeBranch : branchList[0]?.name || 'main'
        if (branch !== activeBranch) setActiveBranch(branch)
        const snapshot = await getBranchObjects(repository.id, token, branch)
        if (cancelled) return
        const schema = await getAttributeSchema(repository.id, token)
        if (cancelled) return
        setAttributeSchema(schema)
        setObjects(snapshot.objects); setVersion(snapshot.version); setError('')
      } catch (reason) {
        if (!cancelled) setError(reason instanceof Error ? reason.message : t('loadError'))
      } finally {
        if (!cancelled) setLoading(false)
      }
    }
    void loadBranch()
    return () => { cancelled = true }
  }, [repository.id, token, activeBranch])

  useEffect(() => {
    if (activeType === 'overview') return
    const observer = new IntersectionObserver(entries => {
      const best = entries.filter(entry => entry.isIntersecting).sort((a, b) => b.intersectionRatio - a.intersectionRatio)[0]
      if (best) setSelectedObject(best.target.id)
    }, { rootMargin: '-20% 0px -65% 0px', threshold: [0, .25, .6] })
    document.querySelectorAll('[data-object-card]').forEach(card => observer.observe(card))
    return () => observer.disconnect()
  }, [activeType, visibleObjectIds])

  function goToObject(object: DesignObject) {
    setSelectedObject(object.id)
    document.getElementById(object.id)?.scrollIntoView({ behavior: 'smooth', block: 'start' })
  }

  const objectType = activeType === 'overview' ? 'color' : activeType
  const typeName = sections.find(section => section.type === objectType)?.key || 'colors'
  const typeLabel = t(typeName).replace(/s$/, '')

  async function updateAttribute(object: DesignObject, definition: AttributeDefinition, raw: unknown) {
    const key = definition.key
    let value: unknown = raw
    if (definition.type === 'number' && raw !== '') value = Number(raw)
    if (definition.type === 'cmyk' && Array.isArray(raw)) value = { c: Number(raw[0]), m: Number(raw[1]), y: Number(raw[2]), k: Number(raw[3]) }
    if (key === 'name' && typeof value === 'string' && !value.trim()) { setError('Name is required.'); return }
    if (definition.required && (value === '' || value == null)) { setError(`${definition.label} is required.`); return }
    if (definition.type === 'hex' && typeof value === 'string' && !/^#(?:[0-9a-f]{3}|[0-9a-f]{6})$/i.test(value)) { setError('Enter a valid HEX color (for example #00FF00).'); return }
    if (definition.type === 'number' && value !== '' && (!Number.isFinite(Number(value)) || (definition.validation?.min != null && Number(value) < definition.validation.min) || (definition.validation?.max != null && Number(value) > definition.validation.max))) { setError(`${definition.label} must be a valid number${definition.validation?.min != null || definition.validation?.max != null ? ` between ${definition.validation.min ?? '−∞'} and ${definition.validation.max ?? '∞'}` : ''}.`); return }
    if (definition.validation?.pattern && typeof value === 'string') {
      try { if (!new RegExp(definition.validation.pattern).test(value)) { setError(`${definition.label} has an invalid format.`); return } } catch { setError(`The validation pattern for ${definition.label} is invalid.`); return }
    }
    if (definition.type === 'cmyk') {
      const channels = Array.isArray(raw) ? raw : readCmyk(raw)
      if (channels.length !== 4 || channels.some(channel => channel === '' || !Number.isFinite(Number(channel)) || Number(channel) < 0 || Number(channel) > 100)) { setError('CMYK requires four numbers from 0 to 100.'); return }
      value = Object.fromEntries(['c', 'm', 'y', 'k'].map((channel, index) => [channel, Number(channels[index])]))
    }
    const next: DesignObject = { ...object }
    if (key === 'name') next.name = String(value).trim()
    else if (key === 'rgb') { if (Object.prototype.hasOwnProperty.call(object, 'rgb')) next.rgb = String(value).toUpperCase(); else next.value = String(value).toUpperCase() }
    else next[key] = value
    setSaving(true); setError('')
    try {
      const saved = await saveObjects(repository.id, token, activeBranch, [next])
      setObjects(saved.objects); setVersion(saved.version)
      setNotice(`${definition.label} saved · ${saved.version}`)
    } catch (reason) { setError(reason instanceof Error ? reason.message : t('saveError')) }
    finally { setSaving(false) }
  }

  async function submitObject(event: FormEvent) {
    event.preventDefault()
    const hasColorValue = objectValue.trim() || cmyk.some(value => value.trim() !== '') || ral.trim() || pantone.trim()
    if (!objectName.trim() || (objectType === 'color' ? !hasColorValue : !objectValue.trim())) { setError(t('invalidObject')); return }
    setSaving(true); setError('')
    try {
      const existing = objects.find(object => object.id === editingObjectId)
      const nextObject: DesignObject = { ...existing, id: editingObjectId || crypto.randomUUID(), type: objectType, name: objectName.trim(), value: objectValue.trim() }
      if (objectType === 'color') {
        if (cmyk.some(value => value.trim() !== '')) nextObject.cmyk = Object.fromEntries(['c', 'm', 'y', 'k'].map((key, index) => [key, cmyk[index] === '' ? 0 : Number(cmyk[index])]))
        else delete nextObject.cmyk
        if (ral.trim()) nextObject.ral = ral.trim()
        else delete nextObject.ral
        if (pantone.trim()) nextObject.pantone = pantone.trim()
        else delete nextObject.pantone
      }
      const saved = await saveObjects(repository.id, token, activeBranch, [nextObject])
      setObjects(saved.objects); setVersion(saved.version); setActiveType(objectType); setNotice(t(editingObjectId ? 'objectUpdated' : 'objectCreated', { type: typeLabel })); setDialog(null); resetObjectForm()
    } catch (reason) { setError(reason instanceof Error ? reason.message : t('saveError')) }
    finally { setSaving(false) }
  }

  function openCreateDialog() {
    setError('')
    setEditingObjectId('')
    if (objectType === 'fontAsset') { setImportFormat('font'); setImportFile(null); setDialog('import'); return }
    setObjectName(objectType === 'color' ? 'Color' : '')
    setObjectValue(objectType === 'color' ? '#a85f7d' : '')
    setCmyk(['', '', '', '']); setRal(''); setPantone('')
    setDialog('create')
  }

  function resetObjectForm() {
    setEditingObjectId(''); setObjectName(''); setObjectValue('')
    setCmyk(['', '', '', '']); setRal(''); setPantone('')
  }

  async function submitImport(event: FormEvent) {
    event.preventDefault(); setSaving(true); setError('')
    try {
      let imported: DesignObject[]
      if (importFormat === 'font' || importFormat === 'idml') {
        if (!importFile) throw new Error(t('selectFile'))
        if (importFile.size > 15 * 1024 * 1024) throw new Error(t('fileTooLargeHint'))
        const result = await uploadImport(repository.id, token, activeBranch, importFormat, importFile)
        setObjects(result.objects); setVersion(result.version); setActiveType(importFormat === 'idml' ? 'typography' : 'fontAsset'); setNotice(t('importSuccess', { count: result.imported }))
        setDialog(null); setImportFile(null); return
      }
      if (importFile && importFile.size > 15 * 1024 * 1024) throw new Error(t('fileTooLargeHint'))
      const text = importFile ? await importFile.text() : importText
      imported = parsePalette(text, importFormat)
      if (!imported.length) throw new Error(t('noColorsFound'))
      const result = await saveObjects(repository.id, token, activeBranch, imported)
      setObjects(result.objects); setVersion(result.version); setActiveType('color'); setNotice(t('importSuccess', { count: imported.length })); setDialog(null); setImportText(''); setImportFile(null)
    } catch (reason) { setError(reason instanceof Error ? reason.message : t('importFailed')) }
    finally { setSaving(false) }
  }

  async function submitBranch(event: FormEvent) {
    event.preventDefault(); setSaving(true); setError('')
    try {
      const created = await createBranch(repository.id, token, branchName.trim(), activeBranch)
      setBranches(current => [...current, created]); setActiveBranch(created.name); setNotice(t('branchCreated', { branch: created.name })); setBranchName(''); setDialog(null)
    } catch (reason) { setError(reason instanceof Error ? reason.message : t('branchError')) }
    finally { setSaving(false) }
  }

  async function downloadExport(format: 'json' | 'css' = 'json') {
    setError('')
    try {
      const result = await exportBranch(repository.id, token, activeBranch, format)
      const href = URL.createObjectURL(result.blob)
      const anchor = document.createElement('a'); anchor.href = href; anchor.download = `designvault-${activeBranch.replace(/[^a-z0-9._-]/gi, '-')}.${format}`; anchor.click(); window.setTimeout(() => URL.revokeObjectURL(href), 1000)
      setNotice(t('exported', { branch: activeBranch, version: result.version || version }))
    } catch (reason) { setError(reason instanceof Error ? reason.message : t('exportError')) }
  }

  return <div className="workspace">
    <aside className="sidebar"><button className="brand brand-plain" onClick={onClose}>DesignVault</button>
      <div className="side-label">{t('workspace')}</div><nav className="side-nav" aria-label={t('workspace')}>
        <button className={`side-link overview-link ${activeType === 'overview' ? 'selected' : ''}`} onClick={() => setActiveType('overview')}><Layers3 size={16} /><span>{t('overview')}</span></button>
        {sections.map(section => <button key={section.type} className={`side-link ${activeType === section.type ? 'selected' : ''}`} onClick={() => { setActiveType(section.type); setQuery(''); setSelectedObject('') }}><section.icon size={16} /><span>{t(section.key)}</span><span className="nav-count">{grouped[section.type]?.length || 0}</span></button>)}
      </nav>
      {current && <div className="object-sitemap"><div className="sitemap-title">{t(current.key)} <span>{grouped[activeType]?.length || 0}</span></div><label className="sitemap-search"><Search size={13} /><input aria-label={t('searchLabel')} placeholder={t('search')} value={query} onChange={event => setQuery(event.target.value)} /></label><div className="sitemap-list">{visibleObjects.map((object, index) => <button key={object.id} className={`sitemap-item ${selectedObject === object.id ? 'current' : ''}`} onClick={() => goToObject(object)} title={object.name}><span className="sitemap-index">{String(index + 1).padStart(2, '0')}</span><span>{object.name}</span></button>)}{visibleObjects.length === 0 && <div className="sitemap-empty">{query ? t('noResults') : t('emptyDescription')}</div>}</div></div>}
    </aside>
    <main className="repo-main"><header className="repo-topbar"><div className="repo-topbar-title">{repository.name}</div><div className="repo-actions"><label className="branch-select"><span>{t('branchLabel')}</span><select value={activeBranch} onChange={event => setActiveBranch(event.target.value)} aria-label={t('branch')}>{branches.map(branch => <option key={branch.name} value={branch.name}>{branch.name}</option>)}</select></label><span className="version-tag">{version}</span><button className="icon-button" onClick={() => { setError(''); setBranchName(''); setDialog('branch') }} aria-label={t('newBranch')} title={t('newBranch')} disabled={permission !== 'write'}><Plus size={16} /></button><span className={permission === 'write' ? 'access-pill write' : 'access-pill'}><span />{permission === 'write' ? t('readWrite') : t('readOnly')}</span><LanguageSelect language={language} onChange={onLanguageChange} /><ThemeButton dark={dark} toggle={toggleTheme} /></div></header>
      <section className="repo-content">
        <div className="repo-toolbar"><div className="toolbar-heading"><span className="toolbar-version">{t('version')} {version}</span><span className="toolbar-branch">{t('branch')}: {activeBranch}</span></div><div className="toolbar-actions"><button className="primary-small" onClick={openCreateDialog} disabled={permission !== 'write'}><Plus size={16} /> {t('addImport')}</button><details className="export-menu"><summary className="outline-button export-trigger"><Download size={16} /> {t('export')} <ChevronDown size={14} /></summary><div className="export-options"><button type="button" onClick={event => { event.currentTarget.closest('details')?.removeAttribute('open'); void downloadExport('json') }}>{t('json')}</button><button type="button" onClick={event => { event.currentTarget.closest('details')?.removeAttribute('open'); void downloadExport('css') }}>{t('exportCss')}</button></div></details></div></div>
        {error && <ErrorBanner message={error} onDismiss={() => setError('')} />}{notice && <div className="success-banner" role="status"><Check size={16} />{notice}<button aria-label={t('close')} onClick={() => setNotice('')}><X size={14} /></button></div>}
        {activeType === 'overview' ? <><div className="section-heading"><div><h1>{t('overview')}</h1><p>{repository.description || t('foundationDescription')}</p></div></div><div className="empty-grid">{sections.map(section => <button key={section.type} className="empty-card category-card" onClick={() => setActiveType(section.type)}><span className="tile-icon"><section.icon size={18} /></span><span className="tile-kicker">{t('workspace').toUpperCase()}</span><h3>{t(section.key)}</h3><p>{t('count', { count: grouped[section.type]?.length || 0 })}</p><span className="tile-bottom">{t('allItems')} <ArrowUpRight size={14} /></span></button>)}</div></> : <>
          <div className="section-heading"><div><h1>{t(current!.key)}</h1><p>{t('count', { count: visibleObjects.length })}</p></div><div className="section-tools"><label className="content-search"><Search size={16} /><input aria-label={t('searchLabel')} placeholder={t('search')} value={query} onChange={event => setQuery(event.target.value)} /></label></div></div>
          {loading ? <div className="empty-state"><span className="loader" /><p>{t('connecting')}</p></div> : visibleObjects.length ? <div className="object-list">{visibleObjects.map((object, index) => <ObjectAttributeCard key={object.id} object={object} index={index} schema={attributeSchema} canEdit={permission === 'write' && !saving} onSave={definition => value => updateAttribute(object, definition, value)} />)}</div> : <div className="empty-state"><span className="tile-icon"><Shapes size={19} /></span><h3>{query ? t('noResults') : t('emptyTitle')}</h3><p>{loading ? '' : t('emptyDescription')}</p></div>}
          {!loading && permission === 'write' && <button className="add-at-bottom" onClick={openCreateDialog}><Plus size={16} /> {t('addObject', { type: typeLabel })}</button>}
        </>}
      </section>      {dialog && <div className="dialog-backdrop" role="presentation" onMouseDown={event => { if (event.target === event.currentTarget) setDialog(null) }}><section className="action-dialog" role="dialog" aria-modal="true" aria-labelledby="dialog-title"><div className="dialog-heading"><div><span className="eyebrow">{t('branch')}: {activeBranch}</span><h2 id="dialog-title">{dialog === 'create' ? t(editingObjectId ? 'editObject' : 'createObject') : dialog === 'import' ? t('importTitle') : t('newBranch')}</h2></div><button className="icon-button" onClick={() => setDialog(null)} aria-label={t('close')}><X size={17} /></button></div>{error && <ErrorBanner message={error} onDismiss={() => setError('')} />}
        {dialog === 'create' && <form onSubmit={submitObject} className="object-form"><label className="dialog-label">{t('type')}<select value={objectType} disabled={Boolean(editingObjectId)} onChange={event => { const nextType = event.target.value; setActiveType(nextType); setObjectName(nextType === 'color' ? 'Color' : ''); setObjectValue(nextType === 'color' ? '#a85f7d' : ''); setCmyk(['', '', '', '']); setRal(''); setPantone('') }}>{sections.map(section => <option value={section.type} key={section.type}>{t(section.key).replace(/s$/, '')}</option>)}</select></label><label className="dialog-label">{t('name')}<input autoFocus value={objectName} onChange={event => setObjectName(event.target.value)} /></label><label className="dialog-label">{objectType === 'color' ? t('hexRgb') : t('value')}<input value={objectValue} onChange={event => setObjectValue(event.target.value)} placeholder={objectType === 'color' ? t('colorValueHint') : ''} /></label>
          {objectType === 'color' && <fieldset className="color-formats"><legend>{t('colorReferences')}</legend><div className="cmyk-heading">{t('cmyk')}</div><div className="cmyk-inputs">{(['C', 'M', 'Y', 'K'] as const).map((channel, index) => <label key={channel}>{channel}<input aria-label={`${channel} (%)`} type="number" min="0" max="100" step="1" value={cmyk[index]} onChange={event => setCmyk(values => values.map((value, item) => item === index ? event.target.value : value))} placeholder="0" /></label>)}</div><label className="dialog-label">{t('ral')}<input value={ral} onChange={event => setRal(event.target.value)} placeholder="e.g. RAL 3020" /></label><label className="dialog-label">{t('pantone')}<input value={pantone} onChange={event => setPantone(event.target.value)} placeholder="e.g. 18-1750 TCX" /></label></fieldset>}
          <DialogActions saving={saving} submitLabel={editingObjectId ? t('saveChanges') : t('create')} onCancel={() => { setDialog(null); resetObjectForm() }} /></form>}
        {dialog === 'import' && <form onSubmit={submitImport}><label className="dialog-label">{t('importFormat')}<select value={importFormat} onChange={event => { setImportFormat(event.target.value as typeof importFormat); setImportFile(null) }}><option value="css">{t('css')}</option><option value="markdown">{t('markdown')}</option><option value="font">{t('font')}</option><option value="idml">{t('idml')}</option></select></label>{(importFormat === 'font' || importFormat === 'idml') ? <label className="file-drop"><Upload size={18} />{t('chooseFile')}<input type="file" accept={importFormat === 'font' ? '.woff,.woff2,.ttf,.otf' : '.idml'} onChange={event => setImportFile(event.target.files?.[0] || null)} /><small>{importFile?.name || t('fileTooLargeHint')}</small></label> : <><label className="file-drop"><Upload size={16} />{t('chooseFile')}<input type="file" accept={importFormat === 'css' ? '.css,text/css' : '.md,.markdown,text/markdown'} onChange={event => { const file = event.target.files?.[0]; setImportFile(file || null); if (file) file.text().then(setImportText).catch(() => setError(t('importError'))) }} /><small>{importFile?.name || t('pasteText')}</small></label><textarea className="import-text" value={importText} onChange={event => { setImportText(event.target.value); setImportFile(null) }} placeholder={importFormat === 'markdown' ? t('markdownHint') : t('pasteText')} /></>}<DialogActions saving={saving} submitLabel={t('importAction')} onCancel={() => setDialog(null)} /></form>}
        {dialog === 'branch' && <form onSubmit={submitBranch}><label className="dialog-label">{t('branchName')}<input autoFocus value={branchName} onChange={event => setBranchName(event.target.value)} placeholder={t('createBranchFrom', { branch: activeBranch })} /></label><DialogActions saving={saving} submitLabel={t('createBranch')} onCancel={() => setDialog(null)} /></form>}
        <button type="button" className="dialog-secondary" onClick={() => { setDialog(dialog === 'create' ? 'import' : 'create'); setError('') }}>{dialog === 'create' ? t('importFile') : t('createObject')}</button>
      </section></div>}
    </main>
  </div>
}

function ObjectAttributeCard({ object, index, schema, canEdit, onSave }: { object: DesignObject; index: number; schema: AttributeSchema; canEdit: boolean; onSave: (definition: AttributeDefinition) => (value: unknown) => void }) {
  const type = normalizeType(object.type)
  const objectDefinition = schema[type]
  const configured = objectDefinition?.attributes || [
    { key: 'name', label: 'Name', type: 'text', required: true, editable: true, copyable: true },
    ...(Object.prototype.hasOwnProperty.call(object, 'value') ? [{ key: 'value', label: 'Value', type: inferAttributeType(object.value), editable: true, copyable: true }] : []),
  ]
  const definitions = [...configured]
  const known = new Set(definitions.map(item => item.key))
  for (const key of Object.keys(object)) {
    if (['id', 'type', 'name', 'value', 'ralCode', 'pantoneCode', ...known].includes(key) || known.has(key)) continue
    definitions.push({ key, label: key.replace(/([A-Z])/g, ' $1').replace(/^./, letter => letter.toUpperCase()), type: inferAttributeType(object[key]), editable: true, copyable: true })
  }
  const hero = objectDefinition?.presentation?.hero
  const heroDefinition = hero ? definitions.find(item => item.key === hero.key) : undefined
  const titleDefinition = hero?.titleKey ? definitions.find(item => item.key === hero.titleKey) : undefined
  const heroValue = hero?.valueKey ? readAttributeValue(object, hero.valueKey) : heroDefinition ? readAttributeValue(object, heroDefinition.key) : ''
  const color = hero?.appearance === 'color' && typeof heroValue === 'string' ? heroValue : ''
  const heroTitle = hero?.titleKey ? readAttributeValue(object, hero.titleKey) : ''
  const hiddenKeys = new Set([hero?.key, hero?.titleKey].filter((key): key is string => Boolean(key)))
  return <article className={`object-card attribute-card ${type === 'color' ? 'color-card' : ''}`} id={object.id} data-object-card>
    <div className="object-index">{String(index + 1).padStart(2, '0')}</div>
    {hero && <ObjectHero config={hero} titleDefinition={titleDefinition} valueDefinition={heroDefinition} titleValue={heroTitle} value={heroValue} color={color} canEdit={canEdit} onSave={onSave} />}
    <div className="attribute-grid">{definitions.filter(definition => !hiddenKeys.has(definition.key)).map(definition => {
      const value = readAttributeValue(object, definition.key)
      return <InlineAttribute key={definition.key} definition={definition} value={value} editable={canEdit && definition.editable !== false} onSave={onSave(definition)} />
    })}</div>
  </article>
}

function ObjectHero({ config, titleDefinition, valueDefinition, titleValue, value, color, canEdit, onSave }: { config: NonNullable<NonNullable<ObjectDefinition['presentation']>['hero']>; titleDefinition?: AttributeDefinition; valueDefinition?: AttributeDefinition; titleValue: unknown; value: unknown; color: string; canEdit: boolean; onSave: (definition: AttributeDefinition) => (value: unknown) => void }) {
  const picker = useRef<HTMLInputElement>(null)
  const isColor = config.appearance === 'color'
  const validColor = /^#(?:[0-9a-f]{3}|[0-9a-f]{6})$/i.test(color)
  const foreground = validColor && colorContrast(color) > 0.42 ? '#17121b' : '#fff'
  const titleText = titleValue == null || titleValue === '' ? 'Add name' : String(titleValue)
  const valueText = value == null || value === '' ? (isColor ? 'Add color' : 'Add value') : String(value)
  const heroValueDefinition = valueDefinition || { key: config.valueKey || config.key, label: 'Value', type: 'text', editable: true, copyable: true } as AttributeDefinition
  const heroTitleDefinition = titleDefinition || { key: config.titleKey || 'name', label: 'Name', type: 'text', editable: true, copyable: true } as AttributeDefinition
  return <div className={`object-hero ${isColor ? 'object-hero-color' : `object-hero-${config.appearance || 'text'}`}`} style={isColor && validColor ? { backgroundColor: color, color: foreground } : undefined} onClick={() => { if (isColor && canEdit) picker.current?.click() }}>
    {isColor && <input ref={picker} className="hero-color-picker" type="color" aria-label="Choose color" value={/^#[0-9a-f]{6}$/i.test(color) ? color : '#888888'} disabled={!canEdit} onChange={event => onSave(heroValueDefinition)(event.target.value.toUpperCase())} />}
    {config.appearance === 'asset' && typeof value === 'string' && /^https?:\/\//i.test(value) && <img className="hero-asset-image" src={value} alt="" />}
    <InlineAttribute definition={heroTitleDefinition} value={titleValue} editable={canEdit && heroTitleDefinition.editable !== false} onSave={onSave(heroTitleDefinition)} heroPart="title" placeholder={titleText} />
    <InlineAttribute definition={heroValueDefinition} value={value} editable={canEdit && heroValueDefinition.editable !== false} onSave={onSave(heroValueDefinition)} heroPart="value" placeholder={valueText} />
  </div>
}

function colorContrast(hex: string): number {
  const raw = hex.slice(1)
  const full = raw.length === 3 ? raw.split('').map(character => character + character).join('') : raw
  if (!/^[0-9a-f]{6}$/i.test(full)) return 0
  const channels = [0, 2, 4].map(index => parseInt(full.slice(index, index + 2), 16) / 255).map(channel => channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4)
  return channels[0] * 0.2126 + channels[1] * 0.7152 + channels[2] * 0.0722
}

function readAttributeValue(object: DesignObject, key: string): unknown {
  if (key === 'name') return object.name
  if (key === 'rgb') return object.rgb ?? object.value ?? ''
  if (key === 'ral') return object.ral ?? object.ralCode ?? ''
  if (key === 'pantone') return object.pantone ?? object.pantoneCode ?? ''
  return object[key] ?? ''
}

function inferAttributeType(value: unknown): string {
  if (typeof value === 'boolean') return 'boolean'
  if (typeof value === 'number') return 'number'
  if (value && typeof value === 'object' && ('c' in value || Array.isArray(value))) return 'cmyk'
  return 'text'
}

function displayAttributeValue(definition: AttributeDefinition, value: unknown): string {
  if (definition.type === 'boolean') return value ? 'True' : 'False'
  if (definition.type === 'cmyk') return readCmyk(value).map(channel => channel === '' ? '–' : channel).join(' / ')
  if (Array.isArray(value)) return value.join(', ')
  if (value && typeof value === 'object') return JSON.stringify(value)
  return value == null || value === '' ? '–' : String(value)
}

function InlineAttribute({ definition, value, editable, onSave, heroPart, placeholder }: { definition: AttributeDefinition; value: unknown; editable: boolean; onSave: (value: unknown) => void; heroPart?: 'title' | 'value'; placeholder?: string }) {
  const [editing, setEditing] = useState(false)
  const [draft, setDraft] = useState(value)
  const [copied, setCopied] = useState(false)
  useEffect(() => { if (!editing) setDraft(value) }, [value, editing])
  const commit = () => { onSave(draft); setEditing(false) }
  const cancel = () => { setDraft(value); setEditing(false) }
  async function copyValue() {
    const text = displayAttributeValue(definition, value)
    if (!definition.copyable || text === '–' || !navigator.clipboard) return
    try { await navigator.clipboard.writeText(text); setCopied(true); window.setTimeout(() => setCopied(false), 1100) } catch { setCopied(false) }
  }
  const start = () => { if (editable && definition.editable !== false) { setDraft(value); setEditing(true) } }
  const keyDown = (event: React.KeyboardEvent) => { if (event.key === 'Escape') { event.preventDefault(); cancel() } else if (event.key === 'Enter' && definition.type !== 'textarea' && definition.type !== 'cmyk') { event.preventDefault(); commit() } }
  return <div className={`attribute-field ${definition.key === 'name' ? 'attribute-name' : ''} ${definition.layout ? `attribute-layout-${definition.layout}` : ''} ${heroPart ? `hero-attribute hero-attribute-${heroPart}` : ''}`} onClick={heroPart ? event => event.stopPropagation() : undefined}>
    {!heroPart && <div className="attribute-label" onDoubleClick={() => void copyValue()} title={definition.copyable ? 'Double-click to copy value' : undefined}>{definition.label}{copied && <span className="copied-note">Copied</span>}</div>}
    {editing ? <div className="inline-editor" onKeyDown={keyDown}>
      {definition.type === 'cmyk' ? <div className="cmyk-inline">{(['C', 'M', 'Y', 'K'] as const).map((channel, index) => <label key={channel}>{channel}<input autoFocus={index === 0} type="number" min={definition.validation?.min ?? 0} max={definition.validation?.max ?? 100} step="any" value={readCmyk(draft)[index]} onChange={event => setDraft(readCmyk(draft).map((item, position) => position === index ? event.target.value : item))} /></label>)}</div> : definition.type === 'boolean' ? <input autoFocus type="checkbox" checked={Boolean(draft)} onChange={event => setDraft(event.target.checked)} /> : definition.type === 'select' ? <select autoFocus value={String(draft ?? '')} onChange={event => setDraft(event.target.value)}>{(definition.options || []).map(option => <option key={option}>{option}</option>)}</select> : definition.type === 'textarea' ? <textarea autoFocus value={String(draft ?? '')} onChange={event => setDraft(event.target.value)} /> : <input autoFocus type={definition.type === 'number' ? 'number' : 'text'} inputMode={definition.type === 'number' ? 'decimal' : undefined} value={String(draft ?? '')} onChange={event => setDraft(event.target.value)} />}
      <button type="button" className="inline-commit" onClick={commit} aria-label="Save value"><Check size={14} /></button><button type="button" className="inline-cancel" onClick={cancel} aria-label="Cancel"><X size={14} /></button>
    </div> : <button type="button" className={`attribute-value ${editable ? 'is-editable' : ''}`} onDoubleClick={() => { if (heroPart) void copyValue() }} onClick={start} disabled={!editable}>{(displayAttributeValue(definition, value) === '–' && heroPart) ? placeholder : displayAttributeValue(definition, value)}{copied && heroPart && <span className="copied-note">Copied</span>}</button>}
  </div>
}

function normalizeType(type: string) {
  const value = type.toLowerCase().replace(/[-\s]/g, '_').replace(/s$/, '')
  if (['color', 'colour'].includes(value)) return 'color'
  if (['typography', 'typography_style', 'text_style', 'font_style'].includes(value)) return 'typography'
  if (['spacing', 'space', 'spacing_token'].includes(value)) return 'spacing'
  if (['layout', 'layout_token'].includes(value)) return 'layout'
  if (['fontasset', 'font_asset', 'font'].includes(value)) return 'fontAsset'
  if (['asset', 'image'].includes(value)) return 'asset'
  if (['component', 'ui_component'].includes(value)) return 'component'
  return value
}

function readCmyk(value: unknown): string[] {
  if (Array.isArray(value)) return [0, 1, 2, 3].map(position => value[position] == null ? '' : String(value[position]))
  if (value && typeof value === 'object') {
    const channels = value as Record<string, unknown>
    return ['c', 'm', 'y', 'k'].map(channel => channels[channel] == null ? '' : String(channels[channel]))
  }
  if (typeof value === 'string') {
    const channels = value.match(/\d+(?:\.\d+)?/g) || []
    return [0, 1, 2, 3].map(position => channels[position] || '')
  }
  return ['', '', '', '']
}

function parsePalette(source: string, format: 'css' | 'markdown'): DesignObject[] {
  const lines = format === 'css'
    ? [...source.matchAll(/--([\w-]+)\s*:\s*(#[\da-f]{3,8}\b|(?:rgba?|hsla?)\([^;{}]+\)|[a-z]{3,20})\s*;/gi)].map(match => [match[1], match[2]])
    : source.split(/\r?\n/).map(line => {
      const match = line.match(/^\s*(?:[-*+]\s*)?(?:\|\s*)?([^:|]+?)\s*[:|]\s*(#[\da-f]{3,8}\b|(?:rgba?|hsla?)\([^)|]+\)|[a-z]{3,20})\s*\|?\s*$/i)
      return match ? [match[1], match[2]] : null
    }).filter((entry): entry is string[] => entry !== null)
  return lines.map(([name, value]) => ({ id: crypto.randomUUID(), type: 'color', name: name.replace(/[-_]/g, ' ').trim(), value: value.trim() }))
}

function DialogActions({ saving, onCancel, submitLabel = t('create') }: { saving: boolean; onCancel: () => void; submitLabel?: string }) {
  return <div className="dialog-actions"><button type="button" className="outline-button" onClick={onCancel}>{t('cancel')}</button><button type="submit" className="primary-small" disabled={saving}>{saving ? t('saving') : submitLabel}</button></div>
}
