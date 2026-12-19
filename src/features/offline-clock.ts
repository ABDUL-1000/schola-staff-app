import { useEffect, useState, useSyncExternalStore } from 'react'
import AsyncStorage from '@react-native-async-storage/async-storage'
import NetInfo from '@react-native-community/netinfo'
import { TrustedClock } from '../../modules/trusted-clock'
import { api } from '@/core/api'
import { getSession } from '@/core/session'
import type { APIError } from '@/core/api'
import type { ClockInPosition } from './clock-in'

/**
 * Clocking in and out without internet, at the real time.
 *
 * The phone's clock can be changed, so it isn't used. Whenever the app is online the server
 * gives it a signed time (the "anchor"); the app notes the phone's uptime counter then.
 * Offline, clocking in notes the uptime again. When it's sent, the server works out the real
 * time: anchor + (uptime then − uptime at anchor). See the backend's utils/trusted-clock.ts.
 */

interface Anchor {
  staffId: string
  t: string
  sig: string
  elapsed: number
  bootId: string
}
export type ClockKind = 'check-in' | 'check-out'
export interface OfflineClock {
  id: string
  staffId: string
  kind: ClockKind
  anchorT: string
  anchorSig: string
  anchorElapsed: number
  eventElapsed: number
  /** The real time as the app works it out (what the server will record). */
  at: number
  deviceTime: number
  position?: ClockInPosition
  selfie?: { uri: string; type: string; name: string }
  error?: string
}

const ANCHOR_KEY = 'schola.clockAnchor'
const QUEUE_KEY = 'schola.offlineClocks'
/** Same limit as the server. */
const ANCHOR_MAX_AGE_MS = 3 * 24 * 60 * 60 * 1000

/** This build can clock in offline (not in Expo Go or older builds). */
export const offlineClockSupported = !!TrustedClock

/** Keep the newest anchor the server sent (with "today"). */
export async function saveAnchor(staffId: string, anchor: { t: string; sig: string } | undefined) {
  if (!TrustedClock || !anchor?.t || !anchor.sig) return
  const a: Anchor = { staffId, t: anchor.t, sig: anchor.sig, elapsed: TrustedClock.elapsedMs(), bootId: TrustedClock.bootId() }
  await AsyncStorage.setItem(ANCHOR_KEY, JSON.stringify(a)).catch(() => undefined)
}

async function readAnchor(staffId: string): Promise<Anchor | null> {
  try {
    const raw = await AsyncStorage.getItem(ANCHOR_KEY)
    const a = raw ? (JSON.parse(raw) as Anchor) : null
    return a && a.staffId === staffId ? a : null
  } catch {
    return null
  }
}

/** Why this phone can't clock in offline right now (null: it can). */
export async function offlineClockProblem(staffId: string): Promise<string | null> {
  if (!TrustedClock) return 'You need internet to clock in on this version of the app. Update Schola Staff to clock in offline.'
  const a = await readAnchor(staffId)
  if (!a) return 'Open the app once with internet, then you can clock in offline.'
  if (a.bootId !== TrustedClock.bootId() || TrustedClock.elapsedMs() < a.elapsed) return 'Your phone restarted since it was last online. Connect to the internet once to clock in.'
  if (TrustedClock.elapsedMs() - a.elapsed > ANCHOR_MAX_AGE_MS) return "Your phone hasn't been online for 3 days. Connect to the internet once to clock in."
  return null
}

/**
 * Signed proof of "now" for something saved offline (a register), so the server knows when it
 * was really taken even if it's sent days later. Null when the phone can't give one (no anchor,
 * restarted, or offline too long): then the server counts from when it arrives.
 */
export async function timeProof(staffId: string) {
  if (!staffId || (await offlineClockProblem(staffId))) return null
  const a = await readAnchor(staffId)
  if (!a || !TrustedClock) return null
  return { anchorT: a.t, anchorSig: a.sig, anchorElapsed: a.elapsed, eventElapsed: TrustedClock.elapsedMs(), deviceTime: Date.now() }
}

/** When a proof says it was taken (the same sum the server does). */
export const provenAt = (p: { anchorT?: unknown; anchorElapsed?: unknown; eventElapsed?: unknown }) =>
  typeof p.anchorT === 'string' && typeof p.anchorElapsed === 'number' && typeof p.eventElapsed === 'number' ? Date.parse(p.anchorT) + (p.eventElapsed - p.anchorElapsed) : null

/** Things saved offline must reach the server within this long (same as the server). */
export const SYNC_WITHIN_MS = 7 * 24 * 60 * 60 * 1000

