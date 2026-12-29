import { playerUrl } from './catalog.js'
import { tags } from './recommendations.js'

export const GENRE_LIST = [
  { id: 28, tvId: 10759, name: 'Action' },
  { id: 12, tvId: 10759, name: 'Adventure' },
  { id: 16, tvId: 16, name: 'Animation' },
  { id: 35, tvId: 35, name: 'Comedy' },
  { id: 80, tvId: 80, name: 'Crime' },
  { id: 99, tvId: 99, name: 'Documentary' },
  { id: 18, tvId: 18, name: 'Drama' },
  { id: 10751, tvId: 10751, name: 'Family' },
  { id: 14, tvId: 10765, name: 'Fantasy' },
  { id: 36, tvId: 36, name: 'History' },
  { id: 27, tvId: 27, name: 'Horror' },
  { id: 10402, tvId: 10402, name: 'Music' },
  { id: 9648, tvId: 9648, name: 'Mystery' },
  { id: 10749, tvId: 10749, name: 'Romance' },
  { id: 878, tvId: 10765, name: 'Sci-Fi' },
  { id: 53, tvId: 53, name: 'Thriller' },
  { id: 10752, tvId: 10768, name: 'War' },
  { id: 37, tvId: 37, name: 'Western' },
]

export const EXAMPLE_PROMPTS = [
  'Mind-bending space thriller with a plot twist',
  'Clever heist with a charming crew',
  'Cozy feel-good comedy about friendship',
  'Emotional family drama that makes you cry',
  'Dark detective murder mystery in the rain',
  'Fast-paced survival action in the wild',
]

const STOPWORDS = new Set([
  'a', 'an', 'the', 'and', 'or', 'but', 'in', 'on', 'at', 'to', 'for', 'of', 'with', 'by', 'from',
  'is', 'are', 'was', 'were', 'be', 'been', 'being', 'about', 'into', 'through', 'during', 'before',
  'after', 'above', 'below', 'between', 'under', 'over', 'some', 'any', 'that', 'this', 'these',
  'those', 'very', 'really', 'just', 'like', 'want', 'watch', 'see', 'movie', 'movies', 'film',
  'films', 'show', 'shows', 'series', 'something', 'good', 'great', 'best', 'nice', 'story',
  'stories', 'where', 'when', 'who', 'which', 'what', 'there', 'their', 'they', 'them', 'has',
  'have', 'had', 'make', 'makes', 'me', 'my', 'i', 'we', 'you', 'would', 'could', 'should',
])

