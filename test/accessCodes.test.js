import test from 'node:test'
import assert from 'node:assert/strict'
import {
  CODE_TTL_MS,
  canUserClaimCode,
  createCodeRecord,
  daysRemaining,
  generateAccessCode,
  getCodeStatus,
  isAdminEmail,
  isCodeActive,
  normalizeAccessCode,
  summarizeUsage,
} from '../src/accessCodesCore.js'

test('recognizes configured admin email case-insensitively', () => {
  assert.equal(isAdminEmail('admin@gmail.com'), true)
  assert.equal(isAdminEmail('  ADMIN@Gmail.com '), true)
  assert.equal(isAdminEmail('user@gmail.com'), false)
  assert.equal(isAdminEmail(null), false)
})

test('generates normalized 30-day access codes and tracks expiry/revocation', () => {
  const now = 1_700_000_000_000
  const generated = generateAccessCode()
  assert.match(generated, /^CV-[A-Z2-9]{4}-[A-Z2-9]{4}$/)
  assert.equal(normalizeAccessCode('  cv-ab12-cd34 '), 'CV-AB12-CD34')

  const record = createCodeRecord({ code: 'cv-test-1234', label: 'VIP', now })
  assert.equal(record.code, 'CV-TEST-1234')
  assert.equal(record.expiresAt, now + CODE_TTL_MS)
  assert.equal(isCodeActive(record, now), true)
  assert.equal(daysRemaining(record.expiresAt, now), 30)

  assert.equal(getCodeStatus(record, now + CODE_TTL_MS), 'expired')
  assert.equal(isCodeActive(record, now + CODE_TTL_MS), false)
  assert.equal(daysRemaining(record.expiresAt, now + CODE_TTL_MS), 0)

  assert.equal(getCodeStatus({ ...record, revoked: true }, now), 'revoked')
})

test('locks each access code to a single account once claimed', () => {
  const now = 1_700_000_000_000
  const fresh = createCodeRecord({ code: 'CV-UNIQ-1111', now })
  assert.equal(canUserClaimCode(fresh, 'user-1', now).ok, true)

  const claimed = { ...fresh, claimedByUid: 'user-1', claimedByName: 'Alice', claimedByEmail: 'alice@example.com' }
  assert.equal(canUserClaimCode(claimed, 'user-1', now).ok, true)

  const secondUser = canUserClaimCode(claimed, 'user-2', now)
  assert.equal(secondUser.ok, false)
  assert.match(secondUser.reason, /already used by another account/i)
})

test('summarizes active users and per-code usage for admin dashboard', () => {
  const now = 1_700_000_000_000
  const activeCode = createCodeRecord({ code: 'CV-AAAA-1111', label: 'Active', now })
  const expiredCode = createCodeRecord({ code: 'CV-BBBB-2222', label: 'Old', now: now - CODE_TTL_MS - 1000 })
  const redemptions = [
    { uid: 'u1', name: 'Alice', email: 'alice@example.com', code: activeCode.code, redeemedAt: now + 10, expiresAt: activeCode.expiresAt },
    { uid: 'u2', name: 'Bob', email: 'bob@example.com', code: activeCode.code, redeemedAt: now + 20, expiresAt: activeCode.expiresAt },
    { uid: 'u3', name: 'Cara', email: 'cara@example.com', code: expiredCode.code, redeemedAt: now - CODE_TTL_MS, expiresAt: expiredCode.expiresAt },
  ]

  const summary = summarizeUsage([activeCode, expiredCode], redemptions, now + 50)
  assert.equal(summary.activeCodeCount, 1)
  assert.equal(summary.activeUserCount, 2)
  assert.equal(summary.codes[0].code, activeCode.code)
  assert.equal(summary.codes[0].activeUsers, 2)
  assert.equal(summary.codes[1].status, 'expired')
  assert.equal(summary.codes[1].activeUsers, 0)
  assert.equal(summary.users.find(u => u.uid === 'u3').status, 'expired')
})
