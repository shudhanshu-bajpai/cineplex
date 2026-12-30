const CODE_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'
const MAX_MESSAGES = 120
const ROOM_TTL_MS = 6 * 60 * 60 * 1000

const rooms = new Map()

export function generateRoomCode() {
  let code = ''
  for (let i = 0; i < 6; i++) {
    code += CODE_CHARS[Math.floor(Math.random() * CODE_CHARS.length)]
  }
  return code
}

export function normalizeCode(code) {
  const cleaned = String(code || '').toUpperCase().replace(/[^A-Z0-9]/g, '')
  return cleaned.length === 6 ? cleaned : null
}

function cleanName(name) {
  const text = String(name || '').trim().slice(0, 32)
  return text || 'Guest'
}

function cleanText(text) {
  return String(text || '').trim().slice(0, 400)
}

function cleanTitle(title) {
  if (!title || typeof title !== 'object') return null
  const id = Number(title.id)
  const type = title.type === 'tv' ? 'tv' : 'movie'
  const name = String(title.name || '').trim().slice(0, 120)
  if (!Number.isInteger(id) || id <= 0 || !name) return null
  return {
    id,
    type,
    name,
    year: String(title.year || '').slice(0, 4),
    rating: title.rating ? String(title.rating).slice(0, 5) : null,
    image: typeof title.image === 'string' ? title.image : null,
    poster: typeof title.poster === 'string' ? title.poster : null,
    description: String(title.description || '').slice(0, 400),
    videoKey: typeof title.videoKey === 'string' && /^[\w-]{11}$/.test(title.videoKey) ? title.videoKey : null,
  }
}

function pruneExpired() {
  const now = Date.now()
  for (const [code, room] of rooms) {
    if (room.clients.size === 0 && now - room.updatedAt > ROOM_TTL_MS) {
      rooms.delete(code)
    }
  }
}

export function snapshot(room) {
  return {
    code: room.code,
    hostId: room.hostId,
    title: room.title,
    playback: room.playback,
    members: [...room.members.values()],
    messages: room.messages,
  }
}

function broadcast(room, event, data) {
  room.updatedAt = Date.now()
  const payload = `event: ${event}\ndata: ${JSON.stringify(data)}\n\n`
  for (const client of room.clients) {
    try {
      client.res.write(payload)
    } catch {
      room.clients.delete(client)
    }
  }
}

function addMessage(room, message) {
  room.messages.push(message)
  if (room.messages.length > MAX_MESSAGES) {
    room.messages.splice(0, room.messages.length - MAX_MESSAGES)
  }
  broadcast(room, 'chat', message)
}

export function createRoom({ hostId, hostName, title }) {
  pruneExpired()
  let code = generateRoomCode()
  while (rooms.has(code)) code = generateRoomCode()
  const memberId = String(hostId || '').slice(0, 48) || `u_${Date.now()}`
  const name = cleanName(hostName)
  const now = Date.now()
  const room = {
    code,
    hostId: memberId,
    title: cleanTitle(title),
    playback: { playing: false, position: 0, updatedAt: now, by: name },
    members: new Map([[memberId, { id: memberId, name, joinedAt: now }]]),
    messages: [{
      id: `sys_${now}`,
      system: true,
      text: `${name} started the watch party`,
      at: now,
    }],
    clients: new Set(),
    updatedAt: now,
  }
  rooms.set(code, room)
  return room
}

export function getRoom(code) {
  const normalized = normalizeCode(code)
  return normalized ? rooms.get(normalized) || null : null
}

function readJsonBody(req) {
  if (req.body && typeof req.body === 'object') return Promise.resolve(req.body)
  return new Promise((resolve, reject) => {
    let raw = ''
    req.on('data', chunk => {
      raw += chunk
      if (raw.length > 32_768) reject(new Error('Payload too large'))
    })
    req.on('end', () => {
      try {
        resolve(raw ? JSON.parse(raw) : {})
      } catch {
        reject(new Error('Invalid JSON'))
      }
    })
    req.on('error', reject)
  })
}

function sendJson(res, status, data) {
  res.statusCode = status
  res.setHeader('Content-Type', 'application/json')
  res.setHeader('Cache-Control', 'no-store')
  res.end(JSON.stringify(data))
}

