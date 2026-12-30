import { useEffect, useRef, useState } from 'react'
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router-dom'
import { ArrowLeft, ArrowUpRight, Bookmark, CalendarClock, Check, ChevronLeft, ChevronRight, Globe2, Play, Star, UserRound, X } from 'lucide-react'
import { toast } from 'react-toastify'
import { catalog, playerUrl } from '../../catalog'
import { beamcubeUrl } from '../../beamcube'
import { providerUrl } from '../../platforms'
import { tags } from '../../recommendations'
import TitleCards from '../../components/TitleCards/TitleCards'
import Screening from './Screening'
import './Explore.css'

const regionNames = new Intl.DisplayNames(['en'], { type: 'region' })
const labels = { flatrate: 'Subscription', free: 'Free', ads: 'With ads', rent: 'Rent', buy: 'Buy' }

function People({ people }) {
  return (
    <div className="cast-strip">
      {people.map(person => (
        <Link to={'?view=person&id=' + person.id} key={person.id} state={{ back: true }}>
          {person.portrait ? <img src={person.portrait} alt="" /> : <UserRound size={30} />}
          <strong>{person.name}</strong><small>{person.role}</small>
        </Link>
      ))}
    </div>
  )
}

function ProviderChip({ provider, titleName, fallbackLink }) {
  const name = typeof provider === 'string' ? provider : provider.name
  const logo = typeof provider === 'string' ? null : provider.logo
  const href = providerUrl(name, titleName, fallbackLink)
  const content = (
    <>
      {logo && <img src={logo} alt="" />}
      <span>{name}</span>
      {href && <ArrowUpRight size={13} />}
    </>
  )
  return href
    ? <a className="provider-chip" href={href} target="_blank" rel="noreferrer">{content}</a>
    : <span className="provider-chip">{content}</span>
}

function Providers({ regions, region, onRegionChange, titleName, homepage }) {
  const countries = [...new Set(['IN', 'US', 'GB', region, ...Object.keys(regions)])]
    .filter(code => /^[A-Z]{2}$/.test(code)).sort((a, b) => regionNames.of(a).localeCompare(regionNames.of(b)))
  const listing = regions[region]
  return (
    <section className="providers">
      <div className="row-header">
        <h2>Where to watch</h2>
        <label><Globe2 size={17} />
          <select value={region} aria-label="Streaming region" onChange={event => onRegionChange(event.target.value)}>
            {countries.map(code => <option key={code} value={code}>{regionNames.of(code)}</option>)}
          </select>
        </label>
      </div>
      {listing ? <dl>
        {Object.entries(listing.options).map(([kind, items]) => <div key={kind}>
          <dt>{labels[kind]}</dt>
          <dd className="provider-list">
            {items.map(provider => (
              <ProviderChip
                key={typeof provider === 'string' ? provider : provider.name}
                provider={provider}
                titleName={titleName}
                fallbackLink={listing.link}
              />
            ))}
          </dd>
        </div>)}
      </dl> : <p>No official streaming services listed for this region.</p>}
      <div className="provider-credit">
        <span>Official streaming availability by JustWatch via TMDB</span>
        <div className="provider-links">
          {homepage && <a href={homepage} target="_blank" rel="noreferrer">Official site <ArrowUpRight size={14} /></a>}
          {listing && <a href={listing.link} target="_blank" rel="noreferrer">All options on TMDB <ArrowUpRight size={14} /></a>}
        </div>
      </div>
    </section>
  )
}

