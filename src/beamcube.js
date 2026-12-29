const VALID_TMDB_ID = /^[1-9]\d{0,9}$/
const VALID_IMDB_ID = /^tt\d{5,12}$/

export function beamcubeUrl({ type = 'movie', id, season = 1, episode = 1 }) {
  const value = String(id ?? '')
  if (!VALID_TMDB_ID.test(value) && !VALID_IMDB_ID.test(value)) return null
  if (type === 'tv') {
    const s = Number.isInteger(Number(season)) && Number(season) > 0 ? Number(season) : 1
    const e = Number.isInteger(Number(episode)) && Number(episode) > 0 ? Number(episode) : 1
    return `https://embed.beamcube.top/embed/tv/${value}/${s}/${e}`
  }
  return `https://embed.beamcube.top/embed/movie/${value}`
}
