import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { BookOpen, Bookmark, Check, Eye, Star, X } from 'lucide-react'
import { tasteProfile } from '../../recommendations'

export function DiaryEditor({ item, onClose, onSave }) {
  const ref = useRef(null)
  const [score, setScore] = useState(item.score || 0)
  const [note, setNote] = useState(item.note || '')
  useEffect(() => {
    const dialog = ref.current
    dialog.showModal()
    return () => dialog.close()
  }, [])
  return (
    <dialog className="diary-editor" ref={ref} aria-labelledby="log-title" onCancel={onClose}
      onClick={event => { if (event.target === ref.current) onClose() }}>
      <form onSubmit={event => {
        event.preventDefault()
        onSave({ ...item, score, note: note.trim(), watchedAt: item.watchedAt || Date.now() })
      }}>
        <div className="row-header">
          <span className="eyebrow"><BookOpen size={17} /> Watch diary</span>
          <button type="button" aria-label="Close" onClick={onClose}><X size={22} /></button>
        </div>
        <h2 id="log-title">{item.name}</h2>
        <p>{item.year} {item.type === 'tv' ? 'TV show' : 'Movie'}</p>
        <fieldset>
          <legend>Your rating</legend>
          {[1, 2, 3, 4, 5].map(value => (
            <button type="button" key={value} aria-label={'Rate ' + value + ' out of 5'}
              aria-pressed={score === value} onClick={() => setScore(score === value ? 0 : value)}>
              <Star size={30} fill={value <= score ? '#ffcf64' : 'none'} color={value <= score ? '#ffcf64' : '#8191a5'} />
            </button>
          ))}
        </fieldset>
        <label>Personal note
          <textarea rows={3} maxLength={500} value={note} onChange={event => setNote(event.target.value)}
            placeholder="What stayed with you?" />
        </label>
        <p>Saved in this browser for your account.</p>
        <div className="actions">
          <button className="primary" type="submit"><Check size={18} />{item.watchedAt ? 'Save changes' : 'Mark as watched'}</button>
          {item.watchedAt && <button type="button" onClick={() => onSave(null)}>Remove entry</button>}
        </div>
      </form>
    </dialog>
  )
}

export function LibraryHeader({ diary, saved, history }) {
  const { average, genres } = tasteProfile(diary)
  const movies = diary.filter(item => item.type === 'movie').length
  return (
    <>
      <div className="library-intro">
        <div>
          <span className="eyebrow"><Eye size={16} /> Viewing history</span>
          <h1>My library</h1>
          <p>Saved for this account on this browser.</p>
        </div>
        <dl>
          <div><dt>Movies</dt><dd>{movies}</dd></div>
          <div><dt>TV shows</dt><dd>{diary.length - movies}</dd></div>
          <div><dt>Avg. rating</dt><dd>{average || '—'} <Star size={18} color="#ffcf64" fill="#ffcf64" /></dd></div>
        </dl>
        {genres.length > 0 && <div className="taste">
          <h3>Most watched genres</h3>
          {genres.slice(0, 3).map(([genre, count]) => <div key={genre}>
            <span>{genre}</span><div><i style={{ width: count / diary.length * 100 + '%' }} /></div>{count}
          </div>)}
        </div>}
      </div>
      <nav className="library-tabs" aria-label="My library">
        <Link to="?view=list" aria-current={!history ? 'page' : undefined}><Bookmark size={17} /> Watchlist ({saved.length})</Link>
        <Link to="?view=diary" aria-current={history ? 'page' : undefined}><BookOpen size={17} /> Diary ({diary.length})</Link>
      </nav>
    </>
  )
}
