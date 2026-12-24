import { useQuery } from '@tanstack/react-query'
import { getCached } from '@/core/offline-cache'

/**
 * The school's register settings and closed days (holidays, outside term) around today, kept on
 * the phone so weekends and holidays are blocked offline too. Same API as the staff website.
 */
export interface AttendanceCalendar {
  sessionsPerDay: number
  from: string
  to: string
  closed: { date: string; reason: string }[]
  holidays: { name: string; startDate: string; endDate: string; kind: string; estimated: boolean }[]
}

export const CALENDAR_PATH = '/staff/attendance/calendar'

export const useAttendanceCalendar = () =>
  useQuery({ queryKey: ['attendance', 'calendar'], queryFn: () => getCached<AttendanceCalendar>(CALENDAR_PATH), staleTime: 10 * 60_000 })

/** Why school is closed on a day ("Saturday", a holiday, "Outside term"), or null when it's open. */
export function closedReason(cal: AttendanceCalendar | undefined, day: string): string | null {
  const wd = new Date(`${day}T00:00:00Z`).getUTCDay()
  if (wd === 6) return 'Saturday'
  if (wd === 0) return 'Sunday'
  return cal?.closed.find((x) => x.date === day)?.reason ?? null
}

// ── Analysis (form master) ───────────────────────────────────

export type Group = 'week' | 'month' | 'term'
export interface Tally {
  present: number
  absent: number
  marks: number
  percent: number | null
}
export interface Bucket {
  key: string
  label: string
  from: string
  to: string
  daysOpen: number
  timesOpened: number
  registersTaken: number
  registersMissing: number
  boys: Tally
  girls: Tally
  all: Tally
  averageAttendance: number | null
}
export interface ClassAnalysis {
  class: { id: string; name: string; formMaster: string | null }
  term: { id: string; name: string; session: string | null; endDate?: string } | null
  /** The current term is over and the next one isn't set up yet. */
  termEnded?: boolean
  from: string
  to: string
  group: Group
  sessionsPerDay: number
  alertBelowPercent: number | null
  roll: { boys: number; girls: number; other: number; total: number }
  total: Bucket | null
  buckets: Bucket[]
  students: {
    id: string
    fullname: string
    regNumber: string | null
    gender: 'boys' | 'girls' | 'other'
    present: number
    late: number
    absent: number
    excused: number
    marks: number
    percent: number | null
    absentStreak: number
  }[]
  closed: { date: string; reason: string }[]
}

/** Weekly / monthly / term analysis of a class; the last one opened is kept for offline. */
export const useClassAnalysis = (classId: string, group: Group) =>
  useQuery({ queryKey: ['attendance', 'analysis', classId, group], queryFn: () => getCached<ClassAnalysis>(`/staff/attendance/class/${classId}/analysis?group=${group}`), enabled: !!classId })
