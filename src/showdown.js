import { bookmark, playerUrl } from './catalog.js'

export function contenders(titles, source, diary, today = new Date().toISOString().slice(0, 10)) {
  const seen = new Set(diary.map(playerUrl))
  const pool = []
  for (const title of titles) {
    if (source !== 'saved' && title.type !== source) continue
    const key = playerUrl(title)
    if (seen.has(key) || title.release > today) continue
    seen.add(key)
    pool.push(bookmark(title))
  }
  return pool
}

export function draw(pool, size, random = Math.random) {
  if (![2, 4, 8].includes(size) || pool.length < size) return []
  const copy = [...pool]
  for (let i = 0; i < size; i++) {
    const j = i + Math.floor(random() * (copy.length - i))
    ;[copy[i], copy[j]] = [copy[j], copy[i]]
  }
  return copy.slice(0, size)
}

// Replay picks to derive each round, so undo and session restore use the same logic.
export function bracket(lineup, votes) {
  if (![2, 4, 8].includes(lineup.length) || votes.length >= lineup.length) return null
  let current = [...lineup]
  let next = []
  let roundSize = current.length
  for (const side of votes) {
    if (side !== 0 && side !== 1) return null
    next.push(current[side])
    current = current.slice(2)
    if (!current.length) {
      current = next
      roundSize = current.length
      next = []
    }
  }
  return {
    stage: { 8: 'Quarterfinals', 4: 'Semifinals', 2: 'Final', 1: 'Winner' }[roundSize],
    pair: current.slice(0, 2),
    winner: roundSize === 1 ? current[0] : null,
    total: lineup.length - 1,
  }
}