function Title({ details, actions, hasAccess }) {
  const { pathname, search } = useLocation()
  const [planning, setPlanning] = useState(false)
  const [taps, setTaps] = useState(0)
  const [playerOpen, setPlayerOpen] = useState(false)
  const [season, setSeason] = useState(1)
  const [episode, setEpisode] = useState(1)
  const playerRef = useRef(null)
  const [region, setRegion] = useState(() => {
    try { return localStorage.getItem('cineverse:region') || 'IN' } catch { return 'IN' }
  })
  const { item, minutes, seasons, cast, regions, backdrop, homepage } = details
  const url = playerUrl(item)
  const embedUrl = beamcubeUrl({ ...item, season, episode })
  const saved = actions.saved.some(entry => playerUrl(entry) === url)
  const watched = actions.diary.find(entry => playerUrl(entry) === url)
  const listing = regions[region]
  const topProviders = []
  if (listing) {
    const seen = new Set()
    for (const items of Object.values(listing.options)) {
      for (const provider of items) {
        const name = typeof provider === 'string' ? provider : provider.name
        if (seen.has(name)) continue
        seen.add(name)
        topProviders.push(provider)
        if (topProviders.length >= 4) break
      }
      if (topProviders.length >= 4) break
    }
  }
  useEffect(() => {
    if (playerOpen) playerRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' })
  }, [playerOpen])
  function handleRegionChange(nextRegion) {
    setRegion(nextRegion)
    try { localStorage.setItem('cineverse:region', nextRegion) } catch { /* Session only. */ }
  }
  function handleSecretTap() {
    const next = taps + 1
    if (next >= 3) {
      setTaps(0)
      if (!hasAccess) {
        toast.info('Enter the code first')
        return
      }
      if (embedUrl) {
        setPlayerOpen(true)
        if (playerOpen) playerRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' })
      }
    } else {
      setTaps(next)
    }
  }
  return (
    <>
      <article className="title-feature">
        {backdrop && <img src={backdrop} alt="" />}
        <div>
          <span className="eyebrow" onClick={handleSecretTap}>{item.type === 'tv' ? 'TV show' : 'Movie'}</span>
          <h1 onClick={handleSecretTap}>{item.name}</h1>
          <div className="metadata">
            {item.rating && <b><Star size={16} fill="currentColor" />{item.rating}</b>}
            {item.year && <span>{item.year}</span>}
            {!!seasons && <span>{seasons} {seasons === 1 ? 'season' : 'seasons'}</span>}
            {minutes && <span>{minutes} min{item.type === 'tv' && ' / episode'}</span>}
            {tags(item).length > 0 && <span>{tags(item).join(' · ')}</span>}
          </div>
          <p>{item.description}</p>
          <div className="actions">
            <Link className="primary" to={url} state={{ home: pathname + search }}><Play size={16} fill="currentColor" /> Trailer</Link>
            <button className="secondary" onClick={() => setPlanning(true)}><CalendarClock size={18} /> Plan a screening</button>
            <button className="secondary" aria-pressed={saved} onClick={() => actions.onToggle(item)}>
              {saved ? <Check size={17} /> : <Bookmark size={17} />}{saved ? 'Saved' : 'Watchlist'}
            </button>
            <button className="secondary" onClick={() => actions.onLog(item)}><Star size={17} />{watched ? 'Edit entry' : 'Rate'}</button>
          </div>
          {topProviders.length > 0 && (
            <div className="hero-providers">
              <span className="hero-providers-label">Available on</span>
              <div className="provider-list">
                {topProviders.map(provider => (
                  <ProviderChip
                    key={typeof provider === 'string' ? provider : provider.name}
                    provider={provider}
                    titleName={item.name}
                    fallbackLink={listing.link}
                  />
                ))}
              </div>
            </div>
          )}
        </div>
      </article>
      {playerOpen && embedUrl && (
        <section ref={playerRef} className="inline-player" aria-label={item.name + ' player'}>
          <div className="inline-player-bar">
            <strong>{item.name}</strong>
            <div className="inline-player-controls">
              {item.type === 'tv' && (
                <>
                  <label>
                    <span>Season</span>
                    {seasons > 0 ? (
                      <select
                        aria-label="Season"
                        value={season}
                        onChange={event => {
                          setSeason(Number(event.target.value))
                          setEpisode(1)
                        }}
                      >
                        {Array.from({ length: seasons }, (_, index) => index + 1).map(num => (
                          <option key={num} value={num}>{num}</option>
                        ))}
                      </select>
                    ) : (
                      <input
                        type="number"
                        aria-label="Season"
                        min="1"
                        value={season}
                        onChange={event => setSeason(Math.max(1, Number(event.target.value) || 1))}
                      />
                    )}
                  </label>
                  <label>
                    <span>Episode</span>
                    <input
                      type="number"
                      aria-label="Episode"
                      min="1"
                      value={episode}
                      onChange={event => setEpisode(Math.max(1, Number(event.target.value) || 1))}
                    />
                  </label>
                </>
              )}
              <button type="button" className="secondary" aria-label="Close player" onClick={() => setPlayerOpen(false)}>
                <X size={16} /> Close
              </button>
            </div>
          </div>
          <div className="inline-player-frame">
            <iframe
              key={embedUrl}
              src={embedUrl}
              title={item.name}
              allow="autoplay; encrypted-media; picture-in-picture; fullscreen"
              allowFullScreen
            />
          </div>
        </section>
      )}
      <Providers regions={regions} region={region} onRegionChange={handleRegionChange} titleName={item.name} homepage={homepage} />
      {cast.length > 0 && <><h2>Explore the cast</h2><People people={cast} /></>}
      {planning && <Screening item={item} minutes={minutes} onClose={() => setPlanning(false)} />}
    </>
  )
}

