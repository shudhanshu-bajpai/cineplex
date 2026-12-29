import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { toast } from 'react-toastify'
import {
  Check, Copy, Film, LogOut, MessageSquare, Pause, Play, RefreshCw, RotateCcw, Send, SkipForward, Users,
} from 'lucide-react'
import { catalog, titleUrl } from '../../catalog'
import './WatchParty.css'

const REACTIONS = ['🍿', '🔥', '😂', '😱', '❤️', '👏']

function getTabMemberId() {
  try {
    let id = sessionStorage.getItem('cineverse:party:memberId')
    if (!id) {
      id = 'm_' + Math.random().toString(36).slice(2, 10)
      sessionStorage.setItem('cineverse:party:memberId', id)
    }
    return id
  } catch {
    return 'm_' + Math.random().toString(36).slice(2, 10)
  }
}

let ytApiPromise
function loadYouTubeApi() {
  if (typeof window === 'undefined') return Promise.resolve(null)
  if (window.YT?.Player) return Promise.resolve(window.YT)
  if (!ytApiPromise) {
    ytApiPromise = new Promise(resolve => {
      const prev = window.onYouTubeIframeAPIReady
      window.onYouTubeIframeAPIReady = () => {
        prev?.()
        resolve(window.YT)
      }
      const script = document.createElement('script')
      script.src = 'https://www.youtube.com/iframe_api'
      script.async = true
      document.head.appendChild(script)
    })
  }
  return ytApiPromise
}

async function postParty(payload) {
  const response = await fetch('/api/party', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  })
  const data = await response.json().catch(() => ({}))
  if (!response.ok) throw new Error(data.error || 'Watch party request failed')
  return data
}

