import { useEffect, useState } from 'react'
import { Bookmark, BookmarkCheck, ChevronLeft, ChevronRight, Info, Play, Sparkles, Star } from 'lucide-react'
import { Link, useLocation } from 'react-router-dom'
import { spotlight } from '../../assets/spotlight'
import { playerUrl, titleUrl } from '../../catalog'

const AUTO_ADVANCE_MS = 5500

export default function Spotlight({ saved, onToggle, diary, onLog }) {
  const [index, setIndex] = useState(0)
  const [paused, setPaused] = useState(false)
  const item = spotlight[index]
  const { pathname } = useLocation()
  const inList = saved.some(entry => playerUrl(entry) === playerUrl(item))
  const entry = diary.find(record => playerUrl(record) === playerUrl(item))
  const Icon = inList ? BookmarkCheck : Bookmark

  useEffect(() => {
    if (paused || spotlight.length < 2) return
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return
    const timer = setTimeout(() => {
      setIndex(current => (current + 1) % spotlight.length)
    }, AUTO_ADVANCE_MS)
    return () => clearTimeout(timer)
  }, [index, paused])

  return (
    <section
      className="spotlight"
      aria-label="Spotlight"
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      onFocus={() => setPaused(true)}
      onBlur={event => {
        if (!event.currentTarget.contains(event.relatedTarget)) setPaused(false)
      }}
    >
      <img key={item.id} src={item.image} alt="" />
      <div key={item.id + '-feature'} className="feature" aria-live="polite">
        <span className="eyebrow"><Sparkles size={16} /> Spotlight</span>
        <h1 className={item.name.length > 20 ? 'long-title' : ''}><Link className="featured-link" to={titleUrl(item)} state={{ back: true }} aria-label={'Details for ' + item.name}>{item.name} <Info size={23} /></Link></h1>
        <div className="metadata">
          <b><Star size={16} fill="currentColor" /> {item.rating}</b>
          <span>{item.year}</span><span>{item.duration}</span><span>{item.genres}</span>
        </div>
        <p>{item.description}</p>
        <div className="actions">
          <Link to={playerUrl(item)} state={{ home: pathname }} className="primary">
            <Play size={18} fill="currentColor" /> Watch trailer
          </Link>
          <button className="secondary" aria-pressed={inList} onClick={() => onToggle(item)}>
            <Icon size={18} /> {inList ? 'Saved' : 'Watchlist'}
          </button>
          <button className="circle" aria-label={'Rate ' + item.name} title="Rate or mark watched" onClick={() => onLog(item)}>
            <Star size={19} fill={entry ? '#ffce59' : 'none'} />
          </button>
        </div>
      </div>
      <div className="feature-nav">
        <div className="dots">
          {spotlight.map((movie, i) => <button key={movie.id} aria-label={'Show ' + movie.name}
            aria-pressed={i === index} onClick={() => setIndex(i)} />)}
        </div>
        <button className="circle" aria-label="Previous spotlight" onClick={() => setIndex((index + spotlight.length - 1) % spotlight.length)}><ChevronLeft /></button>
        <button className="circle" aria-label="Next spotlight" onClick={() => setIndex((index + 1) % spotlight.length)}><ChevronRight /></button>
      </div>
    </section>
  )
}
