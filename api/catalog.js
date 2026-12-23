const categories = new Set([
  'trending/movie/week', 'movie/popular', 'movie/top_rated', 'movie/upcoming', 'movie/now_playing', 'tv/popular',
])

function endpoint(params) {
  const category = params.get('category')
  if (categories.has(category)) return category
  const type = params.get('type')
  const id = params.get('id')
  if ((type === 'movie' || type === 'tv') && /^[1-9]\d{0,9}$/.test(id)) {
    return `${type}/${id}/videos`
  }
}

export function chooseVideo(results) {
  const videos = results.filter(video =>
    video?.site === 'YouTube' && /^[\w-]{11}$/.test(video.key))
  return videos.find(video => video.type === 'Trailer' && video.official)
    ?? videos.find(video => video.type === 'Trailer')
    ?? videos.find(video => video.type === 'Teaser')
    ?? videos[0]
}

async function request(path, token, language = 'en-US') {
  const url = new URL('https://api.themoviedb.org/3/' + path)
  url.searchParams.set('language', language)
  const signal = AbortSignal.timeout(5000)
  for (let attempt = 0; ; attempt++) {
    try {
      const response = await fetch(url, {
        headers: { Authorization: 'Bearer ' + token },
        signal,
      })
      if (response.status >= 500) throw new TypeError('Temporary catalog failure')
      if (!response.ok) throw new Error('Catalog unavailable')
      const { results } = await response.json()
      if (!Array.isArray(results)) throw new Error('Invalid catalog response')
      return results
    } catch (error) {
      if (!(error instanceof TypeError) || attempt >= 2 || signal.aborted) throw error
      await new Promise(resolve => setTimeout(resolve, 250 * (attempt + 1)))
    }
  }
}

// Share simultaneous requests for a category, including React's development remount.
const pending = new Map()
function categoryResults(path, token) {
  if (!pending.has(path)) {
    pending.set(path, request(path, token).finally(() => pending.delete(path)))
  }
  return pending.get(path)
}

export async function serveCatalog(req, res, token) {
  function send(status, data) {
    res.statusCode = status
    res.setHeader('Content-Type', 'application/json')
    if (status === 200) res.setHeader('Cache-Control', 'public, max-age=300, s-maxage=1800')
    res.end(JSON.stringify(data))
  }

  if (req.method !== 'GET') {
    res.setHeader('Allow', 'GET')
    return send(405, { error: 'GET required' })
  }
  const path = endpoint(new URL(req.url, 'http://localhost').searchParams)
  if (!path) return send(400, { error: 'Invalid category or title' })
  if (!token) return send(503, { error: 'Catalog is not configured' })

  try {
    if (categories.has(path)) {
      const results = await categoryResults(path, token)
      const titles = results.filter(item => item?.id && (item.title || item.name) && !item.adult)
        .map(item => ({
          id: item.id, type: path.startsWith('tv/') ? 'tv' : 'movie', name: item.title || item.name,
          image: item.backdrop_path ? 'https://image.tmdb.org/t/p/w500' + item.backdrop_path : null,
          language: item.original_language,
          genreIds: Array.isArray(item.genre_ids) ? item.genre_ids : [],
          description: item.overview || '',
          release: item.release_date || item.first_air_date || '',
          poster: item.poster_path ? 'https://image.tmdb.org/t/p/w500' + item.poster_path : null,
          year: (item.release_date || item.first_air_date || '').slice(0, 4),
          rating: item.vote_average > 0 ? item.vote_average.toFixed(1) : null,
        }))
      return send(200, { titles })
    }
    let video = chooseVideo(await request(path, token))
    if (!video) video = chooseVideo(await request(path, token, 'null'))
    return send(200, { video: video ? {
      key: video.key, name: video.name, type: video.type, date: video.published_at?.slice(0, 10),
    } : null })
  } catch {
    return send(502, { error: 'Cannot load the catalog right now' })
  }
}

export default function handler(req, res) {
  return serveCatalog(req, res, process.env.TMDB_READ_TOKEN)
}
