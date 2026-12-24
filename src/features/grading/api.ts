import { useMemo } from 'react'
import { useQuery } from '@tanstack/react-query'
import { getCached } from '@/core/offline-cache'
import type { Option } from '@/core/picker'

/** Terms, the teacher's classes and subjects, and the school's grading rules (same API and rules as the web portal). */

interface Term {
  id: string
  name: string
  isCurrent?: boolean
}
interface Session {
  id: string
  name: string
  isCurrent?: boolean
  terms?: Term[]
}
interface ClassRef {
  id: string
  name: string
  level?: string | null
}
interface StaffClasses {
  subjectAssignments?: { classId?: string; subjectId?: string; class?: ClassRef; subject?: { id: string; name: string; code?: string | null } }[]
  managedClasses?: { classId?: string; class?: ClassRef }[]
}

export const useSessions = () => useQuery({ queryKey: ['academic-sessions'], queryFn: () => getCached<Session[]>('/staff/academic-sessions'), staleTime: 5 * 60_000 })
export const useStaffClasses = () => useQuery({ queryKey: ['staff-classes'], queryFn: () => getCached<StaffClasses>('/staff/classes'), staleTime: 60_000 })

/** Every term, newest session first, and the current one. */
export function useTerms() {
  const q = useSessions()
  return useMemo(() => {
    const terms = (q.data ?? []).flatMap((s) => (s.terms ?? []).map((t) => ({ ...t, sessionName: s.name, current: !!t.isCurrent })))
    const current = terms.find((t) => t.current) ?? terms[0] ?? null
    const options: Option[] = terms.map((t) => ({ value: t.id, label: `${t.name} · ${t.sessionName}`, hint: t.current ? 'Current term' : undefined }))
    return { ...q, terms, current, options }
  }, [q])
}

/** Class + subject pairs the teacher scores, and the classes they lead (form teacher). */
export function useTeaching() {
  const q = useStaffClasses()
  return useMemo(() => {
    const pairs = new Map<string, { classId: string; className: string; subjectId: string; subjectName: string }>()
    for (const sa of q.data?.subjectAssignments ?? []) {
      const classId = sa.classId ?? sa.class?.id
      const subjectId = sa.subjectId ?? sa.subject?.id
      if (!classId || !subjectId) continue
      pairs.set(`${classId}:${subjectId}`, { classId, className: sa.class?.name ?? 'Class', subjectId, subjectName: sa.subject?.name ?? 'Subject' })
    }
    const led = new Map<string, { classId: string; className: string }>()
    for (const mc of q.data?.managedClasses ?? []) {
      const classId = mc.classId ?? mc.class?.id
      if (classId) led.set(classId, { classId, className: mc.class?.name ?? 'Class' })
    }
    const byName = <T extends { className: string }>(a: T, b: T) => a.className.localeCompare(b.className)
    return {
      ...q,
      subjects: [...pairs.values()].sort((a, b) => byName(a, b) || a.subjectName.localeCompare(b.subjectName)),
      formClasses: [...led.values()].sort(byName),
    }
  }, [q])
}

// ----- score sheet -----

export type CaSlot = 'ca1' | 'ca2' | 'ca3' | 'assignment'
export interface LayoutColumn {
  slot: CaSlot | 'exam'
  name: string
  maxScore: number
}
export interface ScoreRow {
  ca1Score: number
  ca2Score: number
  ca3Score: number
  assignmentScore: number
  examCbtScore: number
  examEssayScore: number
  teacherRemark: string
}
export type Scores = Record<string, ScoreRow | undefined>
export interface Lock {
  status: 'NONE' | 'DRAFT' | 'PUBLISHED'
  locked: boolean
  teacherEditsAllowed: boolean
  publishedAt: string | null
}
export interface Gradebook {
  mode: 'MANUAL_ONLY' | 'CBT_ONLY' | 'HYBRID'
  lock?: Lock
  lastSavedAt: string | null
  config: { columns?: LayoutColumn[]; examCbtMaxScore?: number; examEssayMaxScore?: number; scaleType?: string; bands?: Array<GradeBand> }
  students: ({ studentId: string; fullname: string; regNumber: string | null } & Partial<ScoreRow>)[]
}

