export const DEFAULT_ADMIN_EMAIL = 'admin@gmail.com'
export const CODE_TTL_DAYS = 30
export const CODE_TTL_MS = CODE_TTL_DAYS * 24 * 60 * 60 * 1000

const CODE_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'

export function isAdminEmail(email, adminEmail = DEFAULT_ADMIN_EMAIL) {
  return Boolean(email && adminEmail && email.trim().toLowerCase() === adminEmail.trim().toLowerCase())
}

export function normalizeAccessCode(value) {
  return String(value || '').trim().toUpperCase().replace(/\s+/g, '')
}

export function generateAccessCode() {
  const part = len => {
    let out = ''
    for (let i = 0; i < len; i++) {
      out += CODE_CHARS[Math.floor(Math.random() * CODE_CHARS.length)]
    }
    return out
  }
  return `CV-${part(4)}-${part(4)}`
}

export function createCodeRecord({ code = generateAccessCode(), label = '', createdBy = DEFAULT_ADMIN_EMAIL, now = Date.now() } = {}) {
  return {
    code: normalizeAccessCode(code),
    label: String(label || '').trim().slice(0, 60),
    createdAt: now,
    expiresAt: now + CODE_TTL_MS,
    createdBy: String(createdBy || DEFAULT_ADMIN_EMAIL).trim().toLowerCase(),
    revoked: false,
    claimedByUid: null,
    claimedByName: null,
    claimedByEmail: null,
    claimedAt: null,
  }
}

export function canUserClaimCode(record, uid, now = Date.now()) {
  if (!record) return { ok: false, reason: 'Invalid access code.' }
  const status = getCodeStatus(record, now)
  if (status === 'revoked') return { ok: false, reason: 'This access code has been revoked.' }
  if (status === 'expired') return { ok: false, reason: 'This access code has expired.' }
  if (record.claimedByUid && record.claimedByUid !== uid) {
    return { ok: false, reason: 'This access code is already used by another account.' }
  }
  return { ok: true }
}

export function getCodeStatus(record, now = Date.now()) {
  if (!record) return 'invalid'
  if (record.revoked) return 'revoked'
  if (Number(record.expiresAt) <= now) return 'expired'
  return 'active'
}

export function isCodeActive(record, now = Date.now()) {
  return getCodeStatus(record, now) === 'active'
}

export function daysRemaining(expiresAt, now = Date.now()) {
  const diff = Number(expiresAt) - now
  if (!Number.isFinite(diff) || diff <= 0) return 0
  return Math.ceil(diff / (24 * 60 * 60 * 1000))
}

export function summarizeUsage(codes, redemptions, now = Date.now()) {
  const byCode = new Map(codes.map(c => [c.code, c]))
  const usageCounts = new Map()
  const enrichedUsers = redemptions
    .map(entry => {
      const codeDoc = byCode.get(entry.code)
      const effectiveExpiresAt = codeDoc ? codeDoc.expiresAt : entry.expiresAt
      const status = codeDoc
        ? getCodeStatus(codeDoc, now)
        : (Number(effectiveExpiresAt) > now ? 'active' : 'expired')
      if (status === 'active') {
        usageCounts.set(entry.code, (usageCounts.get(entry.code) || 0) + 1)
      }
      return {
        ...entry,
        expiresAt: effectiveExpiresAt,
        status,
        daysLeft: status === 'active' ? daysRemaining(effectiveExpiresAt, now) : 0,
      }
    })
    .sort((a, b) => (b.redeemedAt || 0) - (a.redeemedAt || 0))

  const enrichedCodes = codes
    .map(codeDoc => {
      const status = getCodeStatus(codeDoc, now)
      const assigned = codeDoc.claimedByUid
        ? { uid: codeDoc.claimedByUid, name: codeDoc.claimedByName || 'User', email: codeDoc.claimedByEmail || '' }
        : redemptions.find(r => r.code === codeDoc.code) || null
      return {
        ...codeDoc,
        status,
        daysLeft: status === 'active' ? daysRemaining(codeDoc.expiresAt, now) : 0,
        activeUsers: usageCounts.get(codeDoc.code) || 0,
        totalUsers: redemptions.filter(r => r.code === codeDoc.code).length,
        assignedUser: assigned,
      }
    })
    .sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0))

  return {
    codes: enrichedCodes,
    users: enrichedUsers,
    activeUserCount: enrichedUsers.filter(u => u.status === 'active').length,
    activeCodeCount: enrichedCodes.filter(c => c.status === 'active').length,
  }
}
