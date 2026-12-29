import test from 'node:test'
import assert from 'node:assert/strict'
import { parseVibePrompt, rankByVibe } from '../src/vibe.js'
import { discoveryRequest, discoveryResult } from '../server/discovery.js'

test('parseVibePrompt extracts keywords, inferred genres, and era ranges', () => {
  const parsed = parseVibePrompt('a mind-bending 90s space thriller with a twist')
  assert.equal(parsed.minYear, 1990)
  assert.equal(parsed.maxYear, 1999)
  assert.ok(parsed.inferredGenres.includes('Sci-Fi'))
  assert.ok(parsed.inferredGenres.includes('Thriller'))
  assert.ok(parsed.tokens.includes('space'))
  assert.ok(parsed.tokens.includes('twist'))
  assert.ok(!parsed.tokens.includes('with'))
})

test('rankByVibe prioritizes matching genres and prompt keywords with reasons', () => {
  const titles = [
    {
      id: 1, type: 'movie', name: 'Generic Action', genreIds: [28],
      description: 'Car chases in the city.', year: '2022', rating: '8.8',
    },
    {
      id: 2, type: 'movie', name: 'Deep Orbit', genreIds: [878, 53],
      description: 'An astronaut stranded in space uncovers a psychological twist.', year: '2019', rating: '7.9',
    },
    {
      id: 3, type: 'movie', name: 'Space Laughs', genreIds: [878, 35],
      description: 'A silly comedy set on a spaceship.', year: '2021', rating: '7.2',
    },
  ]

  const ranked = rankByVibe(titles, {
    genres: ['Sci-Fi', 'Thriller'],
    prompt: 'stranded space thriller with a twist',
    type: 'movie',
  })

  assert.equal(ranked[0].item.id, 2)
  assert.deepEqual(ranked[0].matchedGenres, ['Sci-Fi', 'Thriller'])
  assert.match(ranked[0].reason, /Sci-Fi · Thriller/)
  assert.equal(ranked.some(r => r.item.id === 1), false)
})

test('discoveryRequest and discoveryResult handle action=discover cleanly', () => {
  const req = discoveryRequest(new URLSearchParams({
    action: 'discover',
    type: 'movie',
    genres: '878,53',
    minYear: '2010',
    maxYear: '2024',
    sort: 'vote_average',
  }))
  assert.equal(req.path, 'discover/movie')
  assert.equal(req.query.with_genres, '878,53')
  assert.equal(req.query['primary_release_date.gte'], '2010-01-01')
  assert.equal(req.query['primary_release_date.lte'], '2024-12-31')

  const res = discoveryResult(new URLSearchParams({ action: 'discover', type: 'movie' }), {
    total_pages: 5,
    results: [{ id: 157336, title: 'Interstellar', genre_ids: [12, 18, 878], overview: 'Space mission', release_date: '2014-11-05', vote_average: 8.4 }],
  })
  assert.equal(res.titles.length, 1)
  assert.equal(res.titles[0].name, 'Interstellar')
  assert.equal(res.pages, 5)
})
