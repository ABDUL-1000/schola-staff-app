import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react'
import { AppState } from 'react-native'
import * as LocalAuthentication from 'expo-local-authentication'
import * as SecureStore from 'expo-secure-store'
import { api, ensureSession } from './api'
import { loadSession, onSessionChange, saveSession } from './session'
import type { Session } from './session'
import { registerForPush, unregisterPush } from './push'
import { portal } from '@/portal'
import { clearOfflineCache } from './offline-cache'

/**
 * Who is signed in, and the biometric lock.
 *  - signedOut: show sign-in.
 *  - locked: signed in, but Face ID / fingerprint is on and the app was opened
 *    (or came back after 5 minutes in the background).
 *  - signedIn: use the app.
 */

type Status = 'loading' | 'signedOut' | 'locked' | 'signedIn'

interface AuthValue {
  status: Status
  session: Session | null
  biometricAvailable: boolean
  biometricEnabled: boolean
  signIn: (email: string, password: string) => Promise<void>
  signOut: () => Promise<void>
  unlock: () => Promise<boolean>
  setBiometric: (on: boolean) => Promise<boolean>
}

const AuthContext = createContext<AuthValue | null>(null)
const BIO_KEY = 'schola.biometric'
const LOCK_AFTER_MS = 5 * 60 * 1000

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [status, setStatus] = useState<Status>('loading')
  const [session, setSession] = useState<Session | null>(null)
  const [biometricAvailable, setBioAvailable] = useState(false)
  const [biometricEnabled, setBioEnabled] = useState(false)
  const backgroundAt = useRef<number | null>(null)

  // Start up: read the saved session and lock if biometrics are on.
  useEffect(() => {
    void (async () => {
      const [s, bio, hasHw, enrolled] = await Promise.all([
        loadSession(),
        SecureStore.getItemAsync(BIO_KEY),
        LocalAuthentication.hasHardwareAsync(),
        LocalAuthentication.isEnrolledAsync(),
      ])
      const available = hasHw && enrolled
      setBioAvailable(available)
      setBioEnabled(bio === '1' && available)
      setSession(s)
      setStatus(!s ? 'signedOut' : bio === '1' && available ? 'locked' : 'signedIn')
      if (s) void ensureSession()
    })()
    // The API client clears the session when it can't be refreshed: go to sign-in.
    return onSessionChange((s) => {
      setSession(s)
      if (!s) setStatus('signedOut')
    })
  }, [])

  // Lock again after time in the background; re-check the session on return.
  useEffect(() => {
    const sub = AppState.addEventListener('change', (state) => {
      if (state === 'background') backgroundAt.current = Date.now()
      if (state === 'active') {
        const away = backgroundAt.current ? Date.now() - backgroundAt.current : 0
        backgroundAt.current = null
        setStatus((st) => (st === 'signedIn' && biometricEnabled && away > LOCK_AFTER_MS ? 'locked' : st))
        void ensureSession()
      }
    })
    return () => sub.remove()
  }, [biometricEnabled])

  // Register for push once signed in.
  useEffect(() => {
    if (status === 'signedIn') void registerForPush()
  }, [status])

  const signIn = useCallback(async (email: string, password: string) => {
    const res = await api.post(portal.loginPath, { email: email.trim().toLowerCase(), password })
    const s = portal.readLogin(res.data.data)
    await saveSession(s)
    setStatus('signedIn')
  }, [])

  const signOut = useCallback(async () => {
    await unregisterPush()
    if (portal.logoutPath) await api.post(portal.logoutPath).catch(() => undefined)
    await saveSession(null)
    // Saved copies for offline use belong to this person.
    await clearOfflineCache()
    setStatus('signedOut')
  }, [])

  const unlock = useCallback(async () => {
    const r = await LocalAuthentication.authenticateAsync({ promptMessage: 'Unlock Schola', cancelLabel: 'Cancel' })
    if (r.success) setStatus('signedIn')
    return r.success
  }, [])

  const setBiometric = useCallback(async (on: boolean) => {
    if (on) {
      const r = await LocalAuthentication.authenticateAsync({ promptMessage: 'Turn on biometric unlock' })
      if (!r.success) return false
    }
    await SecureStore.setItemAsync(BIO_KEY, on ? '1' : '0')
    setBioEnabled(on)
    return true
  }, [])

  const value = useMemo(
    () => ({ status, session, biometricAvailable, biometricEnabled, signIn, signOut, unlock, setBiometric }),
    [status, session, biometricAvailable, biometricEnabled, signIn, signOut, unlock, setBiometric],
  )
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

export function useAuth() {
  const v = useContext(AuthContext)
  if (!v) throw new Error('useAuth must be used inside AuthProvider')
  return v
}
