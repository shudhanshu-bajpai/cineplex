import Brand from '../Brand'
import './Footer.css'

export default function Footer() {
  return (
    <footer className="footer">
      <Brand />
      <p>This product uses the <a href="https://www.themoviedb.org/">TMDB</a> API but is not endorsed or certified by TMDB.</p>
    </footer>
  )
}
