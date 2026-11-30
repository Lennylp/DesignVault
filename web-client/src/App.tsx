import { useEffect, useMemo, useState, type FormEvent } from 'react'
import { ArrowUpRight, Check, Moon, Plus, RotateCcw, Sun, Trash2, Upload, X } from 'lucide-react'
import { ApiError, compareVersions, getLatest, getVersion, getVersions, openSession, restoreVersion, saveVersion, uploadFontFile } from './api/client'
import type { Color, DesignSystem, Font, ParagraphStyle, Permission, Repository, ValidationError, VersionMeta, VersionRecord } from './types'
import { setLocale, t, type Language } from './i18n/messages'

type Section = 'colors' | 'fonts' | 'paragraphStyles' | 'history'

const emptySystem = (): DesignSystem => ({ colors: [], fonts: [], paragraphStyles: [] })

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

  function changeLanguage(next: Language) { setLocale(next); setLanguage(next); window.localStorage.setItem('designvault-language', next) }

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
  return <label className="language-select"><span className="sr-only">{t('language')}</span><select value={language} onChange={event => onChange(event.target.value as Language)} aria-label={t('language')}><option value="en">EN</option><option value="de">DE</option><option value="de-ost">DE Ost</option></select></label>
}
function ErrorBanner({ message, onDismiss }: { message: string; onDismiss: () => void }) {
  return <div className="error-banner" role="alert"><span className="error-icon">!</span><span>{message}</span><button type="button" className="dismiss-error" onClick={onDismiss} aria-label={t('close')}><X size={14} /></button></div>
}

