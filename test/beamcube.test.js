import test from 'node:test'
import assert from 'node:assert/strict'
import { beamcubeUrl } from '../src/beamcube.js'

test('builds external BeamCube URLs for movies and TV shows', () => {
  assert.equal(
    beamcubeUrl({ type: 'movie', id: 550 }),
    'https://embed.beamcube.top/embed/movie/550',
  )
  assert.equal(
    beamcubeUrl({ type: 'tv', id: 1396, season: 2, episode: 5 }),
    'https://embed.beamcube.top/embed/tv/1396/2/5',
  )
  assert.equal(beamcubeUrl({ type: 'movie', id: '../bad' }), null)
})
