import { discoveryRequest, discoveryResult, normalizeTitle } from '../server/discovery.js'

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

async function fetchData(path, token, query = {}) {
  const url = new URL('https://api.themoviedb.org/3/' + path)
  url.search = new URLSearchParams({ language: 'en-US', ...query })
  const signal = AbortSignal.timeout(5000)
  for (let attempt = 0; ; attempt++) {
    try {
      const response = await fetch(url, {
        headers: { Authorization: 'Bearer ' + token },
        signal,
      })
      if (response.status >= 500) throw new TypeError('Temporary catalog failure')
      if (!response.ok) throw new Error('Catalog unavailable')
      return await response.json()
    } catch (error) {
      if (!(error instanceof TypeError) || attempt >= 2 || signal.aborted) throw error
      await new Promise(resolve => setTimeout(resolve, 250 * (attempt + 1)))
    }
  }
}

async function request(path, token, language = 'en-US') {
  const { results } = await fetchData(path, token, { language })
  if (!Array.isArray(results)) throw new Error('Invalid catalog response')
  return results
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
  const params = new URL(req.url, 'http://localhost').searchParams
  const discovery = discoveryRequest(params)
  const path = params.has('action') ? null : endpoint(params)
  if (!path && !discovery) return send(400, { error: 'Invalid category or title' })
  if (!token) return send(503, { error: 'Catalog is not configured' })

  try {
    if (discovery) {
      const data = await fetchData(discovery.path, token, discovery.query)
      const result = discoveryResult(params, data)
      return result ? send(200, result) : send(404, { error: 'Unavailable' })
    }
    if (categories.has(path)) {
      const results = await categoryResults(path, token)
      const type = path.startsWith('tv/') ? 'tv' : 'movie'
      const titles = results.map(item => normalizeTitle(item, type)).filter(Boolean)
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
