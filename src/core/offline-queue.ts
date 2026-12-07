import { useEffect, useSyncExternalStore } from 'react'
import AsyncStorage from '@react-native-async-storage/async-storage'
import NetInfo from '@react-native-community/netinfo'
import { APIError, api } from './api'

/**
 * Saves made without a connection (e.g. attendance in a classroom with no
 * signal) wait here and are sent when the phone is back online.
 *  - Network failures: kept and retried.
 *  - The server refusing it (e.g. the 48-hour attendance lock): moved to
 *    "failed" with the server's reason, so it never blocks the queue.
 * A newer save for the same thing (same key) replaces the older one.
 */

export interface QueuedRequest {
  id: string
  /** Same key = same thing (e.g. one class's register for one day). */
  key: string
  label: string
  method: 'post' | 'put' | 'patch'
  url: string
  body: unknown
  createdAt: number
  error?: string
}

interface State {
  pending: QueuedRequest[]
  failed: QueuedRequest[]
  syncing: boolean
}

const STORE = 'schola.offlineQueue'
let state: State = { pending: [], failed: [], syncing: false }
const listeners = new Set<() => void>()
const emit = () => listeners.forEach((l) => l())
const persist = () => AsyncStorage.setItem(STORE, JSON.stringify({ pending: state.pending, failed: state.failed })).catch(() => undefined)

let loaded = false
async function load() {
  if (loaded) return
  loaded = true
  try {
    const raw = await AsyncStorage.getItem(STORE)
    if (raw) {
      const s = JSON.parse(raw) as Pick<State, 'pending' | 'failed'>
      state = { ...state, pending: s.pending ?? [], failed: s.failed ?? [] }
      emit()
    }
  } catch {
    /* start empty */
  }
}

export async function enqueue(req: Omit<QueuedRequest, 'id' | 'createdAt'>) {
  await load()
  state = {
    ...state,
    pending: [...state.pending.filter((p) => p.key !== req.key), { ...req, id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`, createdAt: Date.now() }],
    failed: state.failed.filter((f) => f.key !== req.key),
  }
  emit()
  await persist()
  void flush()
}

/** Send everything waiting (one at a time, oldest first). */
export async function flush() {
  await load()
  if (state.syncing || !state.pending.length) return
  const net = await NetInfo.fetch()
  if (!net.isConnected) return
  state = { ...state, syncing: true }
  emit()
  try {
    for (const req of [...state.pending]) {
      try {
        await api.request({ method: req.method, url: req.url, data: req.body })
        state = { ...state, pending: state.pending.filter((p) => p.id !== req.id) }
      } catch (e) {
        const err = e as APIError
        if (err.statusCode === 0) break // still offline: try again later
        state = { ...state, pending: state.pending.filter((p) => p.id !== req.id), failed: [...state.failed, { ...req, error: err.message }] }
      }
      emit()
      await persist()
    }
  } finally {
    state = { ...state, syncing: false }
    emit()
  }
}

export async function dismissFailed(id: string) {
  state = { ...state, failed: state.failed.filter((f) => f.id !== id) }
  emit()
  await persist()
}

const subscribe = (l: () => void) => {
  listeners.add(l)
  return () => {
    listeners.delete(l)
  }
}

/** The queue, kept in sync; also sends it when the connection comes back. */
export function useOfflineQueue() {
  const snap = useSyncExternalStore(subscribe, () => state)
  useEffect(() => {
    void load().then(flush)
    return NetInfo.addEventListener((s) => {
      if (s.isConnected) void flush()
    })
  }, [])
  return snap
}
