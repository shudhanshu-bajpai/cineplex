import { app } from './firebase'
import {
  DEFAULT_ADMIN_EMAIL,
  CODE_TTL_DAYS,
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
} from './accessCodesCore'

export {
  CODE_TTL_DAYS,
  CODE_TTL_MS,
  canUserClaimCode,
  createCodeRecord,
  daysRemaining,
  generateAccessCode,
  getCodeStatus,
  isCodeActive,
  normalizeAccessCode,
  summarizeUsage,
}

export const ADMIN_EMAIL = (import.meta.env?.VITE_ADMIN_EMAIL || DEFAULT_ADMIN_EMAIL).trim().toLowerCase()

export function isAdmin(user) {
  return isAdminEmail(user?.email, ADMIN_EMAIL)
}

const LOCAL_CODES_KEY = 'cineverse:access:codes'
const LOCAL_REDEMPTIONS_KEY = 'cineverse:access:redemptions'

function readLocalMap(key) {
  try {
    const raw = JSON.parse(localStorage.getItem(key))
    return raw && typeof raw === 'object' ? raw : {}
  } catch {
    return {}
  }
}

function writeLocalMap(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify(value))
  } catch { /* ignore */ }
}

const emulated = import.meta.env?.DEV && import.meta.env?.VITE_USE_EMULATORS === 'true'
let firestoreInstance = null

async function getDb() {
  if (!app) return null
  const firestore = await import('firebase/firestore/lite')
  if (!firestoreInstance) {
    firestoreInstance = firestore.getFirestore(app)
    if (emulated) firestore.connectFirestoreEmulator(firestoreInstance, '127.0.0.1', 8080)
  }
  return { db: firestoreInstance, firestore }
}

function isPermissionError(error) {
  const code = error?.code || ''
  return code === 'permission-denied' || code.endsWith('/permission-denied')
}

export async function fetchUserAccess(user) {
  if (!user?.uid) return { active: false, status: 'none', redemption: null, storage: 'none' }
  const now = Date.now()
  try {
    const ctx = await getDb()
    if (ctx) {
      const { db, firestore } = ctx
      const snap = await firestore.getDoc(firestore.doc(db, 'accessRedemptions', user.uid))
      if (!snap.exists()) return { active: false, status: 'none', redemption: null, storage: 'firestore' }
      const redemption = snap.data()
      const codeSnap = await firestore.getDoc(firestore.doc(db, 'accessCodes', redemption.code))
      const codeDoc = codeSnap.exists() ? codeSnap.data() : null
      const owned = !codeDoc?.claimedByUid || codeDoc.claimedByUid === user.uid
      const status = codeDoc && owned ? getCodeStatus(codeDoc, now) : 'invalid'
      const expiresAt = codeDoc ? codeDoc.expiresAt : redemption.expiresAt
      return {
        active: status === 'active',
        status,
        redemption: { ...redemption, expiresAt, daysLeft: status === 'active' ? daysRemaining(expiresAt, now) : 0 },
        storage: 'firestore',
      }
    }
  } catch (error) {
    if (!isPermissionError(error)) throw error
  }

  const redemptions = readLocalMap(LOCAL_REDEMPTIONS_KEY)
  const codes = readLocalMap(LOCAL_CODES_KEY)
  const redemption = redemptions[user.uid]
  if (!redemption) return { active: false, status: 'none', redemption: null, storage: 'local' }
  const codeDoc = codes[redemption.code]
  const owned = !codeDoc?.claimedByUid || codeDoc.claimedByUid === user.uid
  const status = codeDoc && owned ? getCodeStatus(codeDoc, now) : 'invalid'
  const expiresAt = codeDoc ? codeDoc.expiresAt : redemption.expiresAt
  return {
    active: status === 'active',
    status,
    redemption: { ...redemption, expiresAt, daysLeft: status === 'active' ? daysRemaining(expiresAt, now) : 0 },
    storage: 'local',
  }
}

