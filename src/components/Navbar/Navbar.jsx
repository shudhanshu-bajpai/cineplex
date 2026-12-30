import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { Bookmark, ChevronDown, KeyRound, LogOut, ShieldCheck, WandSparkles, Sparkles, Swords, Search, X } from 'lucide-react'
import { toast } from 'react-toastify'
import { logout, authError } from '../../firebase'
import { isAdmin } from '../../accessCodes'
import Brand from '../Brand'
import './Navbar.css'

const sections = [
  ['', 'Discover'], ['movie', 'Movies'], ['tv', 'TV Shows'], ['finder', 'Vibe finder'], ['night', 'Movie night'], ['showdown', 'Showdown'], ['list', 'Library'],
]

function Account({ user }) {
  const [open, setOpen] = useState(false)
  const menu = useRef(null)
  const admin = isAdmin(user)
  useEffect(() => {
    function outside(event) {
      if (!menu.current?.contains(event.target)) setOpen(false)
    }
    document.addEventListener('pointerdown', outside)
    return () => document.removeEventListener('pointerdown', outside)
  }, [])
  return (
    <div ref={menu} className="profile-menu" onBlur={event => {
      if (!event.currentTarget.contains(event.relatedTarget)) setOpen(false)
    }} onKeyDown={event => { if (event.key === 'Escape') setOpen(false) }}>
      <button className="account-button" aria-expanded={open} aria-label="Account" onClick={() => setOpen(!open)}>
        <span>{(user.displayName || user.email || '?')[0].toUpperCase()}</span><ChevronDown size={16} />
      </button>
      {open && <div className="dropdown">
        <strong>{user.displayName || 'My account'}</strong>
        <span>{user.email}</span>
        <Link to="/home?view=profile" onClick={() => setOpen(false)}>
          <KeyRound size={16} /> Profile &amp; Code
        </Link>
        {admin && (
          <Link to="/home?view=admin" onClick={() => setOpen(false)}>
            <ShieldCheck size={16} /> Admin Dashboard
          </Link>
        )}
        <button onClick={() => logout().catch(error => toast.error(authError(error)))}>
          <LogOut size={16} /> Sign out
        </button>
      </div>}
    </div>
  )
}

export default function Navbar({ view, query, user, onSearch }) {
  const base = user ? '/home' : '/'
  return (
    <header className="masthead">
      <div className="navbar">
        <Brand />
        <nav className="sections">
          {sections.map(([key, label]) => <Link key={key} aria-label={label} aria-current={(view === key || (view === 'diary' && key === 'list')) ? 'page' : undefined}
            to={key === 'list' ? '/home?view=list' : key ? base + '?view=' + key : base}>
            {key === 'finder' && <Sparkles size={16} color="var(--mint)" />}{key === 'showdown' && <Swords size={16} />}{key === 'night' && <WandSparkles size={16} color="var(--mint)" />}{key === 'list' && <Bookmark size={16} />}{label}</Link>)}
        </nav>
        <div className="nav-tools">
          <label className={'search-box' + (view === 'search' ? ' searching' : '')}>
            <Search size={18} />
            <input type="search" aria-label="Search titles and people" maxLength={100} placeholder="Titles, actors, directors…" value={query}
              onChange={event => onSearch(event.target.value)}
              onKeyDown={event => { if (event.key === 'Escape') onSearch('') }} />
            {query && <button aria-label="Clear search" onClick={() => onSearch('')}><X size={16} /></button>}
          </label>
          {user ? <Account user={user} /> : <Link to="/login" className="primary">Sign in</Link>}
        </div>
      </div>
    </header>
  )
}
