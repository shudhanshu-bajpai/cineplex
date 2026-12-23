import { useEffect, useState } from 'react'
import { Link, useParams, useSearchParams, useLocation } from 'react-router-dom'
import { catalog } from '../../catalog'
import { featured, picks } from '../../assets/cards/Cards_data'
import { ArrowLeft } from 'lucide-react'
import { spotlight } from '../../assets/spotlight'
import './Player.css'

export default function Player() {
  const { id } = useParams()
  const [params] = useSearchParams()
  const type = params.get('type') || 'movie'
  const { state } = useLocation()
  const [video, setVideo] = useState()
  const [failed, setFailed] = useState(false)
  const [attempt, setAttempt] = useState(0)

  useEffect(() => {
    const controller = new AbortController()
    const fallback = [featured, ...spotlight, ...picks].find(item => item.id === Number(id) && item.type === type)
    setVideo(undefined)
    setFailed(false)
    catalog({ id, type }, controller.signal).then(data => {
      if (!controller.signal.aborted) setVideo(data.video || fallback || null)
    }).catch(() => {
      if (controller.signal.aborted) return
      setFailed(true)
      setVideo(fallback || null)
    })
    return () => controller.abort()
  }, [id, type, attempt])

  return (
    <main className="player">
      <Link className="back" to={/^\/(home)?(\?|$)/.test(state?.home) ? state.home : '/'} replace>
        <ArrowLeft size={20} /> Back to CineVerse
      </Link>
      {video === undefined ? <p role="status">Loading trailer…</p> : video ? <>
        <iframe src={'https://www.youtube.com/embed/' + video.key} title={video.name || 'Trailer'}
          allow="encrypted-media; picture-in-picture; fullscreen" allowFullScreen />
        <div className="player-info">
          <span>{video.date}</span>
          <strong>{video.name}</strong>
          <a href={'https://www.youtube.com/watch?v=' + video.key} target="_blank" rel="noreferrer">Watch on YouTube ↗</a>
        </div>
      </> : <>
        <p role="status">{failed ? 'Could not load this trailer.' : 'No trailer is available for this title.'}</p>
        {failed && <button onClick={() => setAttempt(attempt + 1)}>Try again</button>}
      </>}
    </main>
  )
}
