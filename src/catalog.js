export const categories = [
  ['trending/movie/week', 'Trending now'],
  ['movie/popular', 'Popular Movies'],
  ['tv/popular', 'TV Shows'],
  ['movie/top_rated', 'Top Rated Movies'],
  ['movie/upcoming', 'Upcoming Movies'],
  ['movie/now_playing', 'Now Playing'],
]

export function playerUrl({ type, id }) {
  return '/player/' + id + (type === 'tv' ? '?type=tv' : '')
}

export async function catalog(params, signal) {
  const response = await fetch('/api/catalog?' + new URLSearchParams(params), { signal })
  if (!response.ok) {
    const error = new Error('Catalog unavailable')
    error.status = response.status
    throw error
  }
  return response.json()
}

// Bookmarks can originate in the diary. Never duplicate private notes or ratings.
export function bookmark(item) {
  const title = { ...item }
  delete title.score
  delete title.note
  delete title.watchedAt
  return title
}

export function titleUrl({ type, id }) {
  return '?view=title&type=' + type + '&id=' + id
}
