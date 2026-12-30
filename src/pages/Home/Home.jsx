import { useCallback, useEffect, useState } from 'react'
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router-dom'
import { toast } from 'react-toastify'
import './Home.css'
import './Personal.css'
import MovieNight from './MovieNight'
import Explore from './Explore'
import VibeFinder from './VibeFinder'
import Profile from './Profile'
import AdminDashboard from './AdminDashboard'
import { DiaryEditor } from './Diary'
import { fetchUserAccess } from '../../accessCodes'
import {
  addWatchlistItem,
  deleteDiaryEntry,
  fetchLibrary,
  removeWatchlistItem,
  upsertDiaryEntry,
} from '../../supabase'
import { recommend } from '../../recommendations'
import Navbar from '../../components/Navbar/Navbar'
import TitleCards from '../../components/TitleCards/TitleCards'
import Footer from '../../components/Footer/Footer'
import { bookmark, catalog, categories, playerUrl } from '../../catalog'
import { picks } from '../../assets/cards/Cards_data'
import { spotlight } from '../../assets/spotlight'
import Spotlight from './Spotlight'

const languages = new Intl.DisplayNames(['en'], { type: 'language' })

function readList(key) {
  try {
    const data = JSON.parse(localStorage.getItem(key))
    return Array.isArray(data) ? data.filter(item => item?.id && item.name) : []
  } catch {
    return []
  }
}

function storeList(key, list) {
  try {
    localStorage.setItem(key, JSON.stringify(list))
  } catch {
    toast.warning('This browser could not save your library for next time.')
  }
}

function useFeeds(listOnly) {
  const [feeds, setFeeds] = useState({})
  const [attempt, setAttempt] = useState(0)
  useEffect(() => {
    if (listOnly) return
    const controller = new AbortController()
    const queue = [...categories]
    const retried = new Set()
    async function loadRows() {
      while (queue.length && !controller.signal.aborted) {
        const [category] = queue.shift()
        let data
        try {
          data = await catalog({ category }, controller.signal)
        } catch (error) {
          // After a transient outage, give the other rows priority before retrying.
          if (error.status === 502 && !retried.has(category)) {
            retried.add(category)
            queue.push([category])
            continue
          }
        }
        if (controller.signal.aborted) return
        const titles = data?.titles?.length ? data.titles : null
        setFeeds(current => ({ ...current, [category]: titles }))
      }
    }
    loadRows()
    loadRows()
    return () => controller.abort()
  }, [attempt, listOnly])
  return [feeds, () => { setFeeds({}); setAttempt(attempt + 1) }]
}