export async function redeemAccessCode(user, rawCode) {
  if (!user?.uid) throw new Error('Sign in first to activate a code.')
  const code = normalizeAccessCode(rawCode)
  if (!code) throw new Error('Enter a valid access code.')
  const now = Date.now()

  try {
    const ctx = await getDb()
    if (ctx) {
      const { db, firestore } = ctx
      const codeSnap = await firestore.getDoc(firestore.doc(db, 'accessCodes', code))
      const codeDoc = codeSnap.exists() ? codeSnap.data() : null
      const check = canUserClaimCode(codeDoc, user.uid, now)
      if (!check.ok) throw new Error(check.reason)

      const name = user.displayName || user.email?.split('@')[0] || 'User'
      const email = user.email || ''
      if (!codeDoc.claimedByUid) {
        await firestore.updateDoc(firestore.doc(db, 'accessCodes', code), {
          claimedByUid: user.uid,
          claimedByName: name,
          claimedByEmail: email,
          claimedAt: now,
        })
      }

      const redemption = {
        uid: user.uid,
        name,
        email,
        code,
        redeemedAt: now,
        expiresAt: codeDoc.expiresAt,
      }
      await firestore.setDoc(firestore.doc(db, 'accessRedemptions', user.uid), redemption)
      return {
        active: true,
        status: 'active',
        redemption: { ...redemption, daysLeft: daysRemaining(codeDoc.expiresAt, now) },
        storage: 'firestore',
      }
    }
  } catch (error) {
    if (!isPermissionError(error)) throw error
  }

  const codes = readLocalMap(LOCAL_CODES_KEY)
  const codeDoc = codes[code]
  const check = canUserClaimCode(codeDoc, user.uid, now)
  if (!check.ok) throw new Error(check.reason)

  const name = user.displayName || user.email?.split('@')[0] || 'User'
  const email = user.email || ''
  if (!codeDoc.claimedByUid) {
    codes[code] = {
      ...codeDoc,
      claimedByUid: user.uid,
      claimedByName: name,
      claimedByEmail: email,
      claimedAt: now,
    }
    writeLocalMap(LOCAL_CODES_KEY, codes)
  }

  const redemption = {
    uid: user.uid,
    name,
    email,
    code,
    redeemedAt: now,
    expiresAt: codeDoc.expiresAt,
  }
  const redemptions = readLocalMap(LOCAL_REDEMPTIONS_KEY)
  redemptions[user.uid] = redemption
  writeLocalMap(LOCAL_REDEMPTIONS_KEY, redemptions)
  return {
    active: true,
    status: 'active',
    redemption: { ...redemption, daysLeft: daysRemaining(codeDoc.expiresAt, now) },
    storage: 'local',
  }
}

export async function generateAdminCode(user, label = '') {
  if (!isAdmin(user)) throw new Error('Only the admin can generate access codes.')
  const record = createCodeRecord({ label, createdBy: user.email })

  try {
    const ctx = await getDb()
    if (ctx) {
      const { db, firestore } = ctx
      await firestore.setDoc(firestore.doc(db, 'accessCodes', record.code), record)
      return { record, storage: 'firestore' }
    }
  } catch (error) {
    if (!isPermissionError(error)) throw error
  }

  const codes = readLocalMap(LOCAL_CODES_KEY)
  codes[record.code] = record
  writeLocalMap(LOCAL_CODES_KEY, codes)
  return { record, storage: 'local' }
}

export async function toggleCodeRevoked(user, code, revoked) {
  if (!isAdmin(user)) throw new Error('Only the admin can manage access codes.')
  const normalized = normalizeAccessCode(code)

  try {
    const ctx = await getDb()
    if (ctx) {
      const { db, firestore } = ctx
      await firestore.updateDoc(firestore.doc(db, 'accessCodes', normalized), { revoked: Boolean(revoked) })
      return { storage: 'firestore' }
    }
  } catch (error) {
    if (!isPermissionError(error)) throw error
  }

  const codes = readLocalMap(LOCAL_CODES_KEY)
  if (codes[normalized]) {
    codes[normalized] = { ...codes[normalized], revoked: Boolean(revoked) }
    writeLocalMap(LOCAL_CODES_KEY, codes)
  }
  return { storage: 'local' }
}

export async function fetchAdminDashboard(user) {
  if (!isAdmin(user)) throw new Error('Admin access required.')

  try {
    const ctx = await getDb()
    if (ctx) {
      const { db, firestore } = ctx
      const [codesSnap, redemptionsSnap] = await Promise.all([
        firestore.getDocs(firestore.collection(db, 'accessCodes')),
        firestore.getDocs(firestore.collection(db, 'accessRedemptions')),
      ])
      const codes = codesSnap.docs.map(d => d.data())
      const redemptions = redemptionsSnap.docs.map(d => d.data())
      return { ...summarizeUsage(codes, redemptions), storage: 'firestore' }
    }
  } catch (error) {
    if (!isPermissionError(error)) throw error
  }

  const codes = Object.values(readLocalMap(LOCAL_CODES_KEY))
  const redemptions = Object.values(readLocalMap(LOCAL_REDEMPTIONS_KEY))
  return { ...summarizeUsage(codes, redemptions), storage: 'local' }
}
