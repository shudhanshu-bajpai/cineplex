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

function sendYtCommand(iframe, func, args = []) {
  try {
    iframe?.contentWindow?.postMessage(
      JSON.stringify({ event: 'command', func, args }),
      'https://www.youtube.com',
    )
  } catch {
    // Ignore cross-origin frame readiness errors
  }
}

function livePosition(playback) {
  if (!playback) return 0
  const base = Number(playback.position) || 0
  if (!playback.playing || !playback.updatedAt) return base
  return base + Math.max(0, (Date.now() - playback.updatedAt) / 1000)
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
  const initialName = useMemo(() => {
    if (user?.displayName) return user.displayName
    if (user?.email) return user.email.split('@')[0]
    try { return localStorage.getItem('cineverse:party:name') || '' } catch { return '' }
  }, [user])

  const [displayName, setDisplayName] = useState(initialName)
  const [joinedName, setJoinedName] = useState('')
  const [joinInput, setJoinInput] = useState(roomCode || '')
  const [room, setRoom] = useState(null)
  const [busy, setBusy] = useState(false)
  const [copied, setCopied] = useState(false)
  const [chatText, setChatText] = useState('')
  const [error, setError] = useState('')
  const [connected, setConnected] = useState(false)
  const [clockPos, setClockPos] = useState(0)

  const iframeRef = useRef(null)
  const chatEndRef = useRef(null)
  const autoJoinedRef = useRef(false)

  const saveName = name => {
    try { localStorage.setItem('cineverse:party:name', name) } catch { /* ignore */ }
  }

  const syncLocalPlayer = useCallback(playback => {
    if (!playback) return
    const target = livePosition(playback)
    setClockPos(target)
    const frame = iframeRef.current
    if (!frame) return
    sendYtCommand(frame, 'seekTo', [Math.floor(target), true])
    sendYtCommand(frame, playback.playing ? 'playVideo' : 'pauseVideo')
  }, [])

  async function attachVideoKey(title) {
    if (!title) return null
    if (title.videoKey) return title
    try {
      const data = await catalog({ id: title.id, type: title.type })
      return { ...title, videoKey: data?.video?.key || title.key || null }
    } catch {
      return { ...title, videoKey: title.key || null }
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
      setJoinedName(name)
      setRoom(created)
      setClockPos(livePosition(created.playback))
      onRoomChange(created.code)
      toast.success(`Watch party ${created.code} created!`)
    } catch (err) {
      setError(err.message)
    } finally {
      setBusy(false)
    }
  }

  const handleJoin = useCallback(async (codeToJoin, explicitName) => {
    const code = String(codeToJoin || joinInput).trim().toUpperCase()
    if (code.length !== 6) {
      setError('Enter a valid 6-character room code.')
      return
    }
    const name = (explicitName ?? displayName).trim() || 'Guest'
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
      setJoinedName(name)
      setRoom(joined)
      setClockPos(livePosition(joined.playback))
      onRoomChange(joined.code)
    } catch (err) {
      setError(err.message)
    } finally {
      setBusy(false)
    }
  }, [displayName, joinInput, memberId, onRoomChange])

  // Auto-join ONCE when arriving via an invite link and a display name is already known
  useEffect(() => {
    if (!roomCode || room || autoJoinedRef.current) return
    setJoinInput(roomCode)
    if (initialName.trim()) {
      autoJoinedRef.current = true
      handleJoin(roomCode, initialName)
    }
  }, [roomCode, room, initialName, handleJoin])

  // Connect SSE stream (+ fallback polling if SSE drops)
  useEffect(() => {
    if (!room?.code) return
    const activeCode = room.code
    const activeName = encodeURIComponent(joinedName || 'Guest')
    const url = `/api/party?room=${activeCode}&stream=1&memberId=${encodeURIComponent(memberId)}&name=${activeName}`
    const source = new EventSource(url)

    source.onopen = () => setConnected(true)
    source.onerror = () => setConnected(false)

    source.addEventListener('state', event => {
      const data = JSON.parse(event.data)
      setConnected(true)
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

    return () => {
      setConnected(false)
      source.close()
    }
  }, [room?.code, memberId, joinedName, syncLocalPlayer])

  // Tick displayed room playback timer while playing
  useEffect(() => {
    if (!room?.playback) return
    setClockPos(livePosition(room.playback))
    if (!room.playback.playing) return
    const timer = setInterval(() => {
      setClockPos(livePosition(room.playback))
    }, 1000)
    return () => clearInterval(timer)
  }, [room?.playback])

  // Auto-scroll chat to latest message
  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' })
  }, [room?.messages?.length])

  async function sendPlayback(playing, positionOverride) {
    if (!room) return
    const position = typeof positionOverride === 'number'
      ? Math.max(0, positionOverride)
      : livePosition(room.playback)
    try {
      const next = await postParty({
        action: 'playback',
        room: room.code,
        memberId,
        name: joinedName || displayName.trim() || 'Guest',
        playing,
        position,
      })
      setRoom(current => current ? { ...current, playback: next } : current)
      syncLocalPlayer(next)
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
      const updated = await postParty({
        action: 'title',
        room: room.code,
        memberId,
        name: joinedName || displayName.trim() || 'Guest',
        title: prepared,
      })
      setRoom(updated)
      setClockPos(0)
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
      const sent = await postParty({
        action: 'chat',
        room: room.code,
        memberId,
        name: joinedName || displayName.trim() || 'Guest',
        text,
      })
      setRoom(current => {
        if (!current || current.messages.some(m => m.id === sent.id)) return current
        return { ...current, messages: [...current.messages, sent] }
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
        name: joinedName || displayName.trim() || 'Guest',
      }).catch(() => {})
    }
    setRoom(null)
    onRoomChange(null)
  }

  function handleCopyInvite() {
    if (!room) return
    const invite = `${window.location.origin}/?view=night&room=${room.code}`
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
  const embedSrc = currentTitle?.videoKey
    ? `https://www.youtube.com/embed/${currentTitle.videoKey}?enablejsapi=1&rel=0&modestbranding=1&playsinline=1&origin=${encodeURIComponent(window.location.origin)}`
    : null

  return (
    <section className="watch-party">
      <div className="party-topbar">
        <div className="party-room-badges">
          <span className="party-code-badge">Room <strong>{room.code}</strong></span>
          <span className="party-count-badge">
            <Users size={15} /> {room.members.length} watching
          </span>
          <span className={'party-live-dot' + (connected ? ' online' : '')}>
            {connected ? 'Live' : 'Connecting…'}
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
            {embedSrc ? (
              <iframe
                ref={iframeRef}
                key={embedSrc}
                src={embedSrc}
                title={currentTitle.name}
                allow="autoplay; encrypted-media; picture-in-picture; fullscreen"
                allowFullScreen
                onLoad={() => syncLocalPlayer(playback)}
              />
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
                disabled={!embedSrc}
                onClick={() => sendPlayback(!playback.playing)}
              >
                {playback.playing ? <Pause size={15} /> : <Play size={15} fill="currentColor" />}
                {playback.playing ? 'Pause all' : 'Play all'}
              </button>
              <button
                type="button"
                className="secondary party-small-btn"
                disabled={!embedSrc}
                onClick={() => sendPlayback(playback.playing, Math.max(0, clockPos - 10))}
              >
                <RotateCcw size={14} /> -10s
              </button>
              <button
                type="button"
                className="secondary party-small-btn"
                disabled={!embedSrc}
                onClick={() => sendPlayback(playback.playing, clockPos + 10)}
              >
                <SkipForward size={14} /> +10s
              </button>
              <button
                type="button"
                className="secondary party-small-btn"
                disabled={!embedSrc}
                onClick={() => syncLocalPlayer(playback)}
              >
                <RefreshCw size={14} /> Sync
              </button>
            </div>

            <span className="party-sync-status">
              {playback.playing ? 'Playing' : 'Paused'} · {formatDuration(clockPos)}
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