export async function serveParty(req, res) {
  const url = new URL(req.url, 'http://localhost')
  const params = url.searchParams

  if (req.method === 'GET') {
    const code = normalizeCode(params.get('room'))
    if (!code) return sendJson(res, 400, { error: 'Valid 6-character room code required' })
    const room = rooms.get(code)
    if (!room) return sendJson(res, 404, { error: 'Room not found' })

    if (params.get('stream') === '1') {
      const memberId = String(params.get('memberId') || '').slice(0, 48)
      const name = cleanName(params.get('name'))
      res.statusCode = 200
      res.setHeader('Content-Type', 'text/event-stream')
      res.setHeader('Cache-Control', 'no-cache, no-transform')
      res.setHeader('Connection', 'keep-alive')
      res.flushHeaders?.()

      const client = { res, memberId }
      room.clients.add(client)

      if (memberId && !room.members.has(memberId)) {
        room.members.set(memberId, { id: memberId, name, joinedAt: Date.now() })
        broadcast(room, 'members', [...room.members.values()])
      }

      res.write(`event: state\ndata: ${JSON.stringify(snapshot(room))}\n\n`)

      const heartbeat = setInterval(() => {
        try {
          res.write(': ping\n\n')
        } catch {
          clearInterval(heartbeat)
        }
      }, 20_000)

      req.on('close', () => {
        clearInterval(heartbeat)
        room.clients.delete(client)
        if (memberId) {
          const stillConnected = [...room.clients].some(c => c.memberId === memberId)
          if (!stillConnected && room.members.has(memberId)) {
            const departing = room.members.get(memberId)
            room.members.delete(memberId)
            broadcast(room, 'members', [...room.members.values()])
            addMessage(room, {
              id: `sys_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
              system: true,
              text: `${departing.name} left the room`,
              at: Date.now(),
            })
          }
        }
      })
      return
    }

    return sendJson(res, 200, snapshot(room))
  }

  if (req.method !== 'POST') {
    res.setHeader('Allow', 'GET, POST')
    return sendJson(res, 405, { error: 'Method not allowed' })
  }

  let body
  try {
    body = await readJsonBody(req)
  } catch {
    return sendJson(res, 400, { error: 'Invalid request body' })
  }

  const action = body.action

  if (action === 'create') {
    const room = createRoom({
      hostId: body.memberId,
      hostName: body.name,
      title: body.title,
    })
    return sendJson(res, 201, snapshot(room))
  }

  const room = getRoom(body.room)
  if (!room) return sendJson(res, 404, { error: 'Watch party room not found' })

  const memberId = String(body.memberId || '').slice(0, 48)
  const name = cleanName(body.name)

  if (action === 'join') {
    if (!memberId) return sendJson(res, 400, { error: 'Member ID required' })
    const existed = room.members.has(memberId)
    room.members.set(memberId, { id: memberId, name, joinedAt: Date.now() })
    broadcast(room, 'members', [...room.members.values()])
    if (!existed) {
      addMessage(room, {
        id: `sys_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        system: true,
        text: `${name} joined the watch party`,
        at: Date.now(),
      })
    }
    return sendJson(res, 200, snapshot(room))
  }

  if (action === 'leave') {
    if (memberId && room.members.has(memberId)) {
      room.members.delete(memberId)
      broadcast(room, 'members', [...room.members.values()])
      addMessage(room, {
        id: `sys_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        system: true,
        text: `${name} left the room`,
        at: Date.now(),
      })
    }
    return sendJson(res, 200, { ok: true })
  }

  if (action === 'chat') {
    const text = cleanText(body.text)
    if (!text) return sendJson(res, 400, { error: 'Message cannot be empty' })
    const message = {
      id: `msg_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      memberId,
      name,
      text,
      at: Date.now(),
    }
    addMessage(room, message)
    return sendJson(res, 200, message)
  }

  if (action === 'playback') {
    const playing = Boolean(body.playing)
    const position = Number.isFinite(Number(body.position)) && Number(body.position) >= 0
      ? Math.round(Number(body.position) * 10) / 10
      : 0
    room.playback = { playing, position, updatedAt: Date.now(), by: name }
    broadcast(room, 'playback', room.playback)
    return sendJson(res, 200, room.playback)
  }

  if (action === 'title') {
    const nextTitle = cleanTitle(body.title)
    if (!nextTitle) return sendJson(res, 400, { error: 'Valid title required' })
    room.title = nextTitle
    room.playback = { playing: false, position: 0, updatedAt: Date.now(), by: name }
    broadcast(room, 'title', { title: room.title, playback: room.playback })
    addMessage(room, {
      id: `sys_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      system: true,
      text: `${name} switched the movie to ${nextTitle.name}`,
      at: Date.now(),
    })
    return sendJson(res, 200, snapshot(room))
  }

  return sendJson(res, 400, { error: 'Unknown action' })
}