function Artist({ data, actions }) {
  const [type, setType] = useState('')
  const { artist, titles } = data
  const work = titles.filter(title => !type || title.type === type)
  return (
    <>
      <section className="artist">
        {artist.portrait && <img src={artist.portrait} alt="" />}
        <div><span className="eyebrow">{artist.role || 'Filmography'}</span>
          <h1>{artist.name}</h1>
          <div className="actions">
            {[['', 'All credits'], ['movie', 'Movies'], ['tv', 'TV shows']].map(([value, label]) =>
              <button key={label} aria-pressed={type === value} className={type === value ? 'primary' : 'secondary'}
                onClick={() => setType(value)}>{label}</button>)}
          </div>
        </div>
      </section>
      {work.length ? <TitleCards grid titles={work} {...actions} /> : <p>No credits in this format.</p>}
    </>
  )
}

function Search({ data, page, query, setPage, actions }) {
  const people = data.people || []
  const titles = data.titles || []
  return (
    <>
      {people.length > 0 && <><h2>People</h2><People people={people} /></>}
      {titles.length > 0 && <TitleCards title="Movies & TV shows" grid titles={titles} {...actions} />}
      {!titles.length && !people.length && <p>No matches for “{query}”.</p>}
      {data.pages > 1 && <div className="actions pagination">
        <button className="secondary" disabled={page <= 1} onClick={() => setPage(page - 1)}><ChevronLeft size={16} /> Previous</button>
        <span>{page} / {data.pages}</span>
        <button className="secondary" disabled={page >= data.pages} onClick={() => setPage(page + 1)}>Next <ChevronRight size={16} /></button>
      </div>}
    </>
  )
}

export default function Explore({ view, fallback, hasAccess, ...actions }) {
  const [params, setParams] = useSearchParams()
  const { state } = useLocation()
  const navigate = useNavigate()
  const query = (params.get('q') || '').trim()
  const page = Number(params.get('page')) || 1
  const id = params.get('id')
  const type = params.get('type')
  const searching = view === 'search'
  const [attempt, setAttempt] = useState(0)
  const [data, setData] = useState()
  useEffect(() => {
    if (searching && !query) return
    const controller = new AbortController()
    const timer = setTimeout(() => {
      catalog(searching ? { action: view, q: query, page } : { action: view, type, id }, controller.signal)
        .then(result => { if (!controller.signal.aborted) setData(result) })
        .catch(() => { if (!controller.signal.aborted) setData(null) })
    }, searching ? 320 : 0)
    return () => { clearTimeout(timer); controller.abort() }
  }, [view, searching, query, page, id, type, attempt])

  const cached = fallback.filter(item => item.name.toLowerCase().includes(query.toLowerCase()))
  const cachedTitle = fallback.find(item => item.type === type && item.id === Number(id))
  return (
    <section className="explore">
      {!searching && <button className="return" onClick={() => state?.back ? navigate(-1) : navigate('/')}>
        <ArrowLeft size={17} /> {state?.back ? 'Back' : 'Discover'}
      </button>}
      {data === null && <p className="notice" role="alert">Live details are unavailable. <button onClick={() => {
        setData(undefined)
        setAttempt(attempt + 1)
      }}>Retry</button></p>}
      {searching && !query ? <p>Search by title or person.</p> :
        data === undefined ? <p role="status">{searching ? 'Searching…' : 'Loading details…'}</p> :
          searching ? <Search data={data || { titles: cached }} query={query} page={page} actions={actions}
            setPage={number => setParams({ view, q: query, page: number })} /> :
            view === 'title' && (data || cachedTitle) ? <Title key={type + id} details={data || { item: cachedTitle, cast: [], regions: {}, backdrop: cachedTitle.image }} actions={actions} hasAccess={hasAccess} /> :
              data && <Artist data={data} actions={actions} />}
    </section>
  )
}
