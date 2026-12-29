import { useState } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { ArrowRight, Bookmark, Check, ChevronLeft, Play, Shuffle, Star, Swords, Trophy, Undo2 } from 'lucide-react'
import { playerUrl, titleUrl } from '../../catalog'
import { tags } from '../../recommendations'
import { bracket, contenders, draw } from '../../showdown'
import './Showdown.css'

function restore(key) {
  try {
    const state = JSON.parse(sessionStorage.getItem(key))
    if (state?.lineup?.every(title => title?.id && title?.name) && Array.isArray(state.votes)
      && bracket(state.lineup, state.votes)) return state
  } catch { /* Storage can be unavailable in private browsing. */ }
  return null
}

function Still({ title }) {
  return <img key={playerUrl(title)} src={title.image || title.poster} alt=""
    onError={event => { event.currentTarget.hidden = true }} />
}

function Caption({ title }) {
  return <>
    <div className="metadata">
      {title.rating && <b><Star size={15} fill="currentColor" />{title.rating}</b>}
      {title.year && <span>{title.year}</span>}
      <span>{title.type === 'movie' ? 'Movie' : 'TV show'}</span>
    </div>
    <h2>{title.name}</h2>
    <p>{tags(title).slice(0, 3).join(' · ')}</p>
  </>
}

export default function Showdown({ titles, user, saved, diary, loading, onToggle }) {
  const { pathname, search } = useLocation()
  const key = 'cineverse:showdown:' + (user?.uid || 'guest')
  const [game, setGame] = useState(() => restore(key))
  const [source, setSource] = useState(game?.source || 'movie')
  const [size, setSize] = useState(game?.lineup.length || 4)
  const pool = contenders(source === 'saved' ? saved : titles, source, diary)
  const match = game && bracket(game.lineup, game.votes)
  const winner = match?.winner
  const inList = winner && saved.some(item => playerUrl(item) === playerUrl(winner))
  const back = { home: pathname + search }

  function save(state) {
    setGame(state)
    try {
      if (state) sessionStorage.setItem(key, JSON.stringify(state))
      else sessionStorage.removeItem(key)
    } catch { /* The current round still works in memory. */ }
  }

  function start() {
    if (pool.length >= size) save({ source, lineup: draw(pool, size), votes: [] })
  }

  return (
    <section className="showdown">
      <div className="show-heading">
        <div>
          <span className="eyebrow"><Swords size={18} /> Showdown</span>
          <h1>{winner ? 'Tonight’s winner' : match ? 'Which would you watch?' : 'Let the best pick win.'}</h1>
        </div>
        {game && <div className="actions">
          <button disabled={!game.votes.length} onClick={() => save({ ...game, votes: game.votes.slice(0, -1) })}><Undo2 size={16} /> Undo</button>
          <button onClick={() => save(null)}><ChevronLeft size={17} /> Start over</button>
        </div>}
      </div>
      {!game ? <div className="setup">
        <div className="night-options">
          <p>Pick a favorite from each pair. The winners go head to head until one title remains.</p>
          <fieldset>
            <legend>Choose a pool</legend>
            {[['movie', 'Movies'], ['tv', 'TV shows'], ['saved', 'My watchlist']].map(([id, label]) =>
              <button key={id} aria-pressed={source === id} onClick={() => {
                setSource(id)
                if (id === 'saved' && saved.length < size) setSize(2)
              }}>{label}</button>)}
          </fieldset>
          <fieldset>
            <legend>Contenders</legend>
            {[2, 4, 8].map(count => <button key={count} aria-pressed={size === count}
              disabled={count > pool.length} onClick={() => setSize(count)}>{count} titles</button>)}
          </fieldset>
          {source === 'saved' && !user ? <Link className="primary" to="/login" state={{ from: '/home?view=showdown' }}>Sign in for your watchlist</Link> :
            <button className="primary" disabled={pool.length < size} onClick={start}><Shuffle size={18} /> Draw {size} titles</button>}
          <small role="status">{loading && source !== 'saved' ? 'Finding contenders…' : pool.length < size
            ? 'Choose a smaller draw or another pool.' : size - 1 + (size === 2 ? ' choice' : ' choices') + ' · Watched titles excluded'}</small>
        </div>
        <div className="show-posters" aria-hidden="true">
          {(pool.length ? pool : titles).filter(item => item.poster || item.image).slice(0, 3).map(title =>
            <img key={playerUrl(title)} src={title.poster || title.image} alt="" />)}
        </div>
      </div> : winner ? <article className="winner" aria-live="polite">
        <Still title={winner} />
        <div>
          <Trophy size={40} color="var(--mint)" />
          <Caption title={winner} />
          <div className="actions">
            <Link to={playerUrl(winner)} state={back} className="primary"><Play size={17} fill="currentColor" /> Trailer</Link>
            <Link to={titleUrl(winner)} state={{ back: true }} className="secondary">Where to watch</Link>
            <button className="secondary" aria-pressed={inList} onClick={() => onToggle(winner)}>
              {inList ? <Check size={17} /> : <Bookmark size={17} />}{inList ? 'Saved' : 'Watchlist'}
            </button>
          </div>
        </div>
      </article> : <>
        <div className="round" aria-live="polite">
          <b>{match.stage}</b><progress value={game.votes.length} max={match.total} aria-label="Choices made" />
          <span>Pick {game.votes.length + 1} of {match.total}</span>
        </div>
        <div className="duel">
          {match.pair.map((title, side) => (
            <article key={playerUrl(title)}>
              <Still title={title} />
              <div>
                <Caption title={title} />
                <div className="actions">
                  <button aria-label={'Pick ' + title.name} className="primary"
                    onClick={() => save({ ...game, votes: [...game.votes, side] })}>
                    Pick this <ArrowRight size={17} />
                  </button>
                  <Link className="secondary" to={playerUrl(title)} state={back}><Play size={16} /> Trailer</Link>
                </div>
              </div>
            </article>
          ))}
          <b aria-hidden="true">VS</b>
        </div>
      </>}
    </section>
  )
}
