import { useEffect, useState } from 'react'
import { Navigate, Routes, Route, useLocation } from 'react-router-dom'
import { onAuthStateChanged } from 'firebase/auth'
import { ToastContainer } from 'react-toastify'
import 'react-toastify/dist/ReactToastify.css'
import { auth } from './firebase'
import Home from './pages/Home/Home'
import Login from './pages/Login/Login'
import Player from './pages/Player/Player'

function App() {
  const [user, setUser] = useState(auth ? undefined : null)
  const [pending, setPending] = useState(false)
  const { pathname, search, state } = useLocation()

  useEffect(() => {
    if (auth) return onAuthStateChanged(auth, setUser, () => setUser(null))
  }, [])

  if (user === undefined) return <p className="status" role="status">Loading…</p>
  const login = <Navigate to="/login" replace state={{ from: pathname + search }} />
  const redirectHome = user || ['list', 'diary', 'profile', 'admin'].includes(new URLSearchParams(search).get('view'))
  const home = <Navigate to={'/home' + search} replace />
  const from = /^\/(home|player\/\d+)(\?|$)/.test(state?.from) ? state.from : '/home'

  return (
    <>
      <ToastContainer theme="dark" position="bottom-right" />
      <Routes>
        <Route path="/" element={redirectHome ? home : <Home user={null} />} />
        <Route path="/login" element={user && !pending ? <Navigate to={from} replace state={{ save: state?.save, log: state?.log }} /> : <Login onPending={setPending} />} />
        <Route path="/home" element={user ? <Home key={user.uid} user={user} /> : login} />
        <Route path="/player/:id" element={<Player />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </>
  )
}

export default App
