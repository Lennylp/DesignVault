import { useState, type FormEvent } from 'react'
import { ArrowDownLeft, ArrowLeft, ArrowUpRight, Boxes, Check, ChevronDown, CircleHelp, Clock3, Command, FileCode2, GitBranch, KeyRound, Layers3, LockKeyhole, Search, Settings2, Shapes, ShieldCheck, Sparkles, X } from 'lucide-react'
import { ApiError, openRepository } from './api/client'
import type { Permission, Repository } from './types'

function extractRepositoryId(value: string): string {
  const trimmed = value.trim()
  if (!trimmed) throw new Error('Bitte gib einen Repository-Link ein.')
  try {
    const parsed = new URL(trimmed)
    const match = parsed.pathname.match(/\/designvault\/repository\/([a-z0-9_-]{1,64})\/?$/i)
    if (match) return match[1]
  } catch {
    // Allow pasting the opaque ID directly for local development.
  }
  if (/^[a-z0-9_-]{1,64}$/i.test(trimmed)) return trimmed
  throw new Error('Der Link muss auf /designvault/repository/{id} zeigen.')
}

export default function App() {
  const [repository, setRepository] = useState<Repository | null>(null)
  const [permission, setPermission] = useState<Permission>('read')
  const [repoLink, setRepoLink] = useState('')
  const [token, setToken] = useState('')
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)

  async function submit(event: FormEvent) {
    event.preventDefault()
    setError('')
    setLoading(true)
    try {
      const id = extractRepositoryId(repoLink)
      const result = await openRepository(id, token.trim())
      setRepository(result.repository)
      setPermission(result.permission)
      setToken(token.trim())
    } catch (reason) {
      if (reason instanceof ApiError && reason.status === 401) setError('Dieses Token ist ungültig oder wurde widerrufen.')
      else if (reason instanceof ApiError && reason.status === 403) setError('Dieses Token hat keine ausreichenden Berechtigungen.')
      else setError(reason instanceof Error ? reason.message : 'Repository konnte nicht geöffnet werden.')
    } finally { setLoading(false) }
  }

  if (repository) return <RepositoryView repository={repository} permission={permission} onClose={() => { setRepository(null); setToken('') }} />

  return <main className="entry-shell">
    <nav className="topbar"><a className="brand" href="#"><span className="brand-mark"><Layers3 size={17} strokeWidth={2.2} /></span><span>design<span className="brand-light">vault</span></span></a><div className="top-links"><span className="top-note"><span className="status-dot" /> Workspace is ready</span><button className="icon-button" aria-label="Hilfe"><CircleHelp size={17} /></button></div></nav>
    <section className="entry-content">
      <div className="eyebrow"><span className="eyebrow-line" /> YOUR DESIGN SYSTEM, IN SYNC</div>
      <h1>Everything that makes<br />your brand <em>yours.</em></h1>
      <p className="lead">Open a shared design repository to explore the foundations behind your product.</p>
      <form className="open-card" onSubmit={submit}>
        <div className="field-group"><label htmlFor="repo-link">REPOSITORY LINK</label><div className="input-wrap"><ArrowDownLeft size={17} /><input id="repo-link" autoComplete="url" placeholder="https://designvault.app/designvault/repository/…" value={repoLink} onChange={e => setRepoLink(e.target.value)} /></div></div>
        <div className="field-group"><label htmlFor="access-token">ACCESS TOKEN</label><div className="input-wrap"><KeyRound size={16} /><input id="access-token" type="password" autoComplete="off" placeholder="dv_••••••••••••••••••••" value={token} onChange={e => setToken(e.target.value)} /></div><div className="field-hint"><LockKeyhole size={12} /> Your token stays in this session and is never stored in the URL.</div></div>
        {error && <div className="error-banner" role="alert"><X size={16} />{error}</div>}
        <button className="primary-button" type="submit" disabled={loading}><span>{loading ? 'Connecting…' : 'Open repository'}</span><ArrowUpRight size={17} /></button>
      </form>
      <div className="entry-foot"><div className="avatar-stack"><span>m</span><span>j</span><span>+</span></div><span>Made for teams who care about the details.</span><span className="foot-separator">·</span><span>Private by design <ShieldCheck size={13} /></span></div>
    </section>
    <footer className="page-footer"><span>DESIGNVAULT © 2025</span><span>DESIGN SYSTEMS, IN ONE PLACE</span><span>BUILT FOR CREATIVE TEAMS</span></footer>
  </main>
}

