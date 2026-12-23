import { playerUrl } from './catalog.js'

const genres = {
  12: 'Adventure', 14: 'Fantasy', 16: 'Animation', 18: 'Drama', 27: 'Horror',
  28: 'Action', 35: 'Comedy', 36: 'History', 37: 'Western', 53: 'Thriller',
  80: 'Crime', 99: 'Documentary', 878: 'Sci-Fi', 9648: 'Mystery', 10402: 'Music',
  10749: 'Romance', 10751: 'Family', 10752: 'War', 10759: 'Action',
  10762: 'Kids', 10765: 'Sci-Fi', 10768: 'War', 10770: 'TV Movie',
}

export const moods = {
  'Anything': [],
  'Feel good': ['Comedy', 'Family', 'Animation', 'Music'],
  'Adrenaline': ['Action', 'Adventure', 'Thriller'],
  'Mind-bending': ['Sci-Fi', 'Mystery', 'Fantasy'],
  'Emotional': ['Romance', 'Drama'],
  'Dark': ['Crime', 'Horror', 'Thriller'],
}

export function tags(item) {
  return [...new Set((item.genreIds || []).map(id => genres[id]).filter(Boolean))]
}

export function tasteProfile(diary) {
  const counts = new Map()
  const weights = new Map()
  let stars = 0
  let rated = 0
  for (const entry of diary) {
    if (entry.score) {
      stars += entry.score
      rated++
    }
    for (const tag of tags(entry)) {
      counts.set(tag, (counts.get(tag) || 0) + 1)
      if (entry.score) weights.set(tag, (weights.get(tag) || 0) + entry.score - 3)
    }
  }
  return {
    average: rated ? (stars / rated).toFixed(1) : null,
    genres: [...counts].sort((a, b) => b[1] - a[1]),
    weights,
  }
}

export function recommend(titles, { diary = [], saved = [], preferences = [], type = '', today = new Date().toISOString().slice(0, 10) } = {}) {
  const excluded = new Set(diary.map(playerUrl))
  const bookmarks = new Set(saved.map(playerUrl))
  const { weights } = tasteProfile(diary)
  const choices = preferences.filter(mood => Object.hasOwn(moods, mood) && moods[mood].length)
  const matches = []
  for (const item of titles) {
    const key = playerUrl(item)
    if (excluded.has(key) || (type && item.type !== type) || item.release > today) continue
    excluded.add(key)
    const labels = tags(item)
    const fit = choices.filter(mood => labels.some(label => moods[mood].includes(label)))
    if (choices.length && !fit.length) continue
    const affinity = labels.reduce((sum, tag) => sum + (weights.get(tag) || 0), 0)
    const favorite = labels.find(tag => weights.get(tag) > 0)
    const savedBonus = bookmarks.has(key) ? 1 : 0
    // A match for both viewers always beats a partial match. Cap the influence of history.
    const score = 20 * fit.length + Number(item.rating || 5) + Math.max(-3, Math.min(3, affinity)) + savedBonus
    const reason = favorite && affinity > 0 ? 'You rated ' + favorite.toLowerCase() + ' highly.'
      : savedBonus ? 'Already on your watchlist.' : ''
    matches.push({ item, score, fit, reason })
  }
  return matches.sort((a, b) => b.score - a.score)
}
