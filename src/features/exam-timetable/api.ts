/** School admins: exam timetables built from approved exam/test papers and CBTs. */

export type Kind = 'EXAM' | 'TEST'
export type Scope = 'SCHOOL' | 'LEVEL' | 'NONE'
export interface Session {
  start: string
  end: string
}
export interface Paper {
  id?: string
  classId: string
  subjectId: string
  className: string
  subject: string
  source: string
  title: string
  date: string
  startTime: string
  endTime: string
  durationMinutes: number
  room: string | null
  invigilatorIds: string[]
  invigilators: { id: string; fullname: string }[]
}
export interface Preview {
  seed: number
  days: string[]
  papers: Paper[]
  unplaced: { subject: string; classes: string[]; reason: string }[]
  warnings: string[]
}
export interface Sources {
  term: { id: string; name: string } | null
  ready: { classId: string; className: string; subject: string }[]
  missing: { classId: string; className: string; subject: string; teacher: string | null; state: string }[]
}
export interface SavedRow {
  id: string
  title: string
  kind: Kind
  branchId: string | null
  startDate: string
  endDate: string
  status: 'DRAFT' | 'PUBLISHED'
  _count: { papers: number }
}
export interface Detail {
  timetable: SavedRow
  papers: (Paper & { id: string })[]
  staff: { id: string; fullname: string }[]
}

export const BASE = '/staff/admin/exam-timetable'

export const localKey = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
export const dayLabel = (d: string) => new Date(`${d}T12:00:00`).toLocaleDateString(undefined, { weekday: 'long', day: 'numeric', month: 'short' })
export const shortDay = (d: string) => new Date(`${d.slice(0, 10)}T12:00:00`).toLocaleDateString(undefined, { day: 'numeric', month: 'short' })
export const addDays = (d: string, n: number) => {
  const x = new Date(`${d}T12:00:00`)
  x.setDate(x.getDate() + n)
  return localKey(x)
}

/** Papers grouped by day, in time order. */
export function byDay<T extends Paper>(papers: T[]) {
  const m = new Map<string, T[]>()
  for (const p of [...papers].sort((a, b) => a.date.localeCompare(b.date) || a.startTime.localeCompare(b.startTime) || a.subject.localeCompare(b.subject) || a.className.localeCompare(b.className, undefined, { numeric: true }))) {
    m.set(p.date, [...(m.get(p.date) ?? []), p])
  }
  return [...m.entries()]
}
