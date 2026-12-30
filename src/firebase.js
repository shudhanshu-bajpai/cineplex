import { initializeApp } from 'firebase/app'
import {
  browserLocalPersistence, browserSessionPersistence, connectAuthEmulator,
  createUserWithEmailAndPassword, getAuth, sendPasswordResetEmail, setPersistence,
  signInWithEmailAndPassword, signOut, updateProfile,
} from 'firebase/auth'
import { toast } from 'react-toastify'

const emulated = import.meta.env.DEV && import.meta.env.VITE_USE_EMULATORS === 'true'
const config = emulated ? {
  apiKey: 'demo-key', projectId: 'demo-cineverse', appId: 'demo-app',
} : {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY,
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN,
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID,
  storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET,
  messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID,
  appId: import.meta.env.VITE_FIREBASE_APP_ID,
}

export const app = config.apiKey && config.projectId && config.appId ? initializeApp(config) : null
export const auth = app && getAuth(app)
if (auth && emulated) connectAuthEmulator(auth, 'http://127.0.0.1:9099')

let db
async function saveProfile(user, name) {
  const { getFirestore, connectFirestoreEmulator, doc, getDoc, setDoc } = await import('firebase/firestore/lite')
  if (!db) {
    db = getFirestore(app)
    if (emulated) connectFirestoreEmulator(db, '127.0.0.1', 8080)
  }
  const ref = doc(db, 'users', user.uid)
  const profile = await getDoc(ref)
  if (profile.exists()) return
  await setDoc(ref, {
    uid: user.uid, name, email: user.email, authProvider: 'local',
  })
}

export async function authenticate({ mode, name, email, password, remember }) {
  if (mode === 'reset') return sendPasswordResetEmail(auth, email)
  await setPersistence(auth, remember ? browserLocalPersistence : browserSessionPersistence)
  const { user } = mode === 'login'
    ? await signInWithEmailAndPassword(auth, email, password)
    : await createUserWithEmailAndPassword(auth, email, password)

  // The account exists at this point. A failed profile write can be retried on login.
  if (mode === 'signup') {
    try {
      await updateProfile(user, { displayName: name })
    } catch {
      toast.warning('Account created, but Firebase could not save your display name.')
    }
  }
  if (name || user.displayName) {
    try {
      await saveProfile(user, name || user.displayName)
    } catch {
      toast.warning('Signed in, but your Firestore profile could not sync. We’ll retry at your next sign-in.')
    }
  }
}

export function logout() {
  return signOut(auth)
}

export function authError(error) {
  const messages = {
    'auth/invalid-credential': 'Incorrect email or password.',
    'auth/invalid-login-credentials': 'Incorrect email or password.',
    'auth/user-not-found': 'Incorrect email or password.',
    'auth/wrong-password': 'Incorrect email or password.',
    'auth/invalid-email': 'Enter a valid email address.',
    'auth/email-already-in-use': 'That email is registered. Sign in instead.',
    'auth/weak-password': 'Use a stronger password with at least six characters.',
    'auth/network-request-failed': 'Check your internet connection and try again.',
    'auth/too-many-requests': 'Too many attempts. Try again later.',
    'auth/operation-not-allowed': 'Email and password sign-in is disabled in Firebase.',
    'auth/invalid-api-key': 'Check the Firebase configuration.',
    'auth/user-disabled': 'This account has been disabled.',
  }
  return messages[error?.code] || 'We could not complete that request. Please try again.'
}
