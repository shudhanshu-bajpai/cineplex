import { supabase } from './supabase'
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

function rowToRecord(row) {
  return {
    code: row.code,
    label: row.label || '',
    createdAt: Date.parse(row.created_at),
    expiresAt: Date.parse(row.expires_at),
    createdBy: row.created_by || ADMIN_EMAIL,
    revoked: Boolean(row.revoked),
    claimedByUid: row.claimed_by_uid || null,
    claimedByName: row.claimed_by_name || null,
    claimedByEmail: row.claimed_by_email || null,
    claimedAt: row.claimed_at ? Date.parse(row.claimed_at) : null,
  }
}

export async function fetchUserAccess(user) {
  if (!supabase || !user?.uid) return { active: false, status: 'none', redemption: null }
  const now = Date.now()
  const { data, error } = await supabase
    .from('access_codes')
    .select('*')
    .eq('claimed_by_uid', user.uid)
    .order('claimed_at', { ascending: false })

  if (error) throw error
  if (!data?.length) return { active: false, status: 'none', redemption: null }

  const records = data.map(rowToRecord)
  const chosen = records.find(record => getCodeStatus(record, now) === 'active') || records[0]
  const status = getCodeStatus(chosen, now)
  return {
    active: status === 'active',
    status,
    redemption: {
      uid: user.uid,
      name: chosen.claimedByName || user.displayName || 'User',
      email: chosen.claimedByEmail || user.email || '',
      code: chosen.code,
      redeemedAt: chosen.claimedAt || chosen.createdAt,
      expiresAt: chosen.expiresAt,
      daysLeft: status === 'active' ? daysRemaining(chosen.expiresAt, now) : 0,
    },
  }
}

export async function redeemAccessCode(user, rawCode) {
  if (!supabase) throw new Error('Supabase is not configured.')
  if (!user?.uid) throw new Error('Sign in first to activate a code.')
  const code = normalizeAccessCode(rawCode)
  if (!code) throw new Error('Enter a valid access code.')

  const { data, error } = await supabase.rpc('redeem_access_code', { p_code: code })
  if (error) throw new Error(error.message || 'Could not activate code.')

  const now = Date.now()
  return {
    active: true,
    status: 'active',
    redemption: {
      ...data,
      daysLeft: daysRemaining(data.expiresAt, now),
    },
  }
}

export async function generateAdminCode(user, label = '') {
  if (!supabase) throw new Error('Supabase is not configured.')
  if (!isAdmin(user)) throw new Error('Only the admin can generate access codes.')
  const record = createCodeRecord({ label, createdBy: user.email })

  const { data, error } = await supabase
    .from('access_codes')
    .insert({
      code: record.code,
      label: record.label,
      created_at: new Date(record.createdAt).toISOString(),
      expires_at: new Date(record.expiresAt).toISOString(),
      created_by: record.createdBy,
      revoked: false,
    })
    .select('*')
    .single()

  if (error) throw new Error(error.message || 'Could not generate code.')
  return { record: rowToRecord(data) }
}

export async function toggleCodeRevoked(user, code, revoked) {
  if (!supabase) throw new Error('Supabase is not configured.')
  if (!isAdmin(user)) throw new Error('Only the admin can manage access codes.')
  const normalized = normalizeAccessCode(code)

  const { error } = await supabase
    .from('access_codes')
    .update({ revoked: Boolean(revoked) })
    .eq('code', normalized)

  if (error) throw new Error(error.message || 'Could not update code.')
}

export async function fetchAdminDashboard(user) {
  if (!supabase) throw new Error('Supabase is not configured.')
  if (!isAdmin(user)) throw new Error('Admin access required.')

  const { data, error } = await supabase
    .from('access_codes')
    .select('*')
    .order('created_at', { ascending: false })

  if (error) throw new Error(error.message || 'Could not load dashboard.')

  const codes = (data || []).map(rowToRecord)
  const redemptions = codes
    .filter(c => c.claimedByUid)
    .map(c => ({
      uid: c.claimedByUid,
      name: c.claimedByName || 'User',
      email: c.claimedByEmail || '',
      code: c.code,
      redeemedAt: c.claimedAt || c.createdAt,
      expiresAt: c.expiresAt,
    }))

  return summarizeUsage(codes, redemptions)
}