export const CA_FIELD: Record<CaSlot, 'ca1Score' | 'ca2Score' | 'ca3Score' | 'assignmentScore'> = { ca1: 'ca1Score', ca2: 'ca2Score', ca3: 'ca3Score', assignment: 'assignmentScore' }
export const EMPTY: ScoreRow = { ca1Score: 0, ca2Score: 0, ca3Score: 0, assignmentScore: 0, examCbtScore: 0, examEssayScore: 0, teacherRemark: '' }
/** Until the server answers; the school's setup replaces it. */
export const FALLBACK_COLUMNS: LayoutColumn[] = [
  { slot: 'ca1', name: 'CA 1', maxScore: 20 },
  { slot: 'ca2', name: 'CA 2', maxScore: 20 },
  { slot: 'exam', name: 'Exam', maxScore: 60 },
]

export const sheetPath = (termId: string, classId: string, subjectId: string) => `/staff/grading/${termId}/class/${classId}/subject/${subjectId}`

/** Remarks that come from the grade; anything else is the teacher's own words. */
const GRADE_REMARKS = ['excellent', 'very good', 'good', 'credit', 'pass', 'fair', 'poor', 'fail', 'distinction']
export const isGradeRemark = (r: string, bands?: Array<{ remark: string }>) =>
  !r.trim() || GRADE_REMARKS.includes(r.trim().toLowerCase()) || !!bands?.some((b) => b.remark.trim().toLowerCase() === r.trim().toLowerCase())

/** One of the school's own grades (custom scale): scores from `min` up. */
export type GradeBand = { grade: string; min: number; remark: string }

/** Grade and remark on the school's scale: its own grades when sent, else WAEC 9-point or letters. */
export function gradeFor(total: number, scale: string | undefined, bands?: Array<GradeBand>): { grade: string; remark: string } {
  if (bands?.length) {
    const sorted = [...bands].sort((a, b) => b.min - a.min)
    const b = sorted.find((x) => total >= x.min) ?? sorted[sorted.length - 1]
    return { grade: b.grade, remark: b.remark || b.grade }
  }
  if (scale === 'LETTER') {
    if (total >= 80) return { grade: 'A', remark: 'Excellent' }
    if (total >= 70) return { grade: 'B', remark: 'Very Good' }
    if (total >= 60) return { grade: 'C', remark: 'Good' }
    if (total >= 50) return { grade: 'D', remark: 'Pass' }
    if (total >= 40) return { grade: 'E', remark: 'Poor' }
    return { grade: 'F', remark: 'Fail' }
  }
  if (total >= 75) return { grade: 'A1', remark: 'Excellent' }
  if (total >= 70) return { grade: 'B2', remark: 'Very Good' }
  if (total >= 65) return { grade: 'B3', remark: 'Good' }
  if (total >= 60) return { grade: 'C4', remark: 'Credit' }
  if (total >= 55) return { grade: 'C5', remark: 'Credit' }
  if (total >= 50) return { grade: 'C6', remark: 'Credit' }
  if (total >= 45) return { grade: 'D7', remark: 'Fair' }
  if (total >= 40) return { grade: 'E8', remark: 'Poor' }
  return { grade: 'F9', remark: 'Fail' }
}

