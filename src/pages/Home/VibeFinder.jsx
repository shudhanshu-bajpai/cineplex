import { useEffect, useState } from 'react'
import { Link, useLocation, useSearchParams } from 'react-router-dom'
import { Bookmark, BookmarkCheck, Play, RotateCcw, Search, Sparkles, Star } from 'lucide-react'
import { catalog, playerUrl, titleUrl } from '../../catalog'
import { tags } from '../../recommendations'
import { EXAMPLE_PROMPTS, GENRE_LIST, parseVibePrompt, rankByVibe } from '../../vibe'
import TitleCards from '../../components/TitleCards/TitleCards'
import './VibeFinder.css'

export default function VibeFinder({ titles, saved, diary, onToggle, onLog }) {
  const [params, setParams] = useSearchParams()
  const { pathname, search } = useLocation()

  const initialGenres = (params.get('genres') || '').split(',').filter(Boolean)
  const initialPrompt = params.get('prompt') || ''
  const initialFormat = params.get('format') || 'movie'

  const [selectedGenres, setSelectedGenres] = useState(initialGenres)
  const [prompt, setPrompt] = useState(initialPrompt)
  const [format, setFormat] = useState(initialFormat)
  const [results, setResults] = useState(null)
  const [searching, setSearching] = useState(false)
  const [error, setError] = useState(false)

  async function runSearch(genresToUse, promptToUse, formatToUse, signal) {
    setSearching(true)
    setError(false)
    const parsed = parseVibePrompt(promptToUse, genresToUse)
    const requests = []
    const typesToFetch = formatToUse === 'both' ? ['movie', 'tv'] : [formatToUse]

    for (const mediaType of typesToFetch) {
      const ids = parsed.selectedIds(mediaType)
      const base = {
        action: 'discover',
        type: mediaType,
        ...(ids.length ? { genres: ids.join(',') } : {}),
        ...(parsed.minYear ? { minYear: String(parsed.minYear) } : {}),
        ...(parsed.maxYear ? { maxYear: String(parsed.maxYear) } : {}),
      }
      requests.push(catalog({ ...base, sort: 'vote_average', page: '1' }, signal).catch(() => null))
      requests.push(catalog({ ...base, sort: 'popularity', page: '1' }, signal).catch(() => null))
    }

    if (parsed.searchQuery) {
      requests.push(catalog({ action: 'search', q: parsed.searchQuery, page: '1' }, signal).catch(() => null))
    }

    const responses = await Promise.all(requests)
    if (signal?.aborted) return

    const fetched = responses.flatMap(res => res?.titles || [])
    let pool = [...fetched, ...titles]
    let ranked = rankByVibe(pool, {
      genres: genresToUse,
      prompt: promptToUse,
      type: formatToUse,
    })

    // If strict AND-genre / era filters returned fewer than 5 movies, broaden with OR-genre discovery.
    if (ranked.length < 5 && (genresToUse.length > 1 || parsed.minYear || parsed.maxYear)) {
      const broadRequests = typesToFetch.map(mediaType => {
        const ids = parsed.selectedIds(mediaType)
        return catalog({
          action: 'discover',
          type: mediaType,
          sort: 'popularity',
          page: '1',
          ...(ids.length ? { genres: ids.join(','), genreMode: 'any' } : {}),
        }, signal).catch(() => null)
      })
      const broadResponses = await Promise.all(broadRequests)
      if (signal?.aborted) return
      pool = [...pool, ...broadResponses.flatMap(res => res?.titles || [])]
      ranked = rankByVibe(pool, {
        genres: genresToUse,
        prompt: promptToUse,
        type: formatToUse,
      })
    }

    if (!pool.length) setError(true)
    setResults(ranked)
    setSearching(false)
  }

  // Auto-run if user opened a shared URL with genres or prompt
  useEffect(() => {
    if (!initialGenres.length && !initialPrompt.trim()) return
    const controller = new AbortController()
    runSearch(initialGenres, initialPrompt, initialFormat, controller.signal)
    return () => controller.abort()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  function toggleGenre(name) {
    setSelectedGenres(current =>
      current.includes(name) ? current.filter(g => g !== name) : [...current, name],
    )
  }

  function syncUrl(nextGenres, nextPrompt, nextFormat) {
    const next = new URLSearchParams()
    next.set('view', 'finder')
    if (nextGenres.length) next.set('genres', nextGenres.join(','))
    if (nextPrompt.trim()) next.set('prompt', nextPrompt.trim())
    if (nextFormat && nextFormat !== 'movie') next.set('format', nextFormat)
    setParams(next, { replace: true })
  }

  function handleSubmit(event) {
    event.preventDefault()
    if (!selectedGenres.length && !prompt.trim()) return
    syncUrl(selectedGenres, prompt, format)
    runSearch(selectedGenres, prompt, format)
  }

  function handleExample(text) {
    setPrompt(text)
    syncUrl(selectedGenres, text, format)
    runSearch(selectedGenres, text, format)
  }

  function handleReset() {
    setSelectedGenres([])
    setPrompt('')
    setFormat('movie')
    setResults(null)
    setError(false)
    setParams({ view: 'finder' }, { replace: true })
  }

  const topFive = results ? results.slice(0, 5) : []
  const more = results ? results.slice(5, 17).map(entry => entry.item) : []
  const canSearch = selectedGenres.length > 0 || prompt.trim().length > 0

  return (
    <section className="vibe-finder">
      <div className="vibe-heading">
        <div>
          <span className="eyebrow"><Sparkles size={16} /> Vibe finder</span>
          <h1>Describe what you want to watch</h1>
          <p>Pick one or more genres and tell us a few words about the mood, plot, or vibe you’re in the mood for.</p>
        </div>
        {(selectedGenres.length > 0 || prompt || results) && (
          <button className="secondary" type="button" onClick={handleReset}>
            <RotateCcw size={16} /> Reset
          </button>
        )}
      </div>

      <form className="vibe-panel" onSubmit={handleSubmit}>
        <div className="vibe-row">
          <fieldset className="vibe-format">
            <legend>Format</legend>
            {[['movie', 'Movies'], ['tv', 'TV Shows'], ['both', 'Both']].map(([value, label]) => (
              <button
                key={value}
                type="button"
                aria-pressed={format === value}
                onClick={() => setFormat(value)}
              >
                {label}
              </button>
            ))}
          </fieldset>
        </div>

        <fieldset className="vibe-genres">
          <legend>
            Genres {selectedGenres.length > 0 && <span>({selectedGenres.length} selected)</span>}
          </legend>
          <div className="genre-chips">
            {GENRE_LIST.map(genre => (
              <button
                key={genre.name}
                type="button"
                aria-pressed={selectedGenres.includes(genre.name)}
                onClick={() => toggleGenre(genre.name)}
              >
                {genre.name}
              </button>
            ))}
          </div>
        </fieldset>

        <div className="vibe-prompt-group">
          <label htmlFor="vibe-prompt">Describe the movie you want to see</label>
          <textarea
            id="vibe-prompt"
            rows={2}
            maxLength={240}
            value={prompt}
            onChange={event => setPrompt(event.target.value)}
            onKeyDown={event => {
              if (event.key === 'Enter' && !event.shiftKey) {
                event.preventDefault()
                if (canSearch) handleSubmit(event)
              }
            }}
            placeholder="e.g. a mind-bending space thriller with a plot twist, or a cozy 90s road trip comedy…"
          />
          <div className="vibe-examples">
            <span>Try:</span>
            {EXAMPLE_PROMPTS.map(example => (
              <button key={example} type="button" onClick={() => handleExample(example)}>
                {example}
              </button>
            ))}
          </div>
        </div>

        <div className="vibe-submit-row">
          <button className="primary" type="submit" disabled={!canSearch || searching}>
            <Search size={16} />
            {searching ? 'Finding top 5 matches…' : 'Find top 5 movies'}
          </button>
        </div>
      </form>

      {error && (
        <p className="notice" role="alert">
          Live discovery is temporarily unavailable — showing matches from the loaded catalog.
        </p>
      )}

      {searching && <p role="status" className="vibe-status">Searching for the best matches…</p>}

      {!searching && results && (
        results.length === 0 ? (
          <div className="vibe-empty" role="status">
            No strong matches found for that combination. Try fewer genres or different keywords.
          </div>
        ) : (
          <>
            <div className="vibe-results-header">
              <h2>Top {topFive.length} matches for you</h2>
            </div>
            <div className="vibe-top-list" aria-live="polite">
              {topFive.map((entry, idx) => {
                const item = entry.item
                const inList = saved.some(record => playerUrl(record) === playerUrl(item))
                const SaveIcon = inList ? BookmarkCheck : Bookmark
                return (
                  <article className={'vibe-top' + (idx === 0 ? ' featured' : '')} key={playerUrl(item)}>
                    <div className="vibe-thumb">
                      <span className="vibe-rank">#{idx + 1}</span>
                      {(item.image || item.poster) && (
                        <img
                          src={item.image || item.poster}
                          alt=""
                          onError={event => { event.currentTarget.hidden = true }}
                        />
                      )}
                    </div>
                    <div>
                      <span className="eyebrow">
                        <Sparkles size={15} /> {idx === 0 ? 'Best match' : `Top pick #${idx + 1}`}
                      </span>
                      <h2>
                        <Link to={titleUrl(item)} state={{ back: true }}>
                          {item.name} ↗
                        </Link>
                      </h2>
                      <div className="metadata">
                        {item.rating && <b><Star size={15} fill="currentColor" /> {item.rating}</b>}
                        {item.year && <span>{item.year}</span>}
                        <span>{item.type === 'tv' ? 'TV show' : 'Movie'}</span>
                        {tags(item).length > 0 && <span>{tags(item).slice(0, 3).join(' · ')}</span>}
                      </div>
                      {entry.reason && <p className="vibe-reason">{entry.reason}</p>}
                      <p>{item.description}</p>
                      <div className="actions">
                        <Link className="primary" to={playerUrl(item)} state={{ home: pathname + search }}>
                          <Play size={16} fill="currentColor" /> Trailer
                        </Link>
                        <Link className="secondary" to={titleUrl(item)} state={{ back: true }}>
                          Details &amp; Where to watch
                        </Link>
                        <button
                          className="secondary"
                          type="button"
                          aria-pressed={inList}
                          aria-label={inList ? 'Remove from watchlist' : 'Save to watchlist'}
                          onClick={() => onToggle(item)}
                        >
                          <SaveIcon size={18} />
                        </button>
                        <button className="log-action" type="button" onClick={() => onLog(item)}>
                          <Star size={16} /> Rate
                        </button>
                      </div>
                    </div>
                  </article>
                )
              })}
            </div>

            {more.length > 0 && (
              <TitleCards
                title="More great matches"
                titles={more}
                grid
                saved={saved}
                onToggle={onToggle}
                onLog={onLog}
                diary={diary}
              />
            )}
          </>
        )
      )}
    </section>
  )
}
