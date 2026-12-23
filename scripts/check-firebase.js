import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'

// These tests must only create throwaway local accounts.
const auth = 'http://127.0.0.1:9099/identitytoolkit.googleapis.com/v1/accounts:'
const users = 'http://127.0.0.1:8080/v1/projects/demo-cineverse/databases/(default)/documents/users/'
async function account() {
  const email = randomUUID() + '@example.com'
  const response = await fetch(auth + 'signUp?key=demo-key', {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, password: randomUUID(), returnSecureToken: true }),
  })
  assert.equal(response.status, 200)
  return response.json()
}

const owner = await account()
const other = await account()
const profile = users + owner.localId
const headers = { Authorization: 'Bearer ' + owner.idToken, 'Content-Type': 'application/json' }
const fields = {
  uid: { stringValue: owner.localId },
  email: { stringValue: owner.email },
  name: { stringValue: 'Test User' },
  authProvider: { stringValue: 'local' },
}
const create = { method: 'PATCH', headers, body: JSON.stringify({ fields }) }
assert.equal((await fetch(users + other.localId, create)).status, 403)
assert.equal((await fetch(profile, create)).status, 200)
assert.equal((await fetch(profile, { headers })).status, 200)
assert.equal((await fetch(profile)).status, 403)
assert.equal((await fetch(profile, { headers: { Authorization: 'Bearer ' + other.idToken } })).status, 403)
console.log('Profile creation, owner access, anonymous and cross-account restrictions passed.')