/** The sheet's columns and limits, worked out once per gradebook. */
export function sheetRules(gb: Gradebook | null | undefined) {
  const mode = gb?.mode ?? 'MANUAL_ONLY'
  const columns = gb?.config?.columns?.length ? gb.config.columns : FALLBACK_COLUMNS
  const caColumns = columns.filter((c): c is LayoutColumn & { slot: CaSlot } => c.slot !== 'exam')
  const examColumn = columns.find((c) => c.slot === 'exam')
  const examMax = examColumn?.maxScore ?? 0
  const essayMax = mode === 'HYBRID' ? Number(gb?.config?.examEssayMaxScore ?? examMax) : examMax
  const examName = examColumn?.name || 'Exam'

  /** Highest score allowed in a field, given the student's other exam part. */
  const fieldMax = (field: keyof ScoreRow, row: ScoreRow): number | null => {
    const ca = caColumns.find((c) => CA_FIELD[c.slot] === field)
    if (ca) return ca.maxScore
    if (field === 'examEssayScore') return Math.max(0, Math.min(essayMax, examMax - (Number(row.examCbtScore) || 0)))
    if (field === 'examCbtScore') return Math.max(0, examMax - (Number(row.examEssayScore) || 0))
    return null
  }
  const fieldLabel = (field: keyof ScoreRow) =>
    caColumns.find((c) => CA_FIELD[c.slot] === field)?.name || (field === 'examCbtScore' ? 'CBT exam' : mode === 'HYBRID' ? 'Essay exam' : examName)

  /** The input boxes, in order (CBT parts come from the CBT and can't be typed in CBT-only mode). */
  const inputs: { field: keyof ScoreRow; label: string; max: number; editable: boolean }[] = [
    ...caColumns.map((c) => ({ field: CA_FIELD[c.slot], label: c.name, max: c.maxScore, editable: true })),
    ...(examColumn && mode !== 'MANUAL_ONLY' ? [{ field: 'examCbtScore' as const, label: 'CBT', max: Number(gb?.config?.examCbtMaxScore ?? examMax), editable: mode !== 'CBT_ONLY' }] : []),
    ...(examColumn && mode !== 'CBT_ONLY' ? [{ field: 'examEssayScore' as const, label: mode === 'HYBRID' ? 'Essay' : examName, max: essayMax, editable: true }] : []),
  ]

  const compute = (item: ScoreRow) => {
    const caTotal = caColumns.reduce((a, c) => a + (Number(item[CA_FIELD[c.slot]]) || 0), 0)
    const examTotal = (Number(item.examCbtScore) || 0) + (Number(item.examEssayScore) || 0)
    const total = Math.min(100, Math.round((caTotal + examTotal) * 100) / 100)
    const { grade, remark: gradeRemark } = gradeFor(total, gb?.config?.scaleType, gb?.config?.bands)
    // The remark follows the grade unless the teacher typed their own.
    const remark = isGradeRemark(item.teacherRemark, gb?.config?.bands) ? (total > 0 ? gradeRemark : '') : item.teacherRemark
    return { caTotal, examTotal, total, grade, remark }
  }

  /** Scores still to be typed for a student. */
  const missingFor = (row: ScoreRow | undefined) => {
    const r = row ?? EMPTY
    const missing = caColumns.filter((c) => !(Number(r[CA_FIELD[c.slot]]) > 0)).map((c) => c.name)
    if (examColumn && mode !== 'CBT_ONLY' && !(Number(r.examEssayScore) > 0)) missing.push(fieldLabel('examEssayScore'))
    return missing
  }

  const summary = columns.map((c) => `${c.name} ${c.maxScore}`).join(' + ')
  return { mode, columns, caColumns, examColumn, examMax, essayMax, examName, inputs, fieldMax, fieldLabel, compute, missingFor, summary }
}

/** Scores as saved on the server, keyed by student. */
export function savedScores(gb: Gradebook | null | undefined): Scores | null {
  if (!gb?.students) return null
  const out: Scores = {}
  for (const s of gb.students) {
    out[s.studentId] = {
      ca1Score: Number(s.ca1Score) || 0,
      ca2Score: Number(s.ca2Score) || 0,
      ca3Score: Number(s.ca3Score) || 0,
      assignmentScore: Number(s.assignmentScore) || 0,
      examCbtScore: Number(s.examCbtScore) || 0,
      examEssayScore: Number(s.examEssayScore) || 0,
      teacherRemark: s.teacherRemark || '',
    }
  }
  return out
}

const FIELDS: (keyof ScoreRow)[] = ['ca1Score', 'ca2Score', 'ca3Score', 'assignmentScore', 'examCbtScore', 'examEssayScore', 'teacherRemark']
const rowSig = (r?: Partial<ScoreRow>) => FIELDS.map((f) => (f === 'teacherRemark' ? String(r?.[f] ?? '').trim() : Number(r?.[f] ?? 0))).join('|')
/** Students whose entries differ between two sets of scores. */
export const changedStudents = (a: Scores, b: Scores) => Object.keys(a).filter((id) => a[id] && rowSig(a[id]) !== rowSig(b[id]))