const THEME_RULES = [
  {
    triggers: ['twist', 'mind-bending', 'mindbending', 'mindfuck', 'paradox', 'psychological', 'reality', 'dream', 'dreams', 'memory'],
    genres: ['Mystery', 'Sci-Fi', 'Thriller'],
    keywords: ['twist', 'reality', 'memory', 'dream', 'illusion', 'mind', 'secret', 'truth', 'identity', 'psychological', 'paradox', 'time'],
  },
  {
    triggers: ['space', 'alien', 'aliens', 'galaxy', 'planet', 'astronaut', 'cosmos', 'sci-fi', 'scifi', 'future', 'futuristic', 'cyberpunk', 'robot', 'ai'],
    genres: ['Sci-Fi'],
    keywords: ['space', 'astronaut', 'planet', 'galaxy', 'alien', 'earth', 'mission', 'future', 'robot', 'artificial', 'star', 'universe', 'mars'],
  },
  {
    triggers: ['time', 'timetravel', 'loop', 'multiverse'],
    genres: ['Sci-Fi', 'Mystery'],
    keywords: ['time', 'past', 'future', 'loop', 'timeline', 'universe', 'dimension', 'travel'],
  },
  {
    triggers: ['heist', 'robbery', 'bank', 'con', 'thief', 'thieves', 'crew', 'caper'],
    genres: ['Crime', 'Thriller', 'Action'],
    keywords: ['heist', 'robbery', 'thief', 'steal', 'vault', 'bank', 'crew', 'plan', 'con', 'mastermind', 'crime'],
  },
  {
    triggers: ['detective', 'murder', 'killer', 'whodunit', 'investigation', 'investigate', 'serial', 'missing', 'noir'],
    genres: ['Mystery', 'Crime', 'Thriller'],
    keywords: ['detective', 'murder', 'killer', 'investigat', 'mystery', 'crime', 'suspect', 'case', 'missing', 'police', 'clue'],
  },
  {
    triggers: ['funny', 'hilarious', 'laugh', 'cozy', 'lighthearted', 'feel-good', 'feelgood', 'wholesome', 'uplifting', 'fun'],
    genres: ['Comedy', 'Family'],
    keywords: ['comedy', 'funny', 'friend', 'friends', 'laugh', 'hilarious', 'awkward', 'life', 'heartwarming', 'charming', 'adventure'],
  },
  {
    triggers: ['cry', 'sad', 'emotional', 'heartbreaking', 'touching', 'tearjerker', 'grief', 'moving'],
    genres: ['Drama', 'Romance'],
    keywords: ['love', 'family', 'loss', 'grief', 'father', 'mother', 'daughter', 'son', 'life', 'heart', 'bond', 'journey', 'struggle'],
  },
  {
    triggers: ['scary', 'terrifying', 'creepy', 'ghost', 'haunted', 'demon', 'supernatural', 'zombie', 'slasher', 'nightmare'],
    genres: ['Horror', 'Thriller'],
    keywords: ['haunted', 'ghost', 'demon', 'evil', 'terror', 'curse', 'nightmare', 'supernatural', 'zombie', 'survive', 'dark', 'horror'],
  },
  {
    triggers: ['love', 'romantic', 'romance', 'date', 'couple', 'wedding', 'heartbreak', 'crush'],
    genres: ['Romance'],
    keywords: ['love', 'romance', 'romantic', 'couple', 'relationship', 'wedding', 'heart', 'fall', 'soulmate'],
  },
  {
    triggers: ['survival', 'survive', 'stranded', 'wild', 'wilderness', 'apocalypse', 'post-apocalyptic', 'disaster'],
    genres: ['Adventure', 'Thriller', 'Action'],
    keywords: ['survive', 'survival', 'stranded', 'wild', 'island', 'mountain', 'disaster', 'escape', 'apocalypse', 'alone'],
  },
  {
    triggers: ['revenge', 'vengeance', 'assassin', 'hitman', 'spy', 'espionage', 'agent', 'gangster', 'mafia', 'cartel'],
    genres: ['Action', 'Crime', 'Thriller'],
    keywords: ['revenge', 'vengeance', 'assassin', 'spy', 'agent', 'mission', 'mafia', 'gang', 'cartel', 'enemy', 'hunt'],
  },
  {
    triggers: ['magic', 'magical', 'dragon', 'wizard', 'myth', 'kingdom', 'medieval', 'epic', 'quest'],
    genres: ['Fantasy', 'Adventure'],
    keywords: ['magic', 'kingdom', 'dragon', 'wizard', 'quest', 'world', 'ancient', 'power', 'realm', 'legend'],
  },
  {
    triggers: ['road', 'trip', 'travel', 'journey', 'coming-of-age', 'teen', 'school', 'college'],
    genres: ['Adventure', 'Comedy', 'Drama'],
    keywords: ['road', 'trip', 'journey', 'travel', 'summer', 'youth', 'school', 'teen', 'growing', 'friend'],
  },
  {
    triggers: ['war', 'soldier', 'battle', 'army', 'ww2', 'world war', 'historical', 'true'],
    genres: ['War', 'History', 'Drama'],
    keywords: ['war', 'soldier', 'battle', 'army', 'mission', 'military', 'true', 'history', 'country', 'front'],
  },
]

export function tokenize(text) {
  return String(text || '')
    .toLowerCase()
    .replace(/[^a-z0-9\s-]/g, ' ')
    .split(/\s+/)
    .map(word => word.trim())
    .filter(word => word.length >= 2 && !STOPWORDS.has(word))
}

