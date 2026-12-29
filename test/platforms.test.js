import test from 'node:test'
import assert from 'node:assert/strict'
import { providerUrl } from '../src/platforms.js'
import { discoveryResult } from '../server/discovery.js'

test('maps known streaming platforms to official search URLs and falls back to TMDB link', () => {
  const fallback = 'https://www.themoviedb.org/movie/550/watch?locale=IN'
  assert.equal(
    providerUrl('Netflix', 'Fight Club', fallback),
    'https://www.netflix.com/search?q=Fight%20Club',
  )
  assert.equal(
    providerUrl('Amazon Prime Video', 'Fight Club', fallback),
    'https://www.primevideo.com/search?phrase=Fight%20Club',
  )
  assert.equal(
    providerUrl('JioHotstar', 'Interstellar', fallback),
    'https://www.hotstar.com/in/explore?search_query=Interstellar',
  )
  assert.equal(
    providerUrl('Some Regional Service', 'Fight Club', fallback),
    fallback,
  )
})

test('discoveryResult includes provider logos and validated homepage URL', () => {
  const params = new URLSearchParams({ action: 'title', type: 'movie', id: '550' })
  const result = discoveryResult(params, {
    id: 550,
    title: 'Fight Club',
    homepage: 'https://www.foxmovies.com/movies/fight-club',
    'watch/providers': {
      results: {
        IN: {
          link: 'https://www.themoviedb.org/movie/550/watch?locale=IN',
          flatrate: [
            { provider_name: 'Netflix', logo_path: '/netflix.jpg' },
            { provider_name: 'Netflix', logo_path: '/netflix.jpg' },
          ],
        },
      },
    },
  })
  assert.equal(result.homepage, 'https://www.foxmovies.com/movies/fight-club')
  assert.deepEqual(result.regions.IN.options.flatrate, [
    { name: 'Netflix', logo: 'https://image.tmdb.org/t/p/w92/netflix.jpg' },
  ])
})