export default function Home({ user }) {
  const [params, setParams] = useSearchParams()
  const navigate = useNavigate()
  const { state, pathname, search } = useLocation()
  const view = params.get('view') || ''
  const exploring = ['title', 'person', 'search'].includes(view)
  const profileView = view === 'profile' || view === 'list' || view === 'diary'
  const accountView = profileView || view === 'admin'
  const query = params.get('q') || ''
  const language = params.get('language') || ''
  const [feeds, retry] = useFeeds(exploring || accountView)
  const key = user && 'cineverse:list:' + user.uid
  const diaryKey = user && 'cineverse:diary:' + user.uid
  const [diary, setDiary] = useState(() => diaryKey ? readList(diaryKey).filter(item => Number.isFinite(item.watchedAt) && Math.abs(item.watchedAt) <= 8.64e15) : [])
  const [editing, setEditing] = useState(null)
  const [saved, setSaved] = useState(() => key ? readList(key) : [])
  const [access, setAccess] = useState(null)

  const refreshAccess = useCallback(() => {
    if (!user?.uid) {
      setAccess(null)
      return
    }
    fetchUserAccess(user).then(setAccess).catch(() => setAccess({ active: false, status: 'none', redemption: null }))
  }, [user])

  useEffect(() => { refreshAccess() }, [refreshAccess])

  useEffect(() => {
    if (!user?.uid) return
    let active = true
    fetchLibrary(user.uid).then(({ saved: remoteSaved, diary: remoteDiary }) => {
      if (!active) return
      setSaved(remoteSaved)
      setDiary(remoteDiary)
      if (key) storeList(key, remoteSaved)
      if (diaryKey) storeList(diaryKey, remoteDiary)
    }).catch(() => {})
    return () => { active = false }
  }, [user?.uid, key, diaryKey])

  const pageKey = exploring ? search : view
  useEffect(() => { window.scrollTo(0, 0) }, [pageKey])

  useEffect(() => {
    if (key && state?.log) {
      setEditing(state.log)
      navigate(pathname + search, { replace: true, state: null })
    }
    if (key && state?.save) {
      const item = bookmark(state.save)
      const next = [item, ...readList(key).filter(entry => playerUrl(entry) !== playerUrl(item))]
      storeList(key, next)
      setSaved(next)
      addWatchlistItem(user.uid, item).catch(() => {})
      navigate(pathname + search, { replace: true, state: null })
    }
  }, [key, state, pathname, search, navigate, user?.uid])

  function log(item) {
    if (!user) {
      navigate('/login', { state: { log: item, from: '/home?view=diary' } })
      return
    }
    setEditing(diary.find(entry => playerUrl(entry) === playerUrl(item)) || item)
  }

  function saveEntry(entry) {
    const target = editing
    const remaining = diary.filter(record => playerUrl(record) !== playerUrl(target))
    const next = entry ? [entry, ...remaining].sort((a, b) => b.watchedAt - a.watchedAt) : remaining
    storeList(diaryKey, next)
    setDiary(next)
    setEditing(null)
    const sync = entry ? upsertDiaryEntry(user.uid, entry) : deleteDiaryEntry(user.uid, target)
    sync.catch(() => toast.warning('Could not sync diary change to Supabase.'))
    toast.success(entry ? 'Saved to your watch diary' : 'Removed from diary')
  }

  function toggle(item) {
    if (!user) {
      navigate('/login', { state: { save: item, from: '/home?view=list' } })
      return
    }
    const remaining = saved.filter(entry => playerUrl(entry) !== playerUrl(item))
    const adding = remaining.length === saved.length
    const bookmarked = bookmark(item)
    const next = adding ? [bookmarked, ...saved] : remaining
    setSaved(next)
    storeList(key, next)
    const sync = adding ? addWatchlistItem(user.uid, bookmarked) : removeWatchlistItem(user.uid, item)
    sync.catch(() => toast.warning('Could not sync watchlist change to Supabase.'))
  }

  const visible = categories.filter(([id]) => {
    if (exploring || accountView) return false
    if (view === 'new') return ['movie/upcoming', 'movie/popular', 'tv/popular'].includes(id)
    if (view === 'tv' || view === 'movie') return id.startsWith(view + '/')
    return true
  })
  const loading = visible.some(([id]) => feeds[id] === undefined)
  const failed = visible.some(([id]) => feeds[id] === null)
  const rows = visible.map(([id, label]) => [label, feeds[id]]).filter(([, items]) => items)
  if (failed) rows.push(['Featured picks', picks.filter(item => !['tv', 'movie'].includes(view) || item.type === view)])
  const catalogItems = new Map(spotlight.map(item => [playerUrl(item), item]))
  for (const [, titles] of rows) {
    for (const title of titles) {
      if (!catalogItems.has(playerUrl(title))) catalogItems.set(playerUrl(title), title)
    }
  }
  const all = [...catalogItems.values()]
  const options = [...new Set(all.map(item => item.language).filter(Boolean))].sort()
  const grid = view === 'languages'
  const items = grid
    ? all.filter(item => !language || item.language === language)
    : []
  const heading = grid ? 'Browse by language' : null
  const actions = { saved, onToggle: toggle, diary, onLog: log }
  const suggestions = !view && diary.some(entry => entry.score)
    ? recommend(all, { diary, saved }).filter(match => match.reason).slice(0, 12).map(match => match.item)
    : []

  return (
    <>
      <Navbar user={user} view={view} query={query} onSearch={q => setParams(q ? { view: 'search', q } : {}, { replace: true })} />
      <main className="home">
        {!view && <Spotlight {...actions} />}
        <div className="catalog">
          {failed && <p className="notice">Some titles are unavailable. <button onClick={retry}>Retry</button></p>}
          {suggestions.length > 0 && <TitleCards title="Picked for you" titles={suggestions} {...actions} />}
          {view === 'languages' && <select aria-label="Language" value={language} onChange={event => setParams({ view, language: event.target.value })}>
            <option value="">All languages</option>
            {options.map(code => <option key={code} value={code}>{languages.of(code)}</option>)}
          </select>}
          {exploring ? <Explore key={search} view={view} hasAccess={Boolean(access?.active)} fallback={[...spotlight, ...picks, ...saved, ...Object.values(feeds).flatMap(row => row || [])]} {...actions} /> :
            profileView ? <Profile user={user} access={access} onAccessChange={setAccess} saved={saved} diary={diary} actions={actions} initialTab={view === 'diary' ? 'diary' : 'list'} /> :
            view === 'admin' ? <AdminDashboard user={user} onAccessRefresh={refreshAccess} /> :
            view === 'finder' ? <VibeFinder titles={all} {...actions} /> :
            view === 'night' ? <MovieNight titles={all} loading={loading} user={user} {...actions} /> :
            grid ? <TitleCards title={heading} titles={items} grid {...actions} /> :
            rows.map(([label, titles]) => <TitleCards key={label} title={label} titles={titles} trending={label === 'Trending now'} {...actions} />)}
          {loading && <p role="status">Loading titles…</p>}
          {grid && !loading && !items.length && <p>No matching titles.</p>}
          {!grid && !exploring && !accountView && <div className="actions">
            <Link className="secondary" to="?view=languages">Browse by language</Link>
            {view !== 'new' && <Link className="secondary" to="?view=new">New &amp; popular</Link>}
          </div>}
        </div>
      </main>
      {editing && <DiaryEditor item={editing} onClose={() => setEditing(null)} onSave={saveEntry} />}
      <Footer />
    </>
  )
}