/** Clocking offline: why it can't now, or until when it can (for the warning on Home). */
export function useOfflineClockStatus(staffId: string, active: boolean) {
  const [status, setStatus] = useState<{ problem: string | null; until: number | null } | null>(null)
  useEffect(() => {
    if (!active || !staffId) return
    let live = true
    void (async () => {
      const problem = await offlineClockProblem(staffId)
      const a = await readAnchor(staffId)
      if (live) setStatus({ problem, until: !problem && a ? Date.parse(a.t) + ANCHOR_MAX_AGE_MS : null })
    })()
    return () => {
      live = false
    }
  }, [staffId, active])
  return active ? status : null
}

// ── Waiting clock-ins ──────────────────────────────────────

interface State {
  items: OfflineClock[]
  syncing: boolean
}
let state: State = { items: [], syncing: false }
let loaded = false
const listeners = new Set<() => void>()
const emit = () => listeners.forEach((l) => l())
const persist = () => AsyncStorage.setItem(QUEUE_KEY, JSON.stringify(state.items)).catch(() => undefined)

async function load() {
  if (loaded) return
  loaded = true
  try {
    const raw = await AsyncStorage.getItem(QUEUE_KEY)
    if (raw) {
      state = { ...state, items: JSON.parse(raw) as OfflineClock[] }
      emit()
    }
  } catch {
    /* start empty */
  }
}

/** Record a clock-in or out now, to send later. */
export async function recordOfflineClock(staffId: string, kind: ClockKind, position?: ClockInPosition, selfie?: OfflineClock['selfie']) {
  await load()
  const problem = await offlineClockProblem(staffId)
  const a = await readAnchor(staffId)
  if (problem || !a || !TrustedClock) throw new Error(problem ?? "Can't clock in offline.")
  const eventElapsed = TrustedClock.elapsedMs()
  const item: OfflineClock = {
    id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
    staffId,
    kind,
    anchorT: a.t,
    anchorSig: a.sig,
    anchorElapsed: a.elapsed,
    eventElapsed,
    at: Date.parse(a.t) + (eventElapsed - a.elapsed),
    deviceTime: Date.now(),
    position,
    selfie,
  }
  state = { ...state, items: [...state.items, item] }
  emit()
  await persist()
  void flushOfflineClocks()
  return item
}

/** Send waiting clock-ins, oldest first (clock-in before clock-out). */
export async function flushOfflineClocks() {
  await load()
  // Only the signed-in person's (another person may use this phone later).
  const me = getSession()?.user.id
  const waiting = state.items.filter((i) => !i.error && i.staffId === me)
  if (state.syncing || !waiting.length) return
  const net = await NetInfo.fetch()
  if (net.isConnected === false) return
  state = { ...state, syncing: true }
  emit()
  try {
    for (const item of waiting) {
      const fields: Record<string, string | number> = {
        kind: item.kind,
        anchorT: item.anchorT,
        anchorSig: item.anchorSig,
        anchorElapsed: item.anchorElapsed,
        eventElapsed: item.eventElapsed,
        deviceTime: item.deviceTime,
      }
      for (const [k, v] of Object.entries(item.position ?? {})) if (v !== null && v !== undefined) fields[k] = typeof v === 'boolean' ? String(v) : v
      try {
        if (item.selfie) {
          const form = new FormData()
          for (const [k, v] of Object.entries(fields)) form.append(k, String(v))
          form.append('selfie', item.selfie as unknown as Blob)
          await api.post('/staff/attendance/offline-clock', form, { headers: { 'Content-Type': 'multipart/form-data' }, timeout: 60_000 })
        } else {
          await api.post('/staff/attendance/offline-clock', fields)
        }
        state = { ...state, items: state.items.filter((i) => i.id !== item.id) }
      } catch (e) {
        const err = e as APIError
        if (err.statusCode === 0) break // still offline
        state = { ...state, items: state.items.map((i) => (i.id === item.id ? { ...i, error: err.message || 'Not accepted' } : i)) }
      }
      emit()
      await persist()
    }
  } finally {
    state = { ...state, syncing: false }
    emit()
  }
}

export async function dismissOfflineClock(id: string) {
  await load()
  state = { ...state, items: state.items.filter((i) => i.id !== id) }
  emit()
  await persist()
}

const subscribe = (l: () => void) => {
  listeners.add(l)
  return () => {
    listeners.delete(l)
  }
}

/** Waiting offline clock-ins; sends them when the connection comes back. */
export function useOfflineClocks(onSent?: () => void) {
  const snap = useSyncExternalStore(subscribe, () => state)
  useEffect(() => {
    void load().then(flushOfflineClocks)
    return NetInfo.addEventListener((s) => {
      if (s.isConnected) void flushOfflineClocks().then(() => onSent?.())
    })
  }, [onSent])
  return snap
}

/** Is it a network failure (so clocking in offline makes sense)? */
export const isOffline = (e: unknown) => (e as APIError | null)?.statusCode === 0
