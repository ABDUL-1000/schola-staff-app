import { useEffect, useSyncExternalStore } from 'react'
import { AppState } from 'react-native'
import AsyncStorage from '@react-native-async-storage/async-storage'
import NetInfo from '@react-native-community/netinfo'
import { getCached } from '@/core/offline-cache'
import { sheetPath } from '@/features/grading/api'
import { dayKey, loadRegister } from '@/features/register'
import { CALENDAR_PATH } from '@/features/attendance-calendar'

/**
 * Saves what a teacher needs without internet as soon as they're online, so they don't
 * have to open every screen first: the timetable (the whole week, so each day still shows
 * offline), their form classes' registers, and the current term's score sheets.
 * It fills the same copies the screens fall back to (getCached / loadRegister), so the
 * screens themselves don't change. Runs after sign-in, when the app opens, and when the
 * internet comes back, if the last download is older than FRESH_FOR.
 */

export const OFFLINE_READY = 'schola.offlineReady'
const FRESH_FOR = 6 * 60 * 60_000
const AT_ONCE = 3

export interface OfflineReady {
  /** When the last download finished (ms). */
  at: number
  classes: number
  sheets: number
  /** Things that couldn't be saved this time (tried again next time). */
  failed: number
}
interface State {
  ready: OfflineReady | null
  running: boolean
}

let state: State = { ready: null, running: false }
const listeners = new Set<() => void>()
const set = (next: Partial<State>) => {
  state = { ...state, ...next }
  listeners.forEach((l) => l())
}
const subscribe = (l: () => void) => {
  listeners.add(l)
  return () => {
    listeners.delete(l)
  }
}

let loaded: Promise<void> | null = null
const load = () =>
  (loaded ??= AsyncStorage.getItem(OFFLINE_READY)
    .then((raw) => set({ ready: raw ? (JSON.parse(raw) as OfflineReady) : null }))
    .catch(() => undefined))

/** Forget the status (sign-out); the saved copies are cleared by clearOfflineCache. */
export function resetOfflineReady() {
  loaded = null
  set({ ready: null })
}

interface Session {
  terms?: { id: string; isCurrent?: boolean }[]
  isCurrent?: boolean
}
interface StaffClasses {
  subjectAssignments?: { classId?: string; subjectId?: string; class?: { id: string }; subject?: { id: string } }[]
}
interface FormClass {
  id: string
  isMine?: boolean
}

/** Run jobs a few at a time; count the ones that failed instead of stopping. */
async function runAll(jobs: (() => Promise<unknown>)[]) {
  let failed = 0
  let next = 0
  const worker = async () => {
    while (next < jobs.length) {
      const job = jobs[next++]
      try {
        await job()
      } catch {
        failed++
      }
    }
  }
  await Promise.all(Array.from({ length: Math.min(AT_ONCE, jobs.length) }, worker))
  return failed
}

/** Download everything for offline now (skipped without internet or if already running). */
export async function downloadForOffline() {
  await load()
  if (state.running) return
  if ((await NetInfo.fetch()).isConnected === false) return
  set({ running: true })
  try {
    let failed = 0
    const safe = async <T>(p: Promise<T>): Promise<T | null> => {
      try {
        return await p
      } catch {
        failed++
        return null
      }
    }
    // The lists everything else hangs off.
    const [sessions, staffClasses, formClasses] = await Promise.all([
      safe(getCached<Session[]>('/staff/academic-sessions')),
      safe(getCached<StaffClasses>('/staff/classes')),
      safe(getCached<FormClass[]>('/staff/form-class')),
      safe(getCached('/staff/timetable')),
      // Register settings and holidays, so the register blocks closed days offline.
      safe(getCached(CALENDAR_PATH)),
    ])

    // Registers: only the teacher's own form classes (admins get every class in the list).
    const today = dayKey(new Date())
    const mine = (formClasses ?? []).filter((cl) => cl.isMine !== false)
    const registerJobs = mine.map((cl) => () => loadRegister(cl.id, today))

    // Score sheets: every class + subject the teacher scores, for the current term.
    const terms = (sessions ?? []).flatMap((s) => s.terms ?? [])
    const term = terms.find((t) => t.isCurrent) ?? terms[0]
    const pairs = new Set<string>()
    for (const sa of staffClasses?.subjectAssignments ?? []) {
      const classId = sa.classId ?? sa.class?.id
      const subjectId = sa.subjectId ?? sa.subject?.id
      if (classId && subjectId) pairs.add(`${classId}:${subjectId}`)
    }
    const sheetJobs = term
      ? [...pairs].map((p) => {
          const [classId, subjectId] = p.split(':')
          return () => getCached(sheetPath(term.id, classId, subjectId))
        })
      : []

    failed += await runAll([...registerJobs, ...sheetJobs])
    const ready: OfflineReady = { at: Date.now(), classes: mine.length, sheets: sheetJobs.length, failed }
    await AsyncStorage.setItem(OFFLINE_READY, JSON.stringify(ready)).catch(() => undefined)
    set({ ready })
  } finally {
    set({ running: false })
  }
}

/** Download if there's nothing saved yet, the last try missed something, or it's old. */
async function downloadIfStale() {
  await load()
  const r = state.ready
  if (!r || r.failed > 0 || Date.now() - r.at > FRESH_FOR) await downloadForOffline()
}

/** Keep the offline copies fresh while signed in (mount once, in the signed-in app). */
export function useOfflineDownload(signedIn: boolean) {
  useEffect(() => {
    if (!signedIn) {
      // Signed out: the next person starts with nothing saved.
      resetOfflineReady()
      return
    }
    void downloadIfStale()
    const app = AppState.addEventListener('change', (s) => {
      if (s === 'active') void downloadIfStale()
    })
    const net = NetInfo.addEventListener((s) => {
      if (s.isConnected) void downloadIfStale()
    })
    return () => {
      app.remove()
      net()
    }
  }, [signedIn])
}

/** What's saved for offline, and whether a download is running. */
export function useOfflineReady() {
  useEffect(() => {
    void load()
  }, [])
  return useSyncExternalStore(subscribe, () => state)
}
