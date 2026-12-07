import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { api, get } from '@/core/api'
import type { Option } from '@/core/picker'

/**
 * Staff of a tertiary institution (university, polytechnic, college of
 * education): /staff/tertiary, the same API and rules as the web portal.
 *  - Lecturers enter CA + exam scores for their courses; the coordinator submits.
 *  - Level advisers (and the exam officer) approve students' course registrations.
 *  - The exam officer approves or returns score sheets and releases results.
 */

const B = '/staff/tertiary'

export interface TertiaryStatus {
  tertiary: boolean
  adviser: boolean
  lecturer: boolean
  examOfficer: boolean
}

export type SheetStatus = 'DRAFT' | 'SUBMITTED' | 'APPROVED'
export type RegStatus = 'DRAFT' | 'SUBMITTED' | 'APPROVED' | 'REJECTED'

export interface MyCourses {
  semester: { id: string; name: string } | null
  courses: { courseId: string; code: string; title: string; creditUnits: number; department: string; isCoordinator: boolean; students: number; status: SheetStatus; returnNote: string | null }[]
}
export interface SheetRow {
  studentId: string
  name: string
  matricNumber: string
  programme: string
  level: number
  isCarryover: boolean
  ca: number | null
  exam: number | null
  absent: boolean
  total: number | null
  grade: string | null
  point: number | null
}
export interface Sheet {
  sheet: { id: string; status: SheetStatus; caMax: number; examMax: number; submittedAt: string | null; submittedBy: string | null; approvedAt: string | null; approvedBy: string | null; returnNote: string | null }
  course: { id: string; code: string; title: string; creditUnits: number }
  semester: { id: string; name: string; resultsReleased: boolean }
  lecturers: { name: string; isCoordinator: boolean }[]
  bands: { grade: string; min: number; max: number; point: number }[]
  canEdit: boolean
  canSubmit: boolean
  canApprove: boolean
  canReopen: boolean
  rows: SheetRow[]
  summary: { students: number; entered: number; passed: number; distribution: Record<string, number> }
}
export interface SheetsBoard {
  semester: { id: string; name: string; resultsReleased: boolean } | null
  counts: Partial<Record<SheetStatus, number>>
  sheets: { courseId: string; code: string; title: string; department: string; students: number; lecturers: string[]; status: SheetStatus; submittedAt: string | null; submittedBy: string | null; approvedBy: string | null }[]
}
export interface RegistrationList {
  semester: { id: string; name: string; registrationOpen: boolean } | null
  counts: Partial<Record<RegStatus, number>>
  advises: string[]
  registrations: { id: string; name: string; matricNumber: string; programme: string; level: number; status: RegStatus; totalUnits: number; courses: number; carryovers: number; submittedAt: string | null }[]
}
export interface RegistrationDetail {
  student: { name: string; email: string | null; photo: string | null; matricNumber: string; programme: string; level: number }
  semester: string
  limits: { minPerSemester: number; maxPerSemester: number }
  registration: {
    id: string
    status: RegStatus
    level: number
    totalUnits: number
    submittedAt: string | null
    reviewedAt: string | null
    reviewedBy: string | null
    reviewNote: string | null
    courses: { courseId: string; code: string; title: string; creditUnits: number; isCarryover: boolean }[]
  }
  carryoversDue: string[]
  problems: string[]
}
export interface SemesterList {
  sessions: { id: string; name: string; isCurrent: boolean; semesters: { id: string; name: string; order: number; isCurrent: boolean; registrationOpen: boolean; resultsReleased: boolean }[] }[]
}

