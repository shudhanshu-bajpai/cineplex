import { createClient } from '@supabase/supabase-js'

const url = import.meta.env.VITE_SUPABASE_URL
const key = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY || import.meta.env.VITE_SUPABASE_ANON_KEY

export const supabase = url && key ? createClient(url, key) : null

export function toAppUser(sessionUser) {
  if (!sessionUser) return null
  return {
    uid: sessionUser.id,
    id: sessionUser.id,
    email: sessionUser.email || '',
    displayName: sessionUser.user_metadata?.name || sessionUser.email?.split('@')[0] || '',
  }
}

export function onAuthChange(callback) {
  if (!supabase) {
    callback(null)
    return () => {}
  }
  let active = true
  supabase.auth.getSession().then(({ data }) => {
    if (active) callback(toAppUser(data.session?.user))
  }).catch(() => {
    if (active) callback(null)
  })
  const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
    if (active) callback(toAppUser(session?.user))
  })
  return () => {
    active = false
    subscription.unsubscribe()
  }
}

async function syncProfile(sessionUser, fallbackName) {
  if (!supabase || !sessionUser?.id) return
  const name = (fallbackName || sessionUser.user_metadata?.name || sessionUser.email?.split('@')[0] || 'User').trim().slice(0, 80)
  await supabase.from('profiles').upsert({
    id: sessionUser.id,
    name,
    email: sessionUser.email || '',
  }, { onConflict: 'id' })
}

export async function authenticate({ mode, name, email, password }) {
  if (!supabase) throw new Error('Supabase is not configured.')
  if (mode === 'reset') {
    const { error } = await supabase.auth.resetPasswordForEmail(email, {
      redirectTo: `${window.location.origin}/login`,
    })
    if (error) throw error
    return { resetSent: true }
  }
  if (mode === 'login') {
    const { data, error } = await supabase.auth.signInWithPassword({ email, password })
    if (error) throw error
    if (data.user) {
      syncProfile(data.user).catch(() => {})
    }
    return { user: toAppUser(data.user) }
  }
  const { data, error } = await supabase.auth.signUp({
    email,
    password,
    options: { data: { name } },
  })
  if (error) throw error
  if (data.session && data.user) {
    syncProfile(data.user, name).catch(() => {})
    return { user: toAppUser(data.user) }
  }
  return { user: toAppUser(data.user), needsConfirmation: true }
}

export async function logout() {
  if (!supabase) return
  const { error } = await supabase.auth.signOut()
  if (error) throw error
}

export function authError(error) {
  const msg = String(error?.message || '')
  const lower = msg.toLowerCase()
  if (lower.includes('invalid login credentials')) return 'Incorrect email or password.'
  if (lower.includes('email not confirmed')) return 'Confirm your email address before signing in (or disable email confirmation in Supabase Auth settings).'
  if (lower.includes('already registered') || lower.includes('already been registered')) return 'That email is registered. Sign in instead.'
  if (lower.includes('password should be at least')) return 'Use a stronger password with at least six characters.'
  if (lower.includes('rate limit') || lower.includes('too many requests')) return 'Too many attempts. Try again later.'
  if (lower.includes('network') || lower.includes('failed to fetch')) return 'Check your internet connection and try again.'
  return msg || 'We could not complete that request. Please try again.'
}

// Watchlist & Diary Postgres persistence
export async function fetchLibrary(userId) {
  if (!supabase || !userId) return { saved: [], diary: [] }
  const [watchlistRes, diaryRes] = await Promise.all([
    supabase
      .from('watchlist_items')
      .select('payload, created_at')
      .eq('user_id', userId)
      .order('created_at', { ascending: false }),
    supabase
      .from('diary_entries')
      .select('payload, watched_at, score, note')
      .eq('user_id', userId)
      .order('watched_at', { ascending: false }),
  ])
  const saved = (watchlistRes.data || []).map(row => row.payload).filter(item => item?.id && item.name)
  const diary = (diaryRes.data || []).map(row => ({
    ...row.payload,
    watchedAt: Number(row.watched_at),
    score: row.score ?? undefined,
    note: row.note || '',
  })).filter(item => item?.id && item.name && Number.isFinite(item.watchedAt))
  return { saved, diary }
}

const titleKey = item => `${item.type || 'movie'}:${item.id}`

export async function addWatchlistItem(userId, item) {
  if (!supabase || !userId) return
  const { error } = await supabase.from('watchlist_items').upsert({
    user_id: userId,
    title_key: titleKey(item),
    item_id: Number(item.id),
    item_type: item.type === 'tv' ? 'tv' : 'movie',
    payload: item,
  }, { onConflict: 'user_id,title_key' })
  if (error) throw error
}

export async function removeWatchlistItem(userId, item) {
  if (!supabase || !userId) return
  const { error } = await supabase
    .from('watchlist_items')
    .delete()
    .eq('user_id', userId)
    .eq('title_key', titleKey(item))
  if (error) throw error
}

export async function upsertDiaryEntry(userId, entry) {
  if (!supabase || !userId) return
  const { error } = await supabase.from('diary_entries').upsert({
    user_id: userId,
    title_key: titleKey(entry),
    item_id: Number(entry.id),
    item_type: entry.type === 'tv' ? 'tv' : 'movie',
    watched_at: Number(entry.watchedAt),
    score: Number.isFinite(entry.score) ? entry.score : null,
    note: entry.note || '',
    payload: entry,
    updated_at: new Date().toISOString(),
  }, { onConflict: 'user_id,title_key' })
  if (error) throw error
}

export async function deleteDiaryEntry(userId, item) {
  if (!supabase || !userId) return
  const { error } = await supabase
    .from('diary_entries')
    .delete()
    .eq('user_id', userId)
    .eq('title_key', titleKey(item))
  if (error) throw error
}
