import { useState } from 'react'
import { Link, useLocation, useSearchParams } from 'react-router-dom'
import { Bookmark, BookmarkCheck, Dices, Play, Sparkles, Star, Tv, Users, WandSparkles } from 'lucide-react'
import { moods, recommend, tags } from '../../recommendations'
import { playerUrl, titleUrl } from '../../catalog'
import TitleCards from '../../components/TitleCards/TitleCards'
import WatchParty from './WatchParty'

function Mood({ title, current, choose }) {
  return (
    <fieldset>
      <legend>{title}</legend>
      {Object.keys(moods).map(mood =>
        <button key={mood} aria-pressed={current === mood} onClick={() => choose(mood)}>{mood}</button>)}
    </fieldset>
  )
}

export default function MovieNight({ titles, loading, user, saved, diary, onToggle, onLog }) {
  const [params, setParams] = useSearchParams()
  const { pathname, search } = useLocation()
  const roomCode = params.get('room') || ''
  const [partyOpen, setPartyOpen] = useState(Boolean(roomCode))
  const [partySeed, setPartySeed] = useState(null)
  const watchlistOnly = params.get('pool') === 'saved'
  const first = params.get('mood') || 'Anything'
  const second = params.get('friend')
  const type = params.get('format') || ''
  const selection = params.get('pick')
  const pool = watchlistOnly ? saved : titles
  const matches = recommend(pool, { diary, saved, preferences: [first, second], type })
  const index = Math.max(0, matches.findIndex(match => playerUrl(match.item) === selection))
  const match = matches[index]
  const item = match?.item
  const inList = item && saved.some(entry => playerUrl(entry) === playerUrl(item))
  const SaveIcon = inList ? BookmarkCheck : Bookmark
  const other = matches.filter(entry => entry !== match).slice(0, 12).map(entry => entry.item)
  const together = second && second !== 'Anything' && first !== 'Anything'

  function change(key, value) {
    const next = new URLSearchParams(params)
    next.delete('pick')
    if (value) next.set(key, value)
    else next.delete(key)
    setParams(next, { replace: true })
  }

  function setRoomParam(code) {
    const next = new URLSearchParams(params)
    if (code) next.set('room', code)
    else next.delete('room')
    setParams(next, { replace: true })
  }

  function openWatchParty(seedItem = null) {
    setPartySeed(seedItem)
    setPartyOpen(true)
  }

  const showingParty = partyOpen || Boolean(roomCode)

  return (
    <section className="movie-night">
      <div className="night-heading">
        <div>
          <span className="eyebrow"><WandSparkles size={16} /> Movie night</span>
          <h1>What fits tonight?</h1>
          <p>Mix moods, start a synced watch party with friends, and chat live while watching together.</p>
        </div>
        <div className="actions">
          <button
            className={showingParty ? 'primary' : 'secondary'}
            aria-pressed={showingParty}
            onClick={() => {
              if (showingParty && !roomCode) setPartyOpen(false)
              else openWatchParty(item || null)
            }}
          >
            <Tv size={18} />{showingParty ? 'Watch party' : 'Watch together'}
          </button>
          {!showingParty && (
            <button className="secondary" aria-pressed={!!second} onClick={() => change('friend', second ? null : 'Anything')}>
              <Users size={18} />{second ? 'Switch to solo' : 'Add a friend'}
            </button>
          )}
        </div>
      </div>

      {showingParty ? (
        <WatchParty
          user={user}
          roomCode={roomCode}
          initialTitle={partySeed || item || titles[0]}
          titles={titles}
          onRoomChange={code => {
            setRoomParam(code)
            if (!code) setPartyOpen(false)
          }}
        />
      ) : (
      <>
      <div className="night-layout">
        <div className="night-options">
          <fieldset>
            <legend>Format</legend>
            {[['', 'Either'], ['movie', 'Movie'], ['tv', 'TV show']].map(([value, label]) =>
              <button key={label} aria-pressed={type === value} onClick={() => change('format', value)}>{label}</button>)}
          </fieldset>
          <Mood title="Your mood" current={first} choose={value => change('mood', value)} />
          {second && <Mood title="Friend’s mood" current={second} choose={value => change('friend', value)} />}
          {(saved.length > 0 || watchlistOnly) && <label>
            <input type="checkbox" checked={watchlistOnly} onChange={event => change('pool', event.target.checked ? 'saved' : null)} />
            Only from my watchlist
          </label>}
        </div>
        {item ? <article className="night-result" aria-live="polite">
          {(item.image || item.poster) && <img key={playerUrl(item)} src={item.image || item.poster} alt="" onError={event => { event.currentTarget.hidden = true }} />}
          <div>
            <span className="eyebrow"><Sparkles size={16} />
              {together ? match.fit.length === 2 ? 'Matches both moods' : 'Closest match' : 'Tonight’s pick'}
            </span>
            <h2><Link to={titleUrl(item)} state={{ back: true }}>{item.name} ↗</Link></h2>
            <div className="metadata">
              {item.rating && <b><Star size={15} fill="currentColor" /> {item.rating}</b>}
              {item.year && <span>{item.year}</span>}<span>{item.type === 'tv' ? 'TV show' : 'Movie'}</span>
              {tags(item).length > 0 && <span>{tags(item).slice(0, 3).join(' · ')}</span>}
            </div>
            <p>{item.description}</p>
            {(match.fit.length > 0 || match.reason) && <small>
              {match.fit.length > 0 && 'Fits ' + [...new Set(match.fit)].join(' + ') + '. '}{match.reason}
            </small>}
            <div className="actions">
              <Link className="primary" to={playerUrl(item)} state={{ home: pathname + search }}><Play size={16} fill="currentColor" /> Trailer</Link>
              <button className="secondary" onClick={() => openWatchParty(item)}><Users size={16} /> Watch together</button>
              {matches.length > 1 && <button className="secondary" onClick={() => change('pick', playerUrl(matches[(index + 1) % matches.length].item))}>
                <Dices size={18} /> Pick again
              </button>}
              <button className="secondary" aria-pressed={inList} aria-label={inList ? 'Remove from watchlist' : 'Save to watchlist'} onClick={() => onToggle(item)}><SaveIcon size={18} /></button>
              <button className="log-action" onClick={() => onLog(item)}><Star size={16} /> Rate</button>
            </div>
          </div>
        </article> : <div className="night-empty" role="status">{loading ? 'Finding a match…' : 'No unseen matches. Try a different mood or format.'}</div>}
      </div>
      {other.length > 0 && <TitleCards title="More picks for tonight" titles={other} saved={saved} onToggle={onToggle} onLog={onLog} diary={diary} />}
      </>
      )}
    </section>
  )
}
