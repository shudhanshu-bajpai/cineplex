import { Link } from 'react-router-dom'

export default function Brand() {
  return (
    <Link className="brand" to="/" aria-label="CineVerse home">
      <img src="/cineverse.svg" alt="" width="40" height="38" />
      <span>Cine<span>Verse</span></span>
    </Link>
  )
}
