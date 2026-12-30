import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { ChevronDown, LogOut, Search, ShieldCheck, UserRound, X } from 'lucide-react'
import { toast } from 'react-toastify'
import { logout, authError } from '../../supabase'
import { isAdmin } from '../../accessCodes'
import Brand from '../Brand'
import './Navbar.css'

const sections = [
  ['', 'Discover'],
  ['movie', 'Movies'],
  ['tv', 'TV Shows'],
  ['finder', 'Vibe finder'],
  ['night', 'Movie night'],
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
        <span>{(user.displayName || user.email || '?')[0].toUpperCase()}</span>
        <ChevronDown size={15} />
      </button>
      {open && <div className="dropdown">
        <div className="dropdown-head">
          <strong>{user.displayName || 'My account'}</strong>
          <span>{user.email}</span>
        </div>
        <Link to="/home?view=profile" onClick={() => setOpen(false)}>
          <UserRound size={15} /> Profile &amp; Library
        </Link>
        {admin && (
          <Link to="/home?view=admin" onClick={() => setOpen(false)}>
            <ShieldCheck size={15} /> Admin Dashboard
          </Link>
        )}
        <button className="dropdown-signout" onClick={() => logout().catch(error => toast.error(authError(error)))}>
          <LogOut size={15} /> Sign out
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
        <nav className="sections" aria-label="Primary">
          {sections.map(([key, label]) => (
            <Link
              key={key}
              aria-current={view === key ? 'page' : undefined}
              to={key ? base + '?view=' + key : base}
            >
              {label}
            </Link>
          ))}
        </nav>
        <div className="nav-tools">
          <label className={'search-box' + (view === 'search' ? ' searching' : '')}>
            <Search size={16} />
            <input
              type="search"
              aria-label="Search titles and people"
              maxLength={100}
              placeholder="Search titles, actors…"
              value={query}
              onChange={event => onSearch(event.target.value)}
              onKeyDown={event => { if (event.key === 'Escape') onSearch('') }}
            />
            {query && <button aria-label="Clear search" onClick={() => onSearch('')}><X size={15} /></button>}
          </label>
          {user ? <Account user={user} /> : <Link to="/login" className="primary">Sign in</Link>}
        </div>
      </div>
    </header>
  )
}