export function parseVibePrompt(prompt = '', selectedGenreNames = []) {
  const lower = String(prompt || '').toLowerCase()
  const tokens = [...new Set(tokenize(lower))]
  const inferredGenres = new Set()
  const expandedKeywords = new Set(tokens)

  for (const rule of THEME_RULES) {
    const matched = rule.triggers.some(trigger =>
      trigger.includes(' ') ? lower.includes(trigger) : tokens.some(t => t === trigger || t.startsWith(trigger)),
    )
    if (matched) {
      for (const g of rule.genres) inferredGenres.add(g)
      for (const k of rule.keywords) expandedKeywords.add(k)
    }
  }

  let minYear = null
  let maxYear = null
  const decadeMatch = lower.match(/\b(19[5-9]0|20[0-2]0)s\b|\b([5-9]0)s\b/)
  if (decadeMatch) {
    const base = decadeMatch[1] ? Number(decadeMatch[1]) : 1900 + Number(decadeMatch[2])
    minYear = base
    maxYear = base + 9
  } else if (/\b(classic|old|retro|vintage)\b/.test(lower)) {
    maxYear = 1999
  } else if (/\b(recent|latest|modern|new)\b/.test(lower)) {
    minYear = 2020
  } else {
    const yearMatch = lower.match(/\b(19\d{2}|20\d{2})\b/)
    if (yearMatch) {
      const y = Number(yearMatch[1])
      minYear = y - 1
      maxYear = y + 1
    }
  }

  const searchQuery = tokens.slice(0, 4).join(' ')
  const selectedIds = (type = 'movie') => {
    const names = selectedGenreNames.length ? selectedGenreNames : [...inferredGenres]
    return [...new Set(
      names
        .map(name => GENRE_LIST.find(g => g.name === name))
        .filter(Boolean)
        .map(g => (type === 'tv' ? g.tvId : g.id)),
    )]
  }

  return {
    tokens,
    expandedKeywords: [...expandedKeywords],
    inferredGenres: [...inferredGenres],
    minYear,
    maxYear,
    searchQuery,
    selectedIds,
  }
}

export function rankByVibe(titles, { genres = [], prompt = '', type = 'movie' } = {}) {
  const parsed = parseVibePrompt(prompt, genres)
  const seen = new Set()
  const results = []

  for (const item of titles) {
    if (!item?.id || !item.name) continue
    if (type && type !== 'both' && item.type !== type) continue
    const key = playerUrl(item)
    if (seen.has(key)) continue
    seen.add(key)

    const itemGenres = tags(item)
    const matchedGenres = genres.filter(g => itemGenres.includes(g))
    const matchedInferred = parsed.inferredGenres.filter(g => !genres.includes(g) && itemGenres.includes(g))

    const titleText = item.name.toLowerCase()
    const descText = (item.description || '').toLowerCase()
    const directMatches = []
    const themeMatches = []

    for (const token of parsed.tokens) {
      const stem = token.length > 5 ? token.slice(0, -1) : token
      if (titleText.includes(token) || titleText.includes(stem)) {
        directMatches.push(token)
      } else if (descText.includes(token) || descText.includes(stem)) {
        directMatches.push(token)
      }
    }

    for (const kw of parsed.expandedKeywords) {
      if (directMatches.includes(kw)) continue
      if (titleText.includes(kw) || descText.includes(kw)) {
        themeMatches.push(kw)
      }
    }

    const year = Number(item.year) || 0
    const eraMatch = (parsed.minYear || parsed.maxYear) && year
      ? (!parsed.minYear || year >= parsed.minYear) && (!parsed.maxYear || year <= parsed.maxYear)
      : false

    // Filter out totally unrelated titles when the user gave genres or a prompt
    if (genres.length && !matchedGenres.length) continue

    let score = Number(item.rating || 5) * 1.4
    score += matchedGenres.length * 18
    if (genres.length > 1 && matchedGenres.length === genres.length) score += 10
    score += matchedInferred.length * 8
    score += Math.min(directMatches.length, 4) * 14
    score += Math.min(themeMatches.length, 4) * 5
    if (eraMatch) score += 10

    const reasons = []
    if (matchedGenres.length) reasons.push(matchedGenres.join(' · '))
    else if (matchedInferred.length) reasons.push(matchedInferred.join(' · '))
    if (directMatches.length) reasons.push('Matches ' + directMatches.slice(0, 3).map(w => `“${w}”`).join(', '))
    else if (themeMatches.length) reasons.push('Vibe: ' + themeMatches.slice(0, 3).join(', '))
    if (eraMatch) reasons.push(`${item.year} era`)

    results.push({
      item,
      score,
      matchedGenres,
      directMatches,
      reason: reasons.join(' · '),
    })
  }

  return results.sort((a, b) => b.score - a.score)
}
