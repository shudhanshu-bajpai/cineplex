const validId = value => /^[1-9]\d{0,9}$/.test(value)
const titleType = value => value === 'movie' || value === 'tv'
const image = (path, size = 'w500') => path ? 'https://image.tmdb.org/t/p/' + size + path : null

// Only build upstream paths here. User queries always go through URLSearchParams.
export function discoveryRequest(params) {
  const type = params.get('type')
  const id = params.get('id')
  switch (params.get('action')) {
    case 'search': {
      const query = params.get('q')?.trim()
      const page = params.get('page') || '1'
      if (!query || query.length > 100 || !validId(page) || Number(page) > 500) return
      return { path: 'search/multi', query: { query, page, include_adult: 'false' } }
    }
    case 'title':
      if (titleType(type) && validId(id)) {
        return { path: type + '/' + id, query: { append_to_response: 'credits,watch/providers' } }
      }
      break
    case 'person':
      if (validId(id)) return { path: 'person/' + id, query: { append_to_response: 'combined_credits' } }
      break
    case 'discover': {
      const format = type === 'tv' ? 'tv' : 'movie'
      const page = params.get('page') || '1'
      if (!validId(page) || Number(page) > 20) return
      const genres = (params.get('genres') || '').split(',').map(s => s.trim()).filter(validId).slice(0, 5)
      const minYear = params.get('minYear')
      const maxYear = params.get('maxYear')
      const query = {
        include_adult: 'false',
        sort_by: params.get('sort') === 'popularity' ? 'popularity.desc' : 'vote_average.desc',
        'vote_count.gte': format === 'tv' ? '80' : '200',
        page,
      }
      if (genres.length) {
        const sep = params.get('genreMode') === 'any' ? '|' : ','
        query.with_genres = genres.join(sep)
      }
      const dateKey = format === 'tv' ? 'first_air_date' : 'primary_release_date'
      if (/^\d{4}$/.test(minYear || '')) query[dateKey + '.gte'] = `${minYear}-01-01`
      if (/^\d{4}$/.test(maxYear || '')) query[dateKey + '.lte'] = `${maxYear}-12-31`
      return { path: 'discover/' + format, query }
    }
  }
}

export function normalizeTitle(item, type = item?.media_type) {
  if (!titleType(type) || !validId(item?.id) || item.adult || !(item.title || item.name)) return null
  const release = item.release_date || item.first_air_date || ''
  return {
    id: item.id, type, name: item.title || item.name,
    image: image(item.backdrop_path), language: item.original_language,
    genreIds: item.genre_ids || item.genres?.map(genre => genre.id) || [],
    description: item.overview || '', release, poster: image(item.poster_path),
    year: release.slice(0, 4),
    rating: item.vote_average > 0 ? item.vote_average.toFixed(1) : null,
  }
}

function person(item) {
  if (!validId(item?.id) || !item.name || item.adult) return null
  return {
    id: item.id, name: item.name, portrait: image(item.profile_path, 'w185'),
    role: item.character || item.known_for_department || '',
  }
}

const types = ['flatrate', 'free', 'ads', 'rent', 'buy']
function availability(data) {
  const regions = {}
  for (const [code, listing] of Object.entries(data || {})) {
    if (!/^[A-Z]{2}$/.test(code) || !/^https:\/\/www\.themoviedb\.org\//.test(listing?.link)) continue
    const options = {}
    for (const key of types) {
      const seen = new Set()
      const providers = []
      for (const provider of listing[key] || []) {
        if (!provider?.provider_name || seen.has(provider.provider_name)) continue
        seen.add(provider.provider_name)
        providers.push({ name: provider.provider_name, logo: image(provider.logo_path, 'w92') })
      }
      if (providers.length) options[key] = providers
    }
    if (Object.keys(options).length) regions[code] = { link: listing.link, options }
  }
  return regions
}

export function discoveryResult(params, data) {
  const action = params.get('action')
  if (action === 'discover') {
    if (!Array.isArray(data?.results)) throw new Error('Invalid discover response')
    const format = params.get('type') === 'tv' ? 'tv' : 'movie'
    return {
      titles: data.results.map(item => normalizeTitle(item, format)).filter(Boolean),
      pages: Math.min(data.total_pages || 1, 20),
    }
  }
  if (action === 'search') {
    if (!Array.isArray(data?.results)) throw new Error('Invalid search response')
    return {
      people: data.results.filter(item => item?.media_type === 'person').map(person).filter(Boolean),
      titles: data.results.map(item => normalizeTitle(item)).filter(Boolean),
      pages: Math.min(data.total_pages || 1, 500),
    }
  }
  if (action === 'person') {
    const artist = person(data)
    if (!artist) return null
    const credits = data.combined_credits || {}
    const filmography = new Map()
    const work = [...(credits.cast || []), ...(credits.crew || [])].sort((a, b) => b.popularity - a.popularity)
    for (const credit of work) {
      const title = normalizeTitle(credit)
      if (title) filmography.set(title.type + title.id, title)
    }
    return { artist, titles: [...filmography.values()].slice(0, 100) }
  }
  const item = normalizeTitle(data, params.get('type'))
  if (!item) return null
  const cast = (data.credits?.cast || []).map(person).filter(Boolean)
  const homepage = typeof data.homepage === 'string' && /^https:\/\//.test(data.homepage) ? data.homepage : null
  return {
    item, backdrop: image(data.backdrop_path, 'w1280'),
    minutes: data.runtime || data.episode_run_time?.[0] || null,
    seasons: data.number_of_seasons || null,
    homepage,
    cast: [...new Map(cast.map(actor => [actor.id, actor])).values()].slice(0, 12),
    regions: availability(data['watch/providers']?.results),
  }
}
