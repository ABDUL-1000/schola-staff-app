import { useCallback, useEffect, useRef, useState } from 'react'
import { AppState } from 'react-native'
import AsyncStorage from '@react-native-async-storage/async-storage'
import { api } from '@/core/api'
import { changedStudents } from './api'
import type { Scores } from './api'

/**
 * Keeps a teacher's unsaved scores safe, like the web portal:
 *  1. every change is written to the phone straight away;
 *  2. a few seconds after typing stops it is backed up to the server, so it can
 *     be restored on another phone or the web;
 *  3. next time the sheet opens, the newest copy is offered: Restore or Discard.
 * Drafts never count as results until Save.
 */

interface DraftCopy {
  scores: Scores
  editedAt: number
}
export type DraftStatus = 'idle' | 'saving' | 'saved' | 'local'

const PUSH_DELAY_MS = 2500
const storageKey = (staffId: string, termId: string, classId: string, subjectId: string) => `schola:score-draft:v1:${staffId}:${termId}:${classId}:${subjectId}`

async function readLocal(key: string): Promise<DraftCopy | null> {
  try {
    const raw = await AsyncStorage.getItem(key)
    if (!raw) return null
    const p = JSON.parse(raw) as Partial<DraftCopy>
    return p.scores && typeof p.editedAt === 'number' ? (p as DraftCopy) : null
  } catch {
    return null
  }
}

export function useScoreDraft(opts: { staffId?: string; termId: string; classId: string; subjectId: string; saved: Scores | null; savedAt?: string | null }) {
  const { termId, classId, subjectId, saved } = opts
  const ready = !!(termId && classId && subjectId && saved)
  const key = ready ? storageKey(opts.staffId || 'me', termId, classId, subjectId) : ''
  const path = `/staff/grading/${termId}/class/${classId}/subject/${subjectId}/draft`

  const [status, setStatus] = useState<DraftStatus>('idle')
  const [lastSavedAt, setLastSavedAt] = useState<number | null>(null)
  const [offer, setOffer] = useState<(DraftCopy & { students: number; outOfDate: boolean }) | null>(null)
  const latest = useRef<DraftCopy | null>(null)
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null)
  const ctx = useRef({ key, path })
  useEffect(() => {
    ctx.current = { key, path }
  }, [key, path])

  const push = useCallback(async () => {
    if (timer.current) clearTimeout(timer.current)
    timer.current = null
    const copy = latest.current
    if (!copy) return
    setStatus('saving')
    try {
      await api.put(ctx.current.path, { scores: copy.scores, editedAt: copy.editedAt })
      if (latest.current === copy) latest.current = null
      setStatus('saved')
      setLastSavedAt(copy.editedAt)
    } catch {
      setStatus('local') // kept on the phone; sent again later
    }
  }, [])

  // When the sheet opens: offer the newest unsaved copy if it differs from what's saved.
  useEffect(() => {
    if (!ready) return
    let cancelled = false
    void (async () => {
      const local = await readLocal(key)
      const server = await api
        .get(path)
        .then((r) => r.data?.data as { scores: Scores; editedAt: string } | null)
        .catch(() => null)
      if (cancelled) return
      const serverCopy: DraftCopy | null = server ? { scores: server.scores, editedAt: new Date(server.editedAt).getTime() } : null
      const newest = [local, serverCopy].filter((x): x is DraftCopy => !!x).sort((a, b) => b.editedAt - a.editedAt)[0]
      if (!newest || !saved) return
      const savedAt = opts.savedAt ? new Date(opts.savedAt).getTime() : 0
      const students = changedStudents(newest.scores, saved).length
      if (students > 0) setOffer({ ...newest, students, outOfDate: savedAt > 0 && newest.editedAt < savedAt })
      else {
        void AsyncStorage.removeItem(key).catch(() => undefined)
        if (serverCopy) void api.delete(path).catch(() => undefined)
      }
    })()
    return () => {
      cancelled = true
      if (latest.current) void push()
    }
    // Once per sheet, after it loads.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, ready])

  // Back up when the app goes to the background.
  useEffect(() => {
    const sub = AppState.addEventListener('change', (s) => {
      if (s !== 'active' && latest.current) void push()
    })
    return () => {
      sub.remove()
      if (timer.current) clearTimeout(timer.current)
    }
  }, [push])

  /** Call after every change the teacher makes. */
  const recordEdit = useCallback(
    (scores: Scores) => {
      if (!ctx.current.key) return
      const copy: DraftCopy = { scores, editedAt: Date.now() }
      latest.current = copy
      void AsyncStorage.setItem(ctx.current.key, JSON.stringify(copy)).catch(() => undefined)
      setOffer(null)
      setStatus('local')
      if (timer.current) clearTimeout(timer.current)
      timer.current = setTimeout(() => void push(), PUSH_DELAY_MS)
    },
    [push],
  )

  /** Saved for real: drop every draft copy (the server drops its own). */
  const clearAfterSave = useCallback(() => {
    if (timer.current) clearTimeout(timer.current)
    latest.current = null
    if (ctx.current.key) void AsyncStorage.removeItem(ctx.current.key).catch(() => undefined)
    setOffer(null)
    setStatus('idle')
    setLastSavedAt(null)
  }, [])

  const discard = useCallback(() => {
    if (timer.current) clearTimeout(timer.current)
    latest.current = null
    if (ctx.current.key) void AsyncStorage.removeItem(ctx.current.key).catch(() => undefined)
    void api.delete(ctx.current.path).catch(() => undefined)
    setOffer(null)
    setStatus('idle')
  }, [])

  return { status, lastSavedAt, offer, recordEdit, clearAfterSave, discard, hasUnsaved: status !== 'idle' }
}
