const PROVIDERS = [
  [/netflix/i, q => `https://www.netflix.com/search?q=${q}`],
  [/amazon|prime video/i, q => `https://www.primevideo.com/search?phrase=${q}`],
  [/hotstar/i, q => `https://www.hotstar.com/in/explore?search_query=${q}`],
  [/disney/i, q => `https://www.disneyplus.com/search?q=${q}`],
  [/apple tv/i, q => `https://tv.apple.com/search?term=${q}`],
  [/youtube/i, q => `https://www.youtube.com/results?search_query=${q}`],
  [/google play/i, q => `https://play.google.com/store/search?q=${q}&c=movies`],
  [/hulu/i, q => `https://www.hulu.com/search?q=${q}`],
  [/\bmax\b|hbo/i, q => `https://www.max.com/search?q=${q}`],
  [/paramount/i, q => `https://www.paramountplus.com/search/?query=${q}`],
  [/peacock/i, q => `https://www.peacocktv.com/watch/search?q=${q}`],
  [/crunchyroll/i, q => `https://www.crunchyroll.com/search?q=${q}`],
  [/mubi/i, q => `https://mubi.com/en/search/films?query=${q}`],
  [/zee5/i, q => `https://www.zee5.com/search?q=${q}`],
  [/sony\s*liv/i, q => `https://www.sonyliv.com/search?q=${q}`],
  [/jiocinema/i, q => `https://www.jiocinema.com/search?q=${q}`],
  [/lionsgate/i, q => `https://lionsgateplay.com/search?q=${q}`],
  [/plex/i, q => `https://watch.plex.tv/search?q=${q}`],
  [/tubi/i, q => `https://tubitv.com/search/${q}`],
]

export function providerUrl(providerName, titleName, fallbackLink) {
  const query = encodeURIComponent(String(titleName || '').trim())
  if (query && providerName) {
    for (const [pattern, build] of PROVIDERS) {
      if (pattern.test(providerName)) return build(query)
    }
  }
  return fallbackLink || null
}
