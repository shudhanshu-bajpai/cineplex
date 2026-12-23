import test from 'node:test'
import assert from 'node:assert/strict'
import { serveCatalog, chooseVideo } from '../api/catalog.js'
import { bookmark, categories, playerUrl } from '../src/catalog.js'

async function run(query, { method = 'GET', token = 'test' } = {}) {
  const res = {
    headers: {},
    setHeader(key, value) { this.headers[key] = value },
    end(body) { this.data = JSON.parse(body) },
  }
  await serveCatalog({ method, url: '/api/catalog?' + query }, res, token)
  return res
}

test('invalid inputs and missing configuration never contact TMDB', async t => {
  const fetch = t.mock.method(globalThis, 'fetch', () => { throw new Error('Unexpected request') })
  for (const query of ['category=account', 'type=tv&id=../1', 'type=person&id=5', 'type=movie&id=', '']) {
    assert.equal((await run(query)).statusCode, 400)
  }
  assert.equal((await run('category=movie/popular', { token: '' })).statusCode, 503)
  assert.equal((await run('category=tv/popular', { method: 'POST' })).statusCode, 405)
  assert.equal(fetch.mock.callCount(), 0)
})

test('all client categories return normalized titles without the token', async t => {
  t.mock.method(globalThis, 'fetch', async (url, options) => {
    assert.equal(options.headers.Authorization, 'Bearer test')
    assert.equal(url.origin, 'https://api.themoviedb.org')
    const field = url.pathname.includes('/tv/') ? 'name' : 'title'
    return Response.json({ results: [
      null, { id: 1, [field]: 'Title', backdrop_path: '/image.jpg', genre_ids: [12, 35], overview: 'Test description', original_language: 'en' },
      { id: 2, adult: true, title: 'Excluded' },
    ] })
  })
  for (const [category] of categories) {
    const res = await run(new URLSearchParams({ category }))
    assert.equal(res.statusCode, 200)
    assert.deepEqual(res.data.titles, [{
      id: 1, type: category.startsWith('tv/') ? 'tv' : 'movie', name: 'Title',
      language: 'en', genreIds: [12, 35], description: 'Test description', release: '', poster: null, year: '', rating: null, image: 'https://image.tmdb.org/t/p/w500/image.jpg',
    }])
    assert.equal(playerUrl(res.data.titles[0]), category.startsWith('tv/') ? '/player/1?type=tv' : '/player/1')
  }
})

test('only usable YouTube keys are chosen, preferring official trailers', () => {
  const clip = { site: 'YouTube', key: 'abcdef_1234', type: 'Clip' }
  const trailer = { ...clip, type: 'Trailer' }
  const official = { ...trailer, official: true }
  assert.equal(chooseVideo([null, { ...clip, site: 'Vimeo' }, { ...clip, key: '?bad' }]), undefined)
  assert.equal(chooseVideo([clip, trailer, official]), official)
  assert.equal(chooseVideo([clip, trailer]), trailer)
})

test('TV videos use TV endpoint and fall back when localized results are empty', async t => {
  const requests = []
  t.mock.method(globalThis, 'fetch', async url => {
    requests.push(url.pathname + url.search)
    return Response.json({ results: [] })
  })
  const res = await run('id=123&type=tv')
  assert.deepEqual(res.data, { video: null })
  assert.deepEqual(requests, ['/3/tv/123/videos?language=en-US', '/3/tv/123/videos?language=null'])
})

test('malformed and unauthorized responses become errors without leaking details', async t => {
  const fetch = t.mock.method(globalThis, 'fetch', async () => Response.json({ error: 'private' }, { status: 401 }))
  assert.equal((await run('id=3&type=movie')).statusCode, 502)
  assert.equal(fetch.mock.callCount(), 1)
  fetch.mock.mockImplementation(async () => Response.json({ invalid: 'private' }))
  const res = await run('category=movie/popular')
  assert.equal(res.statusCode, 502)
  assert.doesNotMatch(JSON.stringify(res.data), /private/)
})

test('concurrent category requests share one retry after a connection reset', async t => {
  let count = 0
  t.mock.method(globalThis, 'fetch', async () => {
    if (++count === 1) throw new TypeError('fetch failed')
    return Response.json({ results: [] })
  })
  const results = await Promise.all([run('category=movie/upcoming'), run('category=movie/upcoming')])
  assert.equal(count, 2)
  for (const res of results) assert.equal(res.statusCode, 200)
})

test('bookmarking a diary entry leaves private details only in the diary', () => {
  const title = { id: 1, name: 'Film', type: 'movie', rating: '7.5' }
  const entry = { ...title, score: 5, note: 'Private note', watchedAt: Date.now() }
  assert.deepEqual(bookmark(entry), title)
  assert.equal(entry.note, 'Private note')
})
