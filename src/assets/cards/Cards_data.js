import panda from './card1.jpg'
import squidGame from './card2.jpg'
import jawan from './card4.jpg'
import lucifer from './card6.jpg'
import sacredGames from './card9.jpg'
import leo from './card13.jpg'
import allOfUs from './card14.jpg'

// Bundled picks keep browsing usable during a TMDB outage.
export const picks = [
  { type: 'movie', id: 9502, name: 'Kung Fu Panda', genreIds: [16,35,28], image: panda, language: 'en', key: 'NRc-ze7Wrxw' },
  { type: 'tv', id: 93405, name: 'Squid Game', genreIds: [18,9648,10759], image: squidGame, language: 'ko', key: 'oqxAJKy0ii4' },
  { type: 'movie', id: 872906, name: 'Jawan', genreIds: [28,53], image: jawan, language: 'hi', key: 'MWOlnZSnXJo' },
  { type: 'tv', id: 63174, name: 'Lucifer', genreIds: [80,10765], image: lucifer, language: 'en', key: 'X4bF_quwNtw' },
  { type: 'tv', id: 79352, name: 'Sacred Games', genreIds: [80,18], image: sacredGames, language: 'hi', key: 'w-Xe8gLBc5I' },
  { type: 'movie', id: 949229, name: 'Leo', genreIds: [28,53], image: leo, language: 'ta', key: 'FZYhL_bVQUQ' },
  { type: 'tv', id: 99966, name: 'All of Us Are Dead', genreIds: [18,10765,10759], image: allOfUs, language: 'ko', key: 'IN5TD4VRcSM' },
]

export const featured = { type: 'tv', id: 79026, name: 'The Protector', key: '80dqOwAOhbo' }