export const SHEET_STATUS: Record<SheetStatus, { label: string; tone: 'muted' | 'warning' | 'success' }> = {
  DRAFT: { label: 'Being entered', tone: 'muted' },
  SUBMITTED: { label: 'Awaiting approval', tone: 'warning' },
  APPROVED: { label: 'Approved', tone: 'success' },
}
export const REG_STATUS: Record<RegStatus, { label: string; tone: 'muted' | 'warning' | 'success' | 'danger' }> = {
  DRAFT: { label: 'Not submitted', tone: 'muted' },
  SUBMITTED: { label: 'Awaiting approval', tone: 'warning' },
  APPROVED: { label: 'Approved', tone: 'success' },
  REJECTED: { label: 'Sent back', tone: 'danger' },
}
export const levelLabel = (level: number) => `${level} Level`

const clean = (p?: Record<string, string | undefined>) => (p ? Object.fromEntries(Object.entries(p).filter(([, v]) => v)) : undefined)
const key = (path: string, p?: Record<string, string | undefined>) => ['tertiary', path, clean(p) ?? {}]

/** Whether the school is a tertiary institution, and what this staff member does there. */
export const useTertiaryStatus = () =>
  useQuery({ queryKey: ['tertiary', 'status'], queryFn: () => get<TertiaryStatus>(`${B}/status`), staleTime: 5 * 60_000 })

/** True only once we know the school is tertiary (so basic-school screens show while loading). */
export const useIsTertiary = () => useTertiaryStatus().data?.tertiary === true

export function useSemesters(enabled = true) {
  const q = useQuery({ queryKey: key('/semesters'), queryFn: () => get<SemesterList>(`${B}/semesters`), staleTime: 5 * 60_000, enabled })
  const options: Option[] = [
    { label: 'Current semester', value: '' },
    ...(q.data?.sessions ?? []).flatMap((s) => s.semesters.map((m) => ({ label: `${s.name} ${m.name}`, value: m.id, hint: m.isCurrent ? 'Current' : undefined }))),
  ]
  return { ...q, options }
}

export const useMyCourses = (semesterId: string, enabled = true) =>
  useQuery({ queryKey: key('/courses', { semesterId }), queryFn: () => get<MyCourses>(`${B}/courses`, clean({ semesterId })), enabled })

export const useSheet = (courseId: string, semesterId: string) =>
  useQuery({
    queryKey: key(`/sheets/${courseId}/${semesterId}`),
    queryFn: () => get<Sheet>(`${B}/sheets/${courseId}/${semesterId}`),
    enabled: !!courseId && !!semesterId,
    // Never reload under the lecturer's typing.
    refetchOnWindowFocus: false,
    refetchOnReconnect: false,
  })

export const useSheetsBoard = (semesterId: string, enabled = true) =>
  useQuery({ queryKey: key('/sheets', { semesterId }), queryFn: () => get<SheetsBoard>(`${B}/sheets`, clean({ semesterId })), enabled })

export const useRegistrations = (p: { semesterId: string; status: string; search: string }, enabled = true) =>
  useQuery({
    queryKey: key('/registrations', p),
    queryFn: () => get<RegistrationList>(`${B}/registrations`, clean({ semesterId: p.semesterId, status: p.status, search: p.search.trim() })),
    enabled,
  })

export const useRegistration = (id: string) => useQuery({ queryKey: key(`/registrations/${id}`), queryFn: () => get<RegistrationDetail>(`${B}/registrations/${id}`), enabled: !!id })

/** POST/PUT under /staff/tertiary, then refresh every tertiary screen. */
export function useTertiaryAction<TBody = object, TResult = unknown>(method: 'post' | 'put', path: (b: TBody) => string) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (body: TBody) => (await api[method](`${B}${path(body)}`, body)).data.data as TResult,
    onSuccess: () => void qc.invalidateQueries({ queryKey: ['tertiary'] }),
  })
}

/** Grade for a total, from the school's bands. */
export function gradeFor(bands: Sheet['bands'], total: number) {
  const b = bands.find((x) => total >= x.min && total <= x.max) ?? bands[bands.length - 1]
  return b ? { grade: b.grade, fail: b.point === 0 } : { grade: '—', fail: false }
}
