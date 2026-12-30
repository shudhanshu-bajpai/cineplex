import { useCallback, useEffect, useState } from 'react'
import { AlertTriangle, Ban, Check, Copy, KeyRound, Plus, RefreshCw, RotateCcw, Search, ShieldCheck, Users } from 'lucide-react'
import { toast } from 'react-toastify'
import {
  CODE_TTL_DAYS,
  fetchAdminDashboard,
  generateAdminCode,
  isAdmin,
  toggleCodeRevoked,
} from '../../accessCodes'
import './Access.css'

const formatDate = ms => new Date(ms).toLocaleDateString(undefined, { dateStyle: 'medium' })

export default function AdminDashboard({ user, onAccessRefresh }) {
  const [data, setData] = useState(null)
  const [loading, setLoading] = useState(true)
  const [label, setLabel] = useState('')
  const [creating, setCreating] = useState(false)
  const [latestCode, setLatestCode] = useState(null)
  const [copied, setCopied] = useState('')
  const [tab, setTab] = useState('codes')
  const [filter, setFilter] = useState('')
  const admin = isAdmin(user)

  const load = useCallback(async () => {
    if (!admin) return
    setLoading(true)
    try {
      const result = await fetchAdminDashboard(user)
      setData(result)
    } catch (error) {
      toast.error(error.message || 'Could not load dashboard.')
    } finally {
      setLoading(false)
    }
  }, [admin, user])

  useEffect(() => { load() }, [load])

  if (!admin) {
    return (
      <section className="access-page">
        <div className="surface">
          <span className="eyebrow">Restricted</span>
          <h1 style={{ marginTop: 8 }}>Admin access required</h1>
          <p className="surface-sub">Sign in with the admin account to generate codes and inspect usage.</p>
        </div>
      </section>
    )
  }

  async function handleGenerate(event) {
    event.preventDefault()
    setCreating(true)
    try {
      const { record } = await generateAdminCode(user, label)
      setLatestCode(record)
      setLabel('')
      toast.success(`Issued ${record.code} (${CODE_TTL_DAYS}d)`)
      await load()
    } catch (error) {
      toast.error(error.message || 'Could not generate code.')
    } finally {
      setCreating(false)
    }
  }

  async function handleCopy(code) {
    try {
      await navigator.clipboard.writeText(code)
      setCopied(code)
      toast.success('Copied ' + code)
      setTimeout(() => setCopied(current => current === code ? '' : current), 2000)
    } catch {
      toast.info('Copy this code: ' + code)
    }
  }

  async function handleToggleRevoke(codeDoc) {
    try {
      await toggleCodeRevoked(user, codeDoc.code, !codeDoc.revoked)
      toast.success(codeDoc.revoked ? `Restored ${codeDoc.code}` : `Revoked ${codeDoc.code}`)
      await load()
      onAccessRefresh?.()
    } catch (error) {
      toast.error(error.message || 'Could not update code.')
    }
  }

  const term = filter.trim().toLowerCase()
  const filteredCodes = (data?.codes || []).filter(item =>
    !term ||
    item.code.toLowerCase().includes(term) ||
    (item.label || '').toLowerCase().includes(term) ||
    (item.assignedUser?.name || '').toLowerCase().includes(term) ||
    (item.assignedUser?.email || '').toLowerCase().includes(term),
  )
  const filteredUsers = (data?.users || []).filter(entry =>
    !term ||
    (entry.name || '').toLowerCase().includes(term) ||
    (entry.email || '').toLowerCase().includes(term) ||
    (entry.code || '').toLowerCase().includes(term),
  )
  const unusedCount = (data?.codes || []).filter(c => c.status === 'active' && !c.assignedUser).length

  return (
    <section className="access-page">
      <header className="access-header">
        <div>
          <span className="eyebrow"><ShieldCheck size={13} /> Admin</span>
          <h1>Access Control</h1>
          <p>Issue unique {CODE_TTL_DAYS}-day invite keys (1 per account) and monitor active usage.</p>
        </div>
        <div className="access-header-actions">
          <button type="button" className="btn-ghost" onClick={load} disabled={loading}>
            <RefreshCw size={14} /> Refresh
          </button>
        </div>
      </header>

      {data?.storage === 'local' && (
        <div className="storage-banner" role="status">
          <AlertTriangle size={16} />
          <span>
            Local browser storage fallback active — deploy <code>firestore.rules</code> in Firebase to sync codes across all users and devices.
          </span>
        </div>
      )}

      <div className="kpi-strip">
        <div className="kpi-cell">
          <span className="kpi-label"><Users size={14} /> Active users</span>
          <strong className="kpi-value accent">{data ? data.activeUserCount : '—'}</strong>
        </div>
        <div className="kpi-cell">
          <span className="kpi-label"><KeyRound size={14} /> Active codes</span>
          <strong className="kpi-value">{data ? data.activeCodeCount : '—'}</strong>
        </div>
        <div className="kpi-cell">
          <span className="kpi-label">Available unused</span>
          <strong className="kpi-value">{data ? unusedCount : '—'}</strong>
        </div>
        <div className="kpi-cell">
          <span className="kpi-label">Total issued</span>
          <strong className="kpi-value">{data ? data.codes.length : '—'}</strong>
        </div>
      </div>

      <div className="surface">
        <div className="surface-head">
          <div>
            <h2>Issue invite code</h2>
            <p className="surface-sub">Generates a unique single-account key valid for {CODE_TTL_DAYS} days.</p>
          </div>
        </div>
        <form className="issue-bar" onSubmit={handleGenerate}>
          <input
            className="key-input"
            type="text"
            aria-label="Optional recipient label"
            placeholder="Recipient note (optional, e.g. Rahul, Beta tester)"
            value={label}
            onChange={event => setLabel(event.target.value)}
            maxLength={60}
          />
          <button className="primary" type="submit" disabled={creating} style={{ minHeight: 42, borderRadius: 9, fontSize: 13 }}>
            <Plus size={15} /> {creating ? 'Generating…' : 'Generate code'}
          </button>
        </form>

        {latestCode && (
          <div className="issued-banner">
            <div className="issued-banner-left">
              <span className="code-chip">{latestCode.code}</span>
              <span className="issued-banner-meta">
                Ready to share · expires {formatDate(latestCode.expiresAt)}
                {latestCode.label ? ` · ${latestCode.label}` : ''}
              </span>
            </div>
            <button type="button" className="btn-ghost accent" onClick={() => handleCopy(latestCode.code)}>
              {copied === latestCode.code ? <><Check size={14} /> Copied</> : <><Copy size={14} /> Copy</>}
            </button>
          </div>
        )}
      </div>

      <div className="surface">
        <div className="panel-toolbar">
          <div className="seg-tabs" role="tablist" aria-label="Dashboard sections">
            <button
              type="button"
              role="tab"
              aria-selected={tab === 'codes'}
              onClick={() => setTab('codes')}
            >
              Invite Codes <span className="seg-count">{data?.codes.length || 0}</span>
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={tab === 'users'}
              onClick={() => setTab('users')}
            >
              Users <span className="seg-count">{data?.users.length || 0}</span>
            </button>
          </div>

          <label className="toolbar-search">
            <Search size={14} />
            <input
              type="search"
              placeholder={tab === 'codes' ? 'Filter codes or recipients…' : 'Filter users or codes…'}
              value={filter}
              onChange={event => setFilter(event.target.value)}
            />
          </label>
        </div>

        {loading && !data ? (
          <p className="empty-state" role="status">Loading access records…</p>
        ) : tab === 'codes' ? (
          !filteredCodes.length ? (
            <p className="empty-state">
              {term ? 'No codes match your filter.' : 'No codes generated yet. Issue one above to hand out.'}
            </p>
          ) : (
            <div className="data-table-wrap">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Code</th>
                    <th>Label</th>
                    <th>Status</th>
                    <th>Assigned account</th>
                    <th>Expires</th>
                    <th>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredCodes.map(item => (
                    <tr key={item.code}>
                      <td><span className="code-chip">{item.code}</span></td>
                      <td>{item.label || <span className="muted-copy">—</span>}</td>
                      <td><span className={'status-dot ' + item.status}>{item.status}</span></td>
                      <td>
                        {item.assignedUser ? (
                          <div className="user-cell">
                            <span className="user-mini-avatar" aria-hidden="true">
                              {(item.assignedUser.name || item.assignedUser.email || '?')[0].toUpperCase()}
                            </span>
                            <div className="user-cell-meta">
                              <strong>{item.assignedUser.name}</strong>
                              <span>{item.assignedUser.email}</span>
                            </div>
                          </div>
                        ) : (
                          <span className="muted-copy">Unused</span>
                        )}
                      </td>
                      <td>
                        {formatDate(item.expiresAt)}
                        {item.status === 'active' && <span className="muted-copy"> · {item.daysLeft}d</span>}
                      </td>
                      <td>
                        <div className="row-actions">
                          <button type="button" className="btn-ghost" onClick={() => handleCopy(item.code)}>
                            {copied === item.code ? <Check size={13} /> : <Copy size={13} />}
                            {copied === item.code ? 'Copied' : 'Copy'}
                          </button>
                          <button
                            type="button"
                            className={'btn-ghost' + (item.revoked ? ' accent' : ' danger')}
                            onClick={() => handleToggleRevoke(item)}
                          >
                            {item.revoked ? <><RotateCcw size={13} /> Restore</> : <><Ban size={13} /> Revoke</>}
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )
        ) : !filteredUsers.length ? (
          <p className="empty-state">
            {term ? 'No users match your filter.' : 'No users have activated a code yet.'}
          </p>
        ) : (
          <div className="data-table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>User</th>
                  <th>Code</th>
                  <th>Status</th>
                  <th>Activated</th>
                  <th>Expires</th>
                </tr>
              </thead>
              <tbody>
                {filteredUsers.map(entry => (
                  <tr key={entry.uid}>
                    <td>
                      <div className="user-cell">
                        <span className="user-mini-avatar" aria-hidden="true">
                          {(entry.name || entry.email || '?')[0].toUpperCase()}
                        </span>
                        <div className="user-cell-meta">
                          <strong>{entry.name || 'User'}</strong>
                          <span>{entry.email || '—'}</span>
                        </div>
                      </div>
                    </td>
                    <td><span className="code-chip">{entry.code}</span></td>
                    <td><span className={'status-dot ' + entry.status}>{entry.status}</span></td>
                    <td>{formatDate(entry.redeemedAt)}</td>
                    <td>
                      {formatDate(entry.expiresAt)}
                      {entry.status === 'active' && <span className="muted-copy"> · {entry.daysLeft}d</span>}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </section>
  )
}
