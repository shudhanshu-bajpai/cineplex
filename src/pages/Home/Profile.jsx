import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { ArrowUpRight, KeyRound, ShieldCheck } from 'lucide-react'
import { toast } from 'react-toastify'
import { CODE_TTL_DAYS, isAdmin, redeemAccessCode } from '../../accessCodes'
import TitleCards from '../../components/TitleCards/TitleCards'
import './Access.css'

const formatDate = ms => new Date(ms).toLocaleDateString(undefined, { dateStyle: 'medium' })

export default function Profile({ user, access, onAccessChange, saved, diary, actions, initialTab = 'list' }) {
  const [code, setCode] = useState('')
  const [saving, setSaving] = useState(false)
  const [libraryTab, setLibraryTab] = useState(initialTab)
  const admin = isAdmin(user)
  const redemption = access?.redemption
  const status = access?.active ? 'active' : redemption ? access.status : 'none'
  const progress = access?.active
    ? Math.min(100, Math.max(4, Math.round((redemption.daysLeft / CODE_TTL_DAYS) * 100)))
    : 0

  useEffect(() => {
    setLibraryTab(initialTab)
  }, [initialTab])

  async function handleSubmit(event) {
    event.preventDefault()
    if (!code.trim()) {
      toast.info('Enter the code first')
      return
    }
    setSaving(true)
    try {
      const next = await redeemAccessCode(user, code)
      onAccessChange(next)
      setCode('')
      toast.success('Access code activated!')
    } catch (error) {
      toast.error(error.message || 'Could not activate code.')
    } finally {
      setSaving(false)
    }
  }

  const history = libraryTab === 'diary'
  const items = history ? diary : saved

  return (
    <section className="access-page">
      <header className="access-header">
        <div>
          <span className="eyebrow">Account</span>
          <h1>Profile</h1>
          <p>Manage your invite code, watchlist, and watch diary.</p>
        </div>
        {admin && (
          <div className="access-header-actions">
            <Link className="btn-ghost accent" to="/home?view=admin">
              <ShieldCheck size={15} /> Admin Dashboard <ArrowUpRight size={14} />
            </Link>
          </div>
        )}
      </header>

      <div className="profile-grid">
        <aside className="surface">
          <div className="identity-top">
            <div className="avatar-badge" aria-hidden="true">
              {(user.displayName || user.email || '?')[0].toUpperCase()}
            </div>
            <div>
              <div className="identity-name">
                <span>{user.displayName || 'My account'}</span>
                {admin && <span className="role-tag">Admin</span>}
              </div>
              <p className="identity-email">{user.email}</p>
            </div>
          </div>

          <div className="identity-status">
            <div className="identity-status-row">
              <span>Access status</span>
              <span className={'status-dot ' + status}>
                {status === 'none' ? 'Inactive' : status}
              </span>
            </div>
            <div className="identity-status-row">
              <span>Watchlist</span>
              <strong>{saved.length}</strong>
            </div>
            <div className="identity-status-row">
              <span>Watched</span>
              <strong>{diary.length}</strong>
            </div>
            {access?.active && (
              <>
                <div className="identity-status-row">
                  <span>Validity</span>
                  <strong>{redemption.daysLeft} / {CODE_TTL_DAYS} days left</strong>
                </div>
                <div className="progress-track" aria-hidden="true">
                  <div className="progress-fill" style={{ width: `${progress}%` }} />
                </div>
              </>
            )}
          </div>
        </aside>

        <div className="surface">
          <div className="surface-head">
            <div>
              <h2>Access key</h2>
              <p className="surface-sub">
                Each invite code is bound to one account and stays valid for {CODE_TTL_DAYS} days.
              </p>
            </div>
            <KeyRound size={18} color="var(--muted)" />
          </div>

          {redemption && (
            <dl className="key-strip">
              <div>
                <dt>Code</dt>
                <dd><span className="code-chip">{redemption.code}</span></dd>
              </div>
              <div>
                <dt>Activated</dt>
                <dd>{formatDate(redemption.redeemedAt)}</dd>
              </div>
              <div>
                <dt>{access?.active ? 'Expires' : 'Ended'}</dt>
                <dd>
                  {formatDate(redemption.expiresAt)}
                  {access?.active && <small> · {redemption.daysLeft}d</small>}
                </dd>
              </div>
            </dl>
          )}

          <form className="key-form" onSubmit={handleSubmit}>
            <label htmlFor="access-code-input">
              {access?.active ? 'Replace with a new code' : 'Enter invite code'}
            </label>
            <div className="key-form-row">
              <input
                id="access-code-input"
                className="key-input mono"
                type="text"
                placeholder="CV-XXXX-XXXX"
                autoComplete="off"
                spellCheck={false}
                value={code}
                onChange={event => setCode(event.target.value.toUpperCase())}
                maxLength={32}
              />
              <button className="primary" type="submit" disabled={saving}>
                {saving ? 'Activating…' : 'Activate'}
              </button>
            </div>
          </form>
        </div>
      </div>

      <div className="surface">
        <div className="panel-toolbar">
          <div>
            <h2>Library</h2>
            <p className="surface-sub">Your saved titles and rated watch history.</p>
          </div>
          <div className="seg-tabs" role="tablist" aria-label="Library sections">
            <button
              type="button"
              role="tab"
              aria-selected={!history}
              onClick={() => setLibraryTab('list')}
            >
              Watchlist <span className="seg-count">{saved.length}</span>
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={history}
              onClick={() => setLibraryTab('diary')}
            >
              Watch Diary <span className="seg-count">{diary.length}</span>
            </button>
          </div>
        </div>

        <div className="profile-library-body">
          {items.length > 0 ? (
            <TitleCards titles={items} history={history} grid {...actions} />
          ) : (
            <p className="empty-state">
              {history
                ? 'Use the star on any movie or show to start your watch diary.'
                : 'Bookmark any movie or show to save it to your watchlist.'}
            </p>
          )}
        </div>
      </div>
    </section>
  )
}
