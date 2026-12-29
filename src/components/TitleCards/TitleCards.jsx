import { useRef, useState } from 'react'
import { Bookmark, BookmarkCheck, ChevronRight, Film, Play, Star, TrendingUp } from 'lucide-react'
import { Link, useLocation } from 'react-router-dom'
import { playerUrl, titleUrl } from '../../catalog'
import './TitleCards.css'

function Poster({ item }) {
  const [broken, setBroken] = useState(false)
  const image = broken ? item.image : item.poster || item.image
  return (
    <div className="card-image">
      <Film size={32} />
      {image && <img src={image} loading="lazy" alt="" onError={event => {
        if (image === item.image) event.currentTarget.hidden = true
        else setBroken(true)
      }} />}
      {item.rating && <span className="rating"><Star size={12} fill="currentColor" />{item.rating}</span>}
    </div>
  )
}

export default function TitleCards({ title, titles, saved, onToggle, grid, trending, diary, onLog, history }) {
  const { search, pathname } = useLocation()
  const [expanded, setExpanded] = useState(false)
  const section = useRef(null)

  return (
    <section className="title-cards" ref={section}>
      {title && <div className="row-header">
        <h2>{trending && <TrendingUp size={25} />}{title}</h2>
        {!grid && titles.length > 6 && <button aria-expanded={expanded} onClick={() => {
          if (expanded) section.current.scrollIntoView()
          setExpanded(!expanded)
        }}>{expanded ? 'Show less' : 'View all'} <ChevronRight size={17} /></button>}
      </div>}
      <div className={grid || expanded ? 'card-grid' : 'card-list'}>
        {titles.map(item => {
          const url = playerUrl(item)
          const inList = saved.some(entry => playerUrl(entry) === url)
          const entry = diary.find(record => playerUrl(record) === url)
          const Icon = inList ? BookmarkCheck : Bookmark
          return (
            <article className="card" key={url}>
              <Link to={titleUrl(item)} state={{ back: true }} aria-label={'Details for ' + item.name}>
                <Poster item={item} />
                <h3>{item.name}</h3>
                <p>{item.year && item.year + ' · '}{item.type === 'tv' ? 'TV Show' : 'Movie'}</p>
              </Link>
              <button className="save" aria-label={(inList ? 'Remove ' : 'Add ') + item.name + (inList ? ' from watchlist' : ' to watchlist')}
                aria-pressed={inList} onClick={() => onToggle(item)}><Icon size={17} /></button>
              <div className="poster-tools">
              <Link to={url} state={{ home: pathname + search, back: true }} className="trailer" aria-label={'Trailer for ' + item.name}>
                <Play size={13} fill="currentColor" /> Trailer
              </Link>
              <button className={'log-action' + (entry ? ' logged' : '')}
                onClick={() => onLog(item)} aria-label={(entry ? 'Edit diary entry for ' : 'Rate ') + item.name}>
                <Star size={14} fill={entry?.score ? 'currentColor' : 'none'} />
                {entry ? entry.score ? entry.score + '/5 · Edit' : 'Watched · Edit' : 'Rate'}
              </button>
              </div>
              {history && entry && <>
                <time dateTime={new Date(entry.watchedAt).toISOString()}>{new Date(entry.watchedAt).toLocaleDateString(undefined, { dateStyle: 'medium' })}</time>
                {entry.note && <span className="diary-note">{entry.note}</span>}
              </>}
            </article>
          )
        })}
      </div>
    </section>
  )
}