function RepositoryView({ repository, permission, onClose }: { repository: Repository; permission: Permission; onClose: () => void }) {
  const [active, setActive] = useState('Overview')
  const nav = [{ label: 'Overview', icon: Shapes }, { label: 'Design tokens', icon: Boxes }, { label: 'Components', icon: Layers3 }, { label: 'Typography', icon: FileCode2 }]
  return <div className="workspace"><aside className="sidebar"><a className="brand" href="#" onClick={e => { e.preventDefault(); onClose() }}><span className="brand-mark"><Layers3 size={17} /></span><span>design<span className="brand-light">vault</span></span></a><div className="workspace-switch"><span className="switch-avatar">{repository.name.slice(0, 1).toUpperCase()}</span><span className="switch-copy"><b>{repository.name}</b><small>Workspace</small></span><ChevronDown size={14} /></div><div className="side-label">WORKSPACE</div><div className="side-nav">{nav.map(item => <button key={item.label} className={active === item.label ? 'side-link selected' : 'side-link'} onClick={() => setActive(item.label)}><item.icon size={16} /><span>{item.label}</span>{item.label === 'Design tokens' && <span className="nav-count">0</span>}</button>)}</div><div className="side-bottom"><button className="side-link"><Settings2 size={16} /><span>Settings</span></button><div className="profile"><span className="profile-avatar">DV</span><span className="profile-copy"><b>DesignVault</b><small>Connected client</small></span><Command size={14} /></div></div></aside>
    <main className="repo-main"><header className="repo-topbar"><div className="breadcrumb"><span>Repositories</span><span>/</span><strong>{repository.name}</strong></div><div className="repo-actions"><span className={permission === 'write' ? 'access-pill write' : 'access-pill'}><span />{permission === 'write' ? 'Read & write' : 'Read-only'}</span><button className="icon-button" aria-label="Search"><Search size={17} /></button><button className="icon-button" aria-label="Help"><CircleHelp size={17} /></button><span className="mini-avatar">DV</span></div></header>
      <section className="repo-content"><div className="repo-heading"><div><div className="eyebrow"><span className="eyebrow-line" /> DESIGN SYSTEM REPOSITORY</div><h1>{repository.name}</h1><p>{repository.description || 'A shared source of truth for your design foundations.'}</p></div><button className="outline-button" onClick={onClose}><ArrowLeft size={15} /> Close repository</button></div>
        <div className="meta-row"><span className="repo-id"><span className="meta-label">REPOSITORY ID</span><code>{repository.id}</code></span><span className="meta-divider" /><span><span className="meta-label">CREATED</span><span>{new Date(repository.createdAt).toLocaleDateString()}</span></span><span className="meta-divider" /><span><span className="meta-label">ACCESS</span><span>{permission === 'write' ? 'Read & write' : 'Read-only'}</span></span></div>
        <div className="section-heading"><div><h2>{active}</h2><p>Your design foundations, organized and ready to use.</p></div><button className="filter-button">All items <ChevronDown size={14} /></button></div>
        <div className="empty-grid"><div className="empty-card"><span className="tile-icon"><Sparkles size={18} /></span><span className="tile-kicker">FOUNDATIONS</span><h3>Tokens</h3><p>Colors, spacing and other design decisions.</p><span className="tile-bottom">0 ITEMS <ArrowUpRight size={14} /></span></div><div className="empty-card"><span className="tile-icon"><Layers3 size={18} /></span><span className="tile-kicker">BUILDING BLOCKS</span><h3>Components</h3><p>Reusable elements built for your product.</p><span className="tile-bottom">0 ITEMS <ArrowUpRight size={14} /></span></div><div className="empty-card"><span className="tile-icon"><FileCode2 size={18} /></span><span className="tile-kicker">VISUAL LANGUAGE</span><h3>Typography</h3><p>Type styles and font specifications.</p><span className="tile-bottom">0 ITEMS <ArrowUpRight size={14} /></span></div></div>
        <section className="history-card"><div className="history-heading"><span className="history-icon"><Clock3 size={17} /></span><div><h3>Version history</h3><p>A clear record of every change to your design system.</p></div><GitBranch size={16} className="history-branch" /></div><div className="history-empty"><span><Check size={16} /></span><div><b>You're all caught up</b><small>New versions will appear here when they're created.</small></div></div></section>
      </section><footer className="repo-footer"><span>DESIGNVAULT</span><span>SYNCED WITH YOUR DESIGN SYSTEM <span className="status-dot" /></span></footer>
    </main></div>
}