const SECTIONS: { key: Section; label: 'sectionsColors' | 'sectionsFonts' | 'sectionsParagraphStyles' | 'sectionsHistory' }[] = [
  { key: 'colors', label: 'sectionsColors' },
  { key: 'fonts', label: 'sectionsFonts' },
  { key: 'paragraphStyles', label: 'sectionsParagraphStyles' },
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
        {SECTIONS.map(section => <button key={section.key} className={`side-link ${active === section.key ? 'selected' : ''}`} onClick={() => { setActive(section.key); setError(''); setErrors([]) }}>
          <span>{t(section.label)}</span>
          {section.key !== 'history' && <span className="nav-count">{system[section.key].length}</span>}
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

        {loading ? <div className="empty-state"><span className="loader" /><p>{t('connecting')}</p></div> : active === 'colors' ? (
          <ColorsEditor colors={system.colors} canWrite={canWrite} errorsById={errorsById} onChange={colors => patch({ colors })} />
        ) : active === 'fonts' ? (
          <FontsEditor system={system} canWrite={canWrite} token={token} repoId={repository.id} errorsById={errorsById} onChange={fonts => patch({ fonts })} onError={setError} />
        ) : active === 'paragraphStyles' ? (
          <ParagraphStylesEditor system={system} canWrite={canWrite} errorsById={errorsById} onChange={paragraphStyles => patch({ paragraphStyles })} />
        ) : (
          <HistoryView repoId={repository.id} token={token} canWrite={canWrite} currentVersion={currentVersion} onRestore={restore} onError={setError} />
        )}
      </section>
    </main>
  </div>
}

function normalize(snapshot: DesignSystem | undefined): DesignSystem {
  return { colors: snapshot?.colors ?? [], fonts: snapshot?.fonts ?? [], paragraphStyles: snapshot?.paragraphStyles ?? [] }
}

/* ------------------------------------------------------------- Colors */

function ColorsEditor({ colors, canWrite, errorsById, onChange }: { colors: Color[]; canWrite: boolean; errorsById: Record<string, string[]>; onChange: (colors: Color[]) => void }) {
  function update(id: string, p: Partial<Color>) { onChange(colors.map(c => c.id === id ? { ...c, ...p } : c)) }
  function add() {
    const taken = new Set(colors.map(c => c.id))
    onChange([...colors, { id: uniqueId('color', slug('Neue Farbe'), taken), name: 'Neue Farbe', rgb: [0, 0, 0], cmyk: [0, 0, 0, 0], pantone: '', ral: '' }])
  }
  function remove(id: string) { onChange(colors.filter(c => c.id !== id)) }

  return <div>
    <div className="section-heading"><div><h1>{t('colors')}</h1><p>{t('colorsCount', { count: colors.length })} · {t('colorsDescription')}</p></div></div>
    <div className="object-list">
      {colors.map(color => {
        const rgb = color.rgb.length === 3 ? color.rgb : [0, 0, 0]
        const cmyk = color.cmyk.length === 4 ? color.cmyk : [0, 0, 0, 0]
        return <div key={color.id} className="object-card color-card" style={cardError(errorsById[color.id])}>
          <div className="color-swatch" style={{ background: swatchColor(color) }} aria-hidden />
          <div className="field-row">
            <label className="df">Name<input value={color.name} disabled={!canWrite} onChange={e => update(color.id, { name: e.target.value })} /></label>
            <code className="color-id">{color.id}</code>
            {canWrite && <button className="icon-button danger" onClick={() => remove(color.id)} aria-label="Löschen"><Trash2 size={15} /></button>}
          </div>
          <div className="field-row cmyk-row">
            {(['R', 'G', 'B'] as const).map((ch, i) => <label key={ch} className="df mini">{ch}<input type="number" min={0} max={255} value={rgb[i]} disabled={!canWrite} onChange={e => update(color.id, { rgb: rgb.map((v, j) => j === i ? clamp(Number(e.target.value), 255) : v) })} /></label>)}
          </div>
          <div className="field-row cmyk-row">
            {(['C', 'M', 'Y', 'K'] as const).map((ch, i) => <label key={ch} className="df mini">{ch}<input type="number" min={0} max={100} value={cmyk[i]} disabled={!canWrite} onChange={e => update(color.id, { cmyk: cmyk.map((v, j) => j === i ? clamp(Number(e.target.value), 100) : v) })} /></label>)}
          </div>
          <div className="field-row">
            <label className="df">Pantone<input value={color.pantone} disabled={!canWrite} placeholder="z. B. 300 C" onChange={e => update(color.id, { pantone: e.target.value })} /></label>
            <label className="df">RAL<input value={color.ral} disabled={!canWrite} placeholder="z. B. RAL 5015" onChange={e => update(color.id, { ral: e.target.value })} /></label>
          </div>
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
  const fonts = system.fonts
  const usedFontIds = useMemo(() => new Set(system.paragraphStyles.map(p => p.fontId)), [system.paragraphStyles])
  function update(id: string, p: Partial<Font>) { onChange(fonts.map(f => f.id === id ? { ...f, ...p } : f)) }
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
        added.push({ id, family: meta.family, style: meta.style, postscriptName: meta.postscriptName, file: meta.file })
      }
      onChange([...fonts, ...added])
    } catch (reason) { onError(reason instanceof Error ? reason.message : 'Font-Upload fehlgeschlagen.') }
    finally { setUploading(false) }
  }

  return <div>
    <div className="section-heading"><div><h1>Fonts</h1><p>{fonts.length} Schriftschnitt(e)</p></div></div>
    <div className="object-list">
      {fonts.map(font => <div key={font.id} className="object-card" style={cardError(errorsById[font.id])}>
        <div className="field-row">
          <label className="df">{t('family')}<input value={font.family} disabled={!canWrite} onChange={e => update(font.id, { family: e.target.value })} /></label>
          <label className="df">{t('style')}<input value={font.style} disabled={!canWrite} onChange={e => update(font.id, { style: e.target.value })} /></label>
          <label className="df">{t('postscriptName')}<input value={font.postscriptName} disabled={!canWrite} onChange={e => update(font.id, { postscriptName: e.target.value })} /></label>
        </div>
        <div className="field-row">
          <span className="font-file">{font.file ? font.file.split('/').pop() : '—'}</span>
          <span className={usedFontIds.has(font.id) ? 'usage-pill used' : 'usage-pill'}>{usedFontIds.has(font.id) ? t('used') : t('unused')}</span>
          <code className="color-id">{font.id}</code>
          {canWrite && <button className="icon-button danger" disabled={usedFontIds.has(font.id)} title={usedFontIds.has(font.id) ? t('usedByStyle') : t('delete')} onClick={() => remove(font.id)} aria-label={t('delete')}><Trash2 size={15} /></button>}
        </div>
        {errorsById[font.id]?.map((m, i) => <div key={i} className="field-error">{m}</div>)}
      </div>)}
      {fonts.length === 0 && <div className="empty-state"><h3>{t('noFonts')}</h3><p>{t('uploadFontsHint')}</p></div>}
    </div>
    {canWrite && <label className="add-at-bottom"><Upload size={16} /> {uploading ? t('uploading') : t('upload')}<input type="file" accept=".otf,.ttf,.woff,.woff2" multiple style={{ display: 'none' }} disabled={uploading} onChange={e => { void upload(e.target.files); e.target.value = '' }} /></label>}
  </div>
}

/* ------------------------------------------------------------- Paragraph styles */

function ParagraphStylesEditor({ system, canWrite, errorsById, onChange }: { system: DesignSystem; canWrite: boolean; errorsById: Record<string, string[]>; onChange: (styles: ParagraphStyle[]) => void }) {
  const styles = system.paragraphStyles
  function update(id: string, p: Partial<ParagraphStyle>) { onChange(styles.map(s => s.id === id ? { ...s, ...p } : s)) }
  function add() {
    const taken = new Set(styles.map(s => s.id))
    onChange([...styles, { id: uniqueId('ps', slug('Neues Absatzformat'), taken), name: 'Neues Absatzformat', fontId: system.fonts[0]?.id ?? '', pointSize: 12, leading: 14, colorId: system.colors[0]?.id ?? '', basedOnId: null, nextStyleId: null }])
  }
  function remove(id: string) { onChange(styles.filter(s => s.id !== id)) }

  return <div>
    <div className="section-heading"><div><h1>{t('sectionsParagraphStyles')}</h1><p>{t('paragraphCount', { count: styles.length })}</p></div></div>
    <div className="object-list">
      {styles.map(style => <div key={style.id} className="object-card" style={cardError(errorsById[style.id])}>
        <div className="field-row">
          <label className="df">Name<input value={style.name} disabled={!canWrite} onChange={e => update(style.id, { name: e.target.value })} /></label>
          <label className="df mini">Größe (pt)<input type="number" value={style.pointSize} disabled={!canWrite} onChange={e => update(style.id, { pointSize: Number(e.target.value) })} /></label>
          <label className="df mini">Zeilenabstand<input type="number" value={style.leading} disabled={!canWrite} onChange={e => update(style.id, { leading: Number(e.target.value) })} /></label>
        </div>
        <div className="field-row">
          <label className="df">Font<select value={style.fontId} disabled={!canWrite} onChange={e => update(style.id, { fontId: e.target.value })}><option value="">— wählen —</option>{system.fonts.map(f => <option key={f.id} value={f.id}>{f.family} {f.style}</option>)}</select></label>
          <label className="df">Farbe<select value={style.colorId} disabled={!canWrite} onChange={e => update(style.id, { colorId: e.target.value })}><option value="">— wählen —</option>{system.colors.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}</select></label>
        </div>
        <div className="field-row">
          <label className="df">Basiert auf<select value={style.basedOnId ?? ''} disabled={!canWrite} onChange={e => update(style.id, { basedOnId: e.target.value || null })}><option value="">— keins —</option>{styles.filter(s => s.id !== style.id).map(s => <option key={s.id} value={s.id}>{s.name}</option>)}</select></label>
          <label className="df">Nächstes Format<select value={style.nextStyleId ?? ''} disabled={!canWrite} onChange={e => update(style.id, { nextStyleId: e.target.value || null })}><option value="">— keins —</option>{styles.filter(s => s.id !== style.id).map(s => <option key={s.id} value={s.id}>{s.name}</option>)}</select></label>
          <code className="color-id">{style.id}</code>
          {canWrite && <button className="icon-button danger" onClick={() => remove(style.id)} aria-label="Löschen"><Trash2 size={15} /></button>}
        </div>
        {errorsById[style.id]?.map((m, i) => <div key={i} className="field-error">{m}</div>)}
      </div>)}
      {styles.length === 0 && <div className="empty-state"><h3>{t('noParagraphStyles')}</h3><p>{t('addFirstParagraphStyle')}</p></div>}
    </div>
    {canWrite && <button className="add-at-bottom" onClick={add}><Plus size={16} /> {t('addParagraphStyle')}</button>}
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

  async function view(v: number) { try { setViewing(await getVersion(repoId, token, v)) } catch (r) { onError(r instanceof Error ? r.message : 'Fehler') } }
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
          <h3>Farben ({viewing.snapshot.colors.length})</h3>{viewing.snapshot.colors.map(c => <div key={c.id} className="snap-line"><span className="color-swatch tiny" style={{ background: swatchColor(c) }} /> {c.name} — {colorSummary(c)}</div>)}
          <h3>Fonts ({viewing.snapshot.fonts.length})</h3>{viewing.snapshot.fonts.map(f => <div key={f.id} className="snap-line">{f.family} {f.style}</div>)}
          <h3>Absatzformate ({viewing.snapshot.paragraphStyles.length})</h3>{viewing.snapshot.paragraphStyles.map(s => <div key={s.id} className="snap-line">{s.name} — {s.pointSize}/{s.leading} pt</div>)}
        </div>
      </section>
    </div>}
  </div>
}

function DiffView({ diff, onClose }: { diff: Record<string, { added: unknown[]; removed: unknown[]; changed: unknown[] }>; onClose: () => void }) {
  const labels: Record<string, string> = { colors: 'Farben', fonts: 'Fonts', paragraphStyles: 'Absatzformate' }
  const nameOf = (o: unknown) => { const r = o as { name?: string; family?: string; style?: string; id?: string }; return r.name || [r.family, r.style].filter(Boolean).join(' ') || r.id || '?' }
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
  if (color.rgb.length === 3) return `rgb(${color.rgb.map(v => clamp(Number(v), 255)).join(', ')})`
  if (color.cmyk.length === 4) return cmykToCss(color.cmyk)
  return '#ddd'
}
function colorSummary(color: Color): string {
  const parts: string[] = []
  if (color.rgb.length === 3) parts.push(`RGB ${color.rgb.join(' ')}`)
  if (color.cmyk.length === 4) parts.push(`CMYK ${color.cmyk.join(' ')}`)
  if (color.pantone) parts.push(`Pantone ${color.pantone}`)
  if (color.ral) parts.push(color.ral)
  return parts.join(' · ') || '—'
}