function formatClock(timestamp) {
  return new Date(timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
}

function formatDuration(sec) {
  const total = Math.max(0, Math.floor(sec || 0))
  const m = Math.floor(total / 60)
  const s = total % 60
  return `${m}:${String(s).padStart(2, '0')}`
}

export default function WatchParty({ user, roomCode, initialTitle, titles, onRoomChange }) {
  const memberId = useMemo(getTabMemberId, [])
  const defaultName = user?.displayName || user?.email?.split('@')[0] || (() => {
    try { return localStorage.getItem('cineverse:party:name') || '' } catch { return '' }
  })()

  const [displayName, setDisplayName] = useState(defaultName)
  const [joinInput, setJoinInput] = useState(roomCode || '')
  const [room, setRoom] = useState(null)
  const [busy, setBusy] = useState(false)
  const [copied, setCopied] = useState(false)
  const [chatText, setChatText] = useState('')
  const [error, setError] = useState('')
  const [playerReady, setPlayerReady] = useState(false)

  const playerHostRef = useRef(null)
  const ytPlayerRef = useRef(null)
  const chatEndRef = useRef(null)
  const latestPlaybackRef = useRef(null)

  const saveName = name => {
    try { localStorage.setItem('cineverse:party:name', name) } catch { /* ignore */ }
  }

  const syncLocalPlayer = useCallback(playback => {
    if (!playback) return
    latestPlaybackRef.current = playback
    const player = ytPlayerRef.current
    if (!player || typeof player.seekTo !== 'function') return
    const elapsed = playback.playing ? Math.max(0, (Date.now() - playback.updatedAt) / 1000) : 0
    const target = Math.max(0, (playback.position || 0) + elapsed)
    const current = typeof player.getCurrentTime === 'function' ? player.getCurrentTime() : 0
    if (Math.abs(current - target) > 1.8) {
      player.seekTo(target, true)
    }
    if (playback.playing) player.playVideo?.()
    else player.pauseVideo?.()
  }, [])

  // Fetch YouTube video key for a title
  async function attachVideoKey(title) {
    if (!title) return null
    if (title.videoKey) return title
    try {
      const data = await catalog({ id: title.id, type: title.type })
      return { ...title, videoKey: data?.video?.key || null }
    } catch {
      return title
    }
  }

  async function handleCreate(targetTitle = initialTitle || titles[0]) {
    const name = displayName.trim() || 'Host'
    saveName(name)
    setBusy(true)
    setError('')
    try {
      const prepared = await attachVideoKey(targetTitle)
      const created = await postParty({
        action: 'create',
        memberId,
        name,
        title: prepared,
      })
      setRoom(created)
      onRoomChange(created.code)
      toast.success(`Watch party ${created.code} created!`)
    } catch (err) {
      setError(err.message)
    } finally {
      setBusy(false)
    }
  }

  const handleJoin = useCallback(async codeToJoin => {
    const code = String(codeToJoin || joinInput).trim().toUpperCase()
    if (code.length !== 6) {
      setError('Enter a valid 6-character room code.')
      return
    }
    const name = displayName.trim() || 'Guest'
    saveName(name)
    setBusy(true)
    setError('')
    try {
      const joined = await postParty({
        action: 'join',
        room: code,
        memberId,
        name,
      })
      setRoom(joined)
      onRoomChange(joined.code)
    } catch (err) {
      setError(err.message)
    } finally {
      setBusy(false)
    }
  }, [displayName, joinInput, memberId, onRoomChange])

  // Auto-join if opened via invite link (?view=night&room=CODE)
  useEffect(() => {
    if (!roomCode || room?.code === roomCode) return
    setJoinInput(roomCode)
    if (displayName.trim()) {
      handleJoin(roomCode)
    }
  }, [roomCode, room?.code, displayName, handleJoin])

  // Connect SSE stream when inside a room
  useEffect(() => {
    if (!room?.code) return
    const name = encodeURIComponent(displayName.trim() || 'Guest')
    const url = `/api/party?room=${room.code}&stream=1&memberId=${encodeURIComponent(memberId)}&name=${name}`
    const source = new EventSource(url)

    source.addEventListener('state', event => {
      const data = JSON.parse(event.data)
      setRoom(data)
      syncLocalPlayer(data.playback)
    })
    source.addEventListener('members', event => {
      const members = JSON.parse(event.data)
      setRoom(current => current ? { ...current, members } : current)
    })
    source.addEventListener('chat', event => {
      const message = JSON.parse(event.data)
      setRoom(current => {
        if (!current) return current
        if (current.messages.some(m => m.id === message.id)) return current
        return { ...current, messages: [...current.messages, message] }
      })
    })
    source.addEventListener('playback', event => {
      const playback = JSON.parse(event.data)
      setRoom(current => current ? { ...current, playback } : current)
      syncLocalPlayer(playback)
    })
    source.addEventListener('title', event => {
      const { title, playback } = JSON.parse(event.data)
      setRoom(current => current ? { ...current, title, playback } : current)
      syncLocalPlayer(playback)
    })

    return () => source.close()
  }, [room?.code, memberId, displayName, syncLocalPlayer])

  // Initialize / update YouTube IFrame Player whenever videoKey changes
  const videoKey = room?.title?.videoKey || null
  useEffect(() => {
    if (!videoKey || !playerHostRef.current) {
      setPlayerReady(false)
      return
    }
    let cancelled = false
    setPlayerReady(false)

    loadYouTubeApi().then(YT => {
      if (cancelled || !YT?.Player || !playerHostRef.current) return
      if (ytPlayerRef.current) {
        try { ytPlayerRef.current.destroy() } catch { /* ignore */ }
        ytPlayerRef.current = null
      }
      ytPlayerRef.current = new YT.Player(playerHostRef.current, {
        videoId: videoKey,
        playerVars: {
          rel: 0,
          modestbranding: 1,
          playsinline: 1,
        },
        events: {
          onReady: () => {
            if (cancelled) return
            setPlayerReady(true)
            syncLocalPlayer(latestPlaybackRef.current)
          },
        },
      })
    })

    return () => {
      cancelled = true
      if (ytPlayerRef.current) {
        try { ytPlayerRef.current.destroy() } catch { /* ignore */ }
        ytPlayerRef.current = null
      }
    }
  }, [videoKey, syncLocalPlayer])

  // Auto-scroll chat to latest message
  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' })
  }, [room?.messages?.length])

  async function sendPlayback(playing, positionOverride) {
    if (!room) return
    const player = ytPlayerRef.current
    const current = typeof positionOverride === 'number'
      ? positionOverride
      : (typeof player?.getCurrentTime === 'function' ? player.getCurrentTime() : room.playback?.position || 0)
    try {
      await postParty({
        action: 'playback',
        room: room.code,
        memberId,
        name: displayName.trim() || 'Guest',
        playing,
        position: Math.max(0, current),
      })
    } catch (err) {
      toast.error(err.message)
    }
  }

  async function handleSwitchTitle(titleId) {
    const picked = titles.find(t => `${t.type}:${t.id}` === titleId)
    if (!picked || !room) return
    setBusy(true)
    try {
      const prepared = await attachVideoKey(picked)
      await postParty({
        action: 'title',
        room: room.code,
        memberId,
        name: displayName.trim() || 'Guest',
        title: prepared,
      })
    } catch (err) {
      toast.error(err.message)
    } finally {
      setBusy(false)
    }
  }

  async function handleSendChat(event, overrideText) {
    event?.preventDefault()
    const text = (overrideText ?? chatText).trim()
    if (!text || !room) return
    if (overrideText === undefined) setChatText('')
    try {
      await postParty({
        action: 'chat',
        room: room.code,
        memberId,
        name: displayName.trim() || 'Guest',
        text,
      })
    } catch (err) {
      toast.error(err.message)
    }
  }

  async function handleLeave() {
    if (room) {
      await postParty({
        action: 'leave',
        room: room.code,
        memberId,
        name: displayName.trim() || 'Guest',
      }).catch(() => {})
    }
    setRoom(null)
    onRoomChange(null)
  }

  function handleCopyInvite() {
    if (!room) return
    const invite = `${window.location.origin}${window.location.pathname}?view=night&room=${room.code}`
    navigator.clipboard?.writeText(invite).then(() => {
      setCopied(true)
      toast.success('Invite link copied!')
      setTimeout(() => setCopied(false), 2000)
    }).catch(() => {
      toast.info(`Share code: ${room.code}`)
    })
  }

  if (!room) {
    return (
      <section className="watch-party-lobby">
        <div className="party-lobby-card">
          <span className="eyebrow"><Users size={16} /> Watch together</span>
          <h2>Start or join a live watch party</h2>
          <p>Watch trailers in sync with friends and chat in real time. Share a 6-character room code or invite link.</p>

          <label className="party-name-field">
            <span>Your display name</span>
            <input
              type="text"
              maxLength={32}
              value={displayName}
              onChange={event => setDisplayName(event.target.value)}
              placeholder="Enter your name"
            />
          </label>

          <div className="party-lobby-actions">
            <button
              type="button"
              className="primary"
              disabled={busy || (!initialTitle && !titles.length)}
              onClick={() => handleCreate(initialTitle || titles[0])}
            >
              <Play size={16} fill="currentColor" />
              {initialTitle ? `Start party with ${initialTitle.name}` : 'Start a watch party'}
            </button>

            <form className="party-join-form" onSubmit={event => { event.preventDefault(); handleJoin() }}>
              <input
                type="text"
                maxLength={6}
                value={joinInput}
                onChange={event => setJoinInput(event.target.value.toUpperCase())}
                placeholder="Room code (e.g. A7K2Q9)"
                aria-label="Room code"
              />
              <button type="submit" className="secondary" disabled={busy || joinInput.trim().length < 6}>
                Join room
              </button>
            </form>
          </div>
          {error && <p className="party-error" role="alert">{error}</p>}
        </div>
      </section>
    )
  }

  const currentTitle = room.title
  const playback = room.playback || { playing: false, position: 0 }

  return (
    <section className="watch-party">
      <div className="party-topbar">
        <div className="party-room-badges">
          <span className="party-code-badge">Room <strong>{room.code}</strong></span>
          <span className="party-count-badge">
            <Users size={15} /> {room.members.length} watching
          </span>
          <button type="button" className="secondary party-small-btn" onClick={handleCopyInvite}>
            {copied ? <Check size={15} /> : <Copy size={15} />}
            {copied ? 'Copied link' : 'Copy invite link'}
          </button>
        </div>

        <button type="button" className="secondary party-small-btn" onClick={handleLeave}>
          <LogOut size={15} /> Leave room
        </button>
      </div>

      <div className="party-stage">
        <div className="party-screen-col">
          <div className="party-video-shell">
            {currentTitle?.videoKey ? (
              <div ref={playerHostRef} className="party-yt-mount" />
            ) : (
              <div className="party-no-video">
                <Film size={32} />
                <p>No playable trailer found for {currentTitle?.name || 'this title'}. Pick another title below.</p>
              </div>
            )}
          </div>

          <div className="party-sync-bar">
            <div className="party-sync-controls">
              <button
                type="button"
                className="primary party-small-btn"
                disabled={!playerReady}
                onClick={() => sendPlayback(!playback.playing)}
              >
                {playback.playing ? <Pause size={15} /> : <Play size={15} fill="currentColor" />}
                {playback.playing ? 'Pause all' : 'Play all'}
              </button>
              <button
                type="button"
                className="secondary party-small-btn"
                disabled={!playerReady}
                onClick={() => {
                  const pos = ytPlayerRef.current?.getCurrentTime?.() || playback.position || 0
                  sendPlayback(playback.playing, Math.max(0, pos - 10))
                }}
              >
                <RotateCcw size={14} /> -10s
              </button>
              <button
                type="button"
                className="secondary party-small-btn"
                disabled={!playerReady}
                onClick={() => {
                  const pos = ytPlayerRef.current?.getCurrentTime?.() || playback.position || 0
                  sendPlayback(playback.playing, pos + 10)
                }}
              >
                <SkipForward size={14} /> +10s
              </button>
              <button
                type="button"
                className="secondary party-small-btn"
                disabled={!playerReady}
                onClick={() => syncLocalPlayer(playback)}
              >
                <RefreshCw size={14} /> Sync
              </button>
            </div>

            <span className="party-sync-status">
              {playback.playing ? 'Playing' : 'Paused'} · {formatDuration(playback.position)}
              {playback.by ? ` · by ${playback.by}` : ''}
            </span>
          </div>

          <div className="party-now-playing">
            <div>
              <h3>{currentTitle?.name || 'Choose a movie'}</h3>
              {currentTitle && (
                <Link to={titleUrl(currentTitle)} state={{ back: true }} className="party-details-link">
                  Details &amp; Where to watch ↗
                </Link>
              )}
            </div>

            {titles.length > 0 && (
              <label className="party-picker">
                <span>Switch title</span>
                <select
                  disabled={busy}
                  value={currentTitle ? `${currentTitle.type}:${currentTitle.id}` : ''}
                  onChange={event => handleSwitchTitle(event.target.value)}
                >
                  {!currentTitle && <option value="">Select a title…</option>}
                  {titles.slice(0, 30).map(item => (
                    <option key={`${item.type}:${item.id}`} value={`${item.type}:${item.id}`}>
                      {item.name}{item.year ? ` (${item.year})` : ''}
                    </option>
                  ))}
                </select>
              </label>
            )}
          </div>

          <div className="party-members">
            <span className="party-members-label">In this room:</span>
            {room.members.map(member => (
              <span key={member.id} className={'party-member-pill' + (member.id === memberId ? ' me' : '')}>
                {member.name}{member.id === room.hostId ? ' ★' : ''}
              </span>
            ))}
          </div>
        </div>

        <aside className="party-chat" aria-label="Watch party chat">
          <div className="party-chat-header">
            <MessageSquare size={16} />
            <strong>Live chat</strong>
          </div>

          <div className="party-messages">
            {room.messages.map(msg => (
              msg.system ? (
                <div key={msg.id} className="party-msg system">
                  <span>{msg.text}</span>
                </div>
              ) : (
                <div key={msg.id} className={'party-msg' + (msg.memberId === memberId ? ' mine' : '')}>
                  <div className="party-msg-meta">
                    <strong>{msg.name}</strong>
                    <time>{formatClock(msg.at)}</time>
                  </div>
                  <p>{msg.text}</p>
                </div>
              )
            ))}
            <div ref={chatEndRef} />
          </div>

          <div className="party-reactions" aria-label="Quick reactions">
            {REACTIONS.map(emoji => (
              <button key={emoji} type="button" onClick={() => handleSendChat(null, emoji)}>
                {emoji}
              </button>
            ))}
          </div>

          <form className="party-chat-form" onSubmit={handleSendChat}>
            <input
              type="text"
              maxLength={400}
              value={chatText}
              onChange={event => setChatText(event.target.value)}
              placeholder="Say something to the room…"
              aria-label="Chat message"
            />
            <button type="submit" className="primary" disabled={!chatText.trim()} aria-label="Send message">
              <Send size={16} />
            </button>
          </form>
        </aside>
      </div>
    </section>
  )
}
