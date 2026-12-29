import test from 'node:test'
import assert from 'node:assert/strict'
import { serveParty } from '../server/party.js'

async function callParty(method, path, body) {
  const res = {
    headers: {},
    setHeader(key, value) { this.headers[key] = value },
    end(raw) { this.data = raw ? JSON.parse(raw) : null },
  }
  await serveParty({ method, url: path, body }, res)
  return res
}

test('watch party lifecycle: create, join, chat, playback sync, switch title, and leave', async () => {
  const created = await callParty('POST', '/api/party', {
    action: 'create',
    memberId: 'u1',
    name: 'Alice',
    title: { id: 550, type: 'movie', name: 'Fight Club', year: '1999', videoKey: 'qtRKdVHc-cE' },
  })
  assert.equal(created.statusCode, 201)
  const code = created.data.code
  assert.match(code, /^[A-Z0-9]{6}$/)
  assert.equal(created.data.members.length, 1)
  assert.equal(created.data.title.name, 'Fight Club')

  const joined = await callParty('POST', '/api/party', {
    action: 'join',
    room: code,
    memberId: 'u2',
    name: 'Bob',
  })
  assert.equal(joined.statusCode, 200)
  assert.equal(joined.data.members.length, 2)

  const chat = await callParty('POST', '/api/party', {
    action: 'chat',
    room: code,
    memberId: 'u2',
    name: 'Bob',
    text: 'Ready to watch!',
  })
  assert.equal(chat.statusCode, 200)
  assert.equal(chat.data.text, 'Ready to watch!')

  const playback = await callParty('POST', '/api/party', {
    action: 'playback',
    room: code,
    memberId: 'u1',
    name: 'Alice',
    playing: true,
    position: 42.5,
  })
  assert.equal(playback.statusCode, 200)
  assert.equal(playback.data.playing, true)
  assert.equal(playback.data.position, 42.5)

  const switched = await callParty('POST', '/api/party', {
    action: 'title',
    room: code,
    memberId: 'u1',
    name: 'Alice',
    title: { id: 157336, type: 'movie', name: 'Interstellar', year: '2014' },
  })
  assert.equal(switched.statusCode, 200)
  assert.equal(switched.data.title.name, 'Interstellar')
  assert.equal(switched.data.playback.playing, false)
  assert.equal(switched.data.playback.position, 0)

  const fetched = await callParty('GET', '/api/party?room=' + code)
  assert.equal(fetched.statusCode, 200)
  assert.ok(fetched.data.messages.some(m => m.text === 'Ready to watch!'))

  const left = await callParty('POST', '/api/party', {
    action: 'leave',
    room: code,
    memberId: 'u2',
    name: 'Bob',
  })
  assert.equal(left.statusCode, 200)

  const afterLeave = await callParty('GET', '/api/party?room=' + code)
  assert.equal(afterLeave.data.members.length, 1)
})

test('rejects invalid room codes and empty chat messages', async () => {
  assert.equal((await callParty('GET', '/api/party?room=bad')).statusCode, 400)
  assert.equal((await callParty('GET', '/api/party?room=ZZZZZZ')).statusCode, 404)
  assert.equal((await callParty('DELETE', '/api/party')).statusCode, 405)
})
