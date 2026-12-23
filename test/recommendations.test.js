import test from 'node:test'
import assert from 'node:assert/strict'
import { recommend, tasteProfile } from '../src/recommendations.js'

const comedy = { type: 'movie', id: 1, genreIds: [35], rating: '9.8' }
const action = { type: 'tv', id: 1, genreIds: [10759], rating: '7.2' }
const both = { type: 'movie', id: 2, genreIds: [35, 28], rating: '6.1' }
const options = [comedy, action, both]

test('a mutual match outranks a more popular one-sided match', () => {
  const [first, second] = recommend(options, { preferences: ['Feel good', 'Adrenaline'] })
  assert.equal(first.item, both)
  assert.equal(first.fit.length, 2)
  assert.equal(second.fit.length, 1)
})

test('watches, duplicates, future releases and different formats are filtered independently', () => {
  const pool = [...options, action, { ...action, id: 3, release: '2026-03-02' }]
  const matches = recommend(pool, { diary: [comedy], today: '2026-03-01' })
  assert.deepEqual(matches.map(match => match.item), [action, both])
  assert.equal(recommend(pool, { type: 'tv', today: '2026-03-01' }).length, 1)
  assert.equal(recommend(pool, { preferences: ['Dark'] }).length, 0)
})

test('ratings affect picks across TV and film, unrated watches do not distort the average', () => {
  const diary = [{ ...action, id: 10, score: 5 }, { ...comedy, id: 12, score: 1 }, both]
  const profile = tasteProfile(diary)
  assert.equal(profile.average, '3.0')
  assert.equal(profile.weights.get('Action'), 2)
  assert.deepEqual(profile.genres, [['Action', 2], ['Comedy', 2]])
  assert.equal(recommend(options, { diary })[0].item, action)
  assert.equal(tasteProfile([]).average, null)
})

test('watchlist breaks ties and watched titles stay excluded', () => {
  const saved = { ...comedy, id: 70 }
  assert.equal(recommend([comedy, saved], { saved: [saved] })[0].item, saved)
  assert.deepEqual(recommend([saved], { saved: [saved], diary: [saved] }), [])
})
