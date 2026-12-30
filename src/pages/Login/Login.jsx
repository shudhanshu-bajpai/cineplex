import { useState } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { ArrowLeft, ArrowRight, Eye, EyeOff } from 'lucide-react'
import { toast } from 'react-toastify'
import './Login.css'
import Brand from '../../components/Brand'
import { supabase, authenticate, authError } from '../../supabase'

const labels = { login: 'Sign in', signup: 'Create account', reset: 'Send reset link' }
const headings = { login: 'Welcome back', signup: 'Join CineVerse', reset: 'Reset password' }

export default function Login({ onPending }) {
  const { state } = useLocation()
  const [mode, setMode] = useState('login')
  const [email, setEmail] = useState('')
  const [pending, setPending] = useState(false)
  const [reveal, setReveal] = useState(false)
  const [error, setError] = useState('')

  function switchMode(next) {
    setMode(next)
    setReveal(false)
    setError('')
  }

  async function submit(event) {
    event.preventDefault()
    if (pending) return
    const data = new FormData(event.currentTarget)
    const name = data.get('name')?.trim()
    if (mode === 'signup' && !name) return setError('Enter your name.')
    setError('')
    setPending(true)
    onPending(true)
    try {
      const result = await authenticate({
        mode, name, email: email.trim(), password: data.get('password'),
      })
      if (mode === 'reset') {
        toast.success('If this account exists, check your email for a reset link.')
        switchMode('login')
      } else if (result?.needsConfirmation) {
        toast.info('Account created! Check your email to confirm, then sign in.')
        switchMode('login')
      }
    } catch (error) {
      setError(authError(error))
    } finally {
      setPending(false)
      onPending(false)
    }
  }

  return (
    <main className="login">
      <div className="login-art">
        <Brand />
        <div><h2>Interstellar</h2><p>2014 &nbsp; · &nbsp; Christopher Nolan</p></div>
      </div>
      <div className="login-panel">
        <Link className="browse" to="/"><ArrowLeft size={16} /> Back to discover</Link>
        <form className="login-form" onSubmit={submit}>
          <h1>{headings[mode]}</h1>
          <p>{mode === 'reset' ? 'Enter your email to receive a password reset link.' :
            state?.log ? 'Sign in to add ' + state.log.name + ' to your diary.' :
            state?.save ? 'Sign in or create an account to save ' + state.save.name + '.' :
            mode === 'signup' ? 'Create your account to start a personal watchlist.' : 'Sign in to see your watchlist.'}</p>
          {!supabase && <p role="alert">Supabase is not configured. Set VITE_SUPABASE_URL and VITE_SUPABASE_PUBLISHABLE_KEY in .env and restart the app.</p>}
          <fieldset disabled={pending || !supabase}>
            {mode === 'signup' && <label>Name<input name="name" autoComplete="name" required maxLength={80} placeholder="Your name" /></label>}
            <label>Email address<input value={email} onChange={event => setEmail(event.target.value)} name="email" autoComplete="email" type="email" required placeholder="you@example.com" /></label>
            {mode !== 'reset' && <>
              <div className="password">
                <label>Password<input key={mode} name="password" type={reveal ? 'text' : 'password'} minLength={mode === 'signup' ? 6 : undefined} autoComplete={mode === 'signup' ? 'new-password' : 'current-password'} required placeholder={mode === 'signup' ? 'At least 6 characters' : 'Your password'} /></label>
                <button type="button" aria-label={reveal ? 'Hide password' : 'Show password'} onClick={() => setReveal(!reveal)}>
                  {reveal ? <EyeOff size={18} /> : <Eye size={18} />}
                </button>
              </div>
              <div className="login-options">
                <label><input name="remember" type="checkbox" /> Remember me</label>
                {mode === 'login' && <button type="button" onClick={() => switchMode('reset')}>Forgot password?</button>}
              </div>
            </>}
            {error && <p role="alert">{error}</p>}
            <button className="primary" type="submit">{pending ? 'Please wait…' : labels[mode]} <ArrowRight size={18} /></button>
            <p>{mode === 'login' ? <>New to CineVerse? <button type="button" onClick={() => switchMode('signup')}>Sign up</button></>
              : <button type="button" onClick={() => switchMode('login')}>Back to sign in</button>}</p>
          </fieldset>
        </form>
      </div>
    </main>
  )
}
