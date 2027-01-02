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
/** MANUAL = typed; CBT = from the CBT; HYBRID = CBT (objectives) part + typed written part. */
export type ScoreMode = 'MANUAL' | 'CBT' | 'HYBRID'
export interface LayoutColumn {
  slot: CaSlot | 'exam'
  name: string
  maxScore: number
  mode?: ScoreMode
  cbtMax?: number
  essayMax?: number
  /** Teachers may type the CBT part (older setups). */
  cbtEditable?: boolean
}
export interface ScoreRow {
  ca1Score: number
  ca2Score: number
  ca3Score: number
  assignmentScore: number
  /** CBT and written parts of a CA scored "CBT + written". */
  ca1Cbt: number
  ca1Essay: number
  ca2Cbt: number
  ca2Essay: number
  ca3Cbt: number
  ca3Essay: number
  assignmentCbt: number
  assignmentEssay: number
  examCbtScore: number
  examEssayScore: number
  teacherRemark: string
}
export type NumField = Exclude<keyof ScoreRow, 'teacherRemark'>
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
  /** Departments that take this subject (senior classes); empty = the whole class. */
  departments?: string[]
  config: { columns?: LayoutColumn[]; examCbtMaxScore?: number; examEssayMaxScore?: number; scaleType?: string; bands?: GradeBand[]; cbtLinks?: Record<string, string> }
  students: ({ studentId: string; fullname: string; regNumber: string | null } & Partial<ScoreRow>)[]
}

export const CA_FIELD: Record<CaSlot, 'ca1Score' | 'ca2Score' | 'ca3Score' | 'assignmentScore'> = { ca1: 'ca1Score', ca2: 'ca2Score', ca3: 'ca3Score', assignment: 'assignmentScore' }
const NUM_FIELDS: NumField[] = [
  'ca1Score', 'ca2Score', 'ca3Score', 'assignmentScore',
  'ca1Cbt', 'ca1Essay', 'ca2Cbt', 'ca2Essay', 'ca3Cbt', 'ca3Essay', 'assignmentCbt', 'assignmentEssay',
  'examCbtScore', 'examEssayScore',
]
export const EMPTY: ScoreRow = {
  ca1Score: 0, ca2Score: 0, ca3Score: 0, assignmentScore: 0,
  ca1Cbt: 0, ca1Essay: 0, ca2Cbt: 0, ca2Essay: 0, ca3Cbt: 0, ca3Essay: 0, assignmentCbt: 0, assignmentEssay: 0,
  examCbtScore: 0, examEssayScore: 0, teacherRemark: '',
}
/** Until the server answers; the school's setup replaces it. */
export const FALLBACK_COLUMNS: LayoutColumn[] = [
  { slot: 'ca1', name: 'CA 1', maxScore: 20 },
  { slot: 'ca2', name: 'CA 2', maxScore: 20 },
  { slot: 'exam', name: 'Exam', maxScore: 60 },
]

export const sheetPath = (termId: string, classId: string, subjectId: string) => `/staff/grading/${termId}/class/${classId}/subject/${subjectId}`

/** Remarks that come from the grade; anything else is the teacher's own words. */
const GRADE_REMARKS = ['excellent', 'very good', 'good', 'credit', 'pass', 'fair', 'poor', 'fail', 'distinction']
export const isGradeRemark = (r: string, bands?: { remark: string }[]) =>
  !r.trim() || GRADE_REMARKS.includes(r.trim().toLowerCase()) || !!bands?.some((b) => b.remark.trim().toLowerCase() === r.trim().toLowerCase())

/** One of the school's own grades (custom scale): scores from `min` up. */
export type GradeBand = { grade: string; min: number; remark: string }

/** Grade and remark on the school's scale: its own grades when sent, else WAEC 9-point or letters. */
export function gradeFor(total: number, scale: string | undefined, bands?: GradeBand[]): { grade: string; remark: string } {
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

/** One score box on the sheet. part: whole column, its CBT part, or its written part. */
export interface SheetInput {
  field: NumField
  slot: CaSlot | 'exam'
  part: 'whole' | 'cbt' | 'essay'
  /** Short label (column name, "CBT" or "Written"). */
  label: string
  max: number
  editable: boolean
}
interface Split {
  mode: ScoreMode
  cbtMax: number
  essayMax: number
  cbtEditable: boolean
}

/** How a column is scored. Older servers don't say, so it is worked out the old way. */
function splitOf(col: LayoutColumn, gb: Gradebook | null | undefined): Split {
  if (col.mode) {
    return {
      mode: col.mode,
      cbtMax: col.cbtMax ?? (col.mode === 'CBT' ? col.maxScore : 0),
      essayMax: col.essayMax ?? (col.mode === 'MANUAL' ? col.maxScore : 0),
      cbtEditable: !!col.cbtEditable,
    }
  }
  if (col.slot !== 'exam') return { mode: 'CBT', cbtMax: col.maxScore, essayMax: 0, cbtEditable: true }
  const m = gb?.mode ?? 'MANUAL_ONLY'
  if (m === 'CBT_ONLY') return { mode: 'CBT', cbtMax: col.maxScore, essayMax: 0, cbtEditable: false }
  if (m === 'HYBRID') {
    return { mode: 'HYBRID', cbtMax: Number(gb?.config?.examCbtMaxScore ?? col.maxScore), essayMax: Number(gb?.config?.examEssayMaxScore ?? col.maxScore), cbtEditable: true }
  }
  return { mode: 'MANUAL', cbtMax: 0, essayMax: col.maxScore, cbtEditable: false }
}

const r2 = (n: number) => Math.round(n * 100) / 100

/** The sheet's columns and limits, worked out once per gradebook. */
export function sheetRules(gb: Gradebook | null | undefined) {
  const columns = gb?.config?.columns?.length ? gb.config.columns : FALLBACK_COLUMNS
  const caColumns = columns.filter((c): c is LayoutColumn & { slot: CaSlot } => c.slot !== 'exam')
  const examColumn = columns.find((c) => c.slot === 'exam')
  const examMax = examColumn?.maxScore ?? 0
  const examName = examColumn?.name || 'Exam'
  const splits = new Map(columns.map((c) => [c.slot, splitOf(c, gb)]))
  const split = (slot: CaSlot | 'exam') => splits.get(slot) ?? { mode: 'MANUAL' as const, cbtMax: 0, essayMax: 0, cbtEditable: false }
  const essayMax = examColumn ? split('exam').essayMax : 0

  /** Score boxes per column, in order. CBT parts come from the CBT unless the school's older setup allows typing. */
  const groups = columns.map((col) => {
    const sp = split(col.slot)
    const boxes: SheetInput[] = []
    if (col.slot === 'exam') {
      if (sp.mode !== 'MANUAL') boxes.push({ field: 'examCbtScore', slot: 'exam', part: 'cbt', label: sp.mode === 'HYBRID' ? 'CBT' : col.name, max: sp.cbtMax, editable: sp.cbtEditable })
      if (sp.mode !== 'CBT') boxes.push({ field: 'examEssayScore', slot: 'exam', part: sp.mode === 'HYBRID' ? 'essay' : 'whole', label: sp.mode === 'HYBRID' ? 'Written' : col.name, max: sp.mode === 'HYBRID' ? sp.essayMax : col.maxScore, editable: true })
    } else if (sp.mode === 'HYBRID') {
      boxes.push({ field: `${col.slot}Cbt` as NumField, slot: col.slot, part: 'cbt', label: 'CBT', max: sp.cbtMax, editable: sp.cbtEditable })
      boxes.push({ field: `${col.slot}Essay` as NumField, slot: col.slot, part: 'essay', label: 'Written', max: sp.essayMax, editable: true })
    } else {
      const fromCbt = sp.mode === 'CBT' && !sp.cbtEditable
      boxes.push({ field: CA_FIELD[col.slot], slot: col.slot, part: fromCbt ? 'cbt' : 'whole', label: col.name, max: col.maxScore, editable: !fromCbt })
    }
    return { ...col, mode: sp.mode, boxes }
  })
  const inputs = groups.flatMap((g) => g.boxes)

  /** A column's score for a student. */
  const slotTotal = (row: ScoreRow, slot: CaSlot | 'exam') => {
    if (slot === 'exam') return r2((Number(row.examCbtScore) || 0) + (Number(row.examEssayScore) || 0))
    if (split(slot).mode === 'HYBRID') return r2((Number(row[`${slot}Cbt`]) || 0) + (Number(row[`${slot}Essay`]) || 0))
    return Number(row[CA_FIELD[slot]]) || 0
  }

  const fieldLabel = (field: keyof ScoreRow) => {
    const inp = inputs.find((i) => i.field === field)
    if (!inp) return field === 'examCbtScore' ? 'CBT exam' : field === 'examEssayScore' ? examName : String(field)
    const col = columns.find((c) => c.slot === inp.slot)
    return inp.part === 'whole' || inp.label === col?.name ? inp.label : `${col?.name ?? ''} ${inp.label}`.trim()
  }

  /** Highest score allowed in a box, given the student's other exam part. */
  const fieldMax = (field: keyof ScoreRow, row: ScoreRow): number | null => {
    const inp = inputs.find((i) => i.field === field)
    if (!inp) return null
    if (field === 'examEssayScore') return Math.max(0, Math.min(inp.max, examMax - (Number(row.examCbtScore) || 0)))
    if (field === 'examCbtScore') return Math.max(0, Math.min(inp.max, examMax - (Number(row.examEssayScore) || 0)))
    return inp.max
  }

  const compute = (item: ScoreRow) => {
    const caTotal = r2(caColumns.reduce((a, c) => a + slotTotal(item, c.slot), 0))
    const examTotal = examColumn ? slotTotal(item, 'exam') : 0
    const total = Math.min(100, r2(caTotal + examTotal))
    const { grade, remark: gradeRemark } = gradeFor(total, gb?.config?.scaleType, gb?.config?.bands)
    // The remark follows the grade unless the teacher typed their own.
    const remark = isGradeRemark(item.teacherRemark, gb?.config?.bands) ? (total > 0 ? gradeRemark : '') : item.teacherRemark
    return { caTotal, examTotal, total, grade, remark }
  }

  /** Scores still to be typed for a student (CBT parts come from the CBT). */
  const missingFor = (row: ScoreRow | undefined) => {
    const r = row ?? EMPTY
    return inputs.filter((i) => i.editable && i.part !== 'cbt' && !(Number(r[i.field]) > 0)).map((i) => fieldLabel(i.field))
  }

  /** First score over its limit, as a sentence, or null. */
  const problemIn = (row: ScoreRow): string | null => {
    for (const i of inputs) if ((Number(row[i.field]) || 0) > i.max + 0.001) return `${fieldLabel(i.field)} can't be more than ${i.max}.`
    if (examColumn && slotTotal(row, 'exam') > examMax + 0.001) return `${examName} can't be more than ${examMax}.`
    return null
  }

  /** What is sent to the server for a student (each CA's total kept in step with its parts). */
  const toUpdate = (row: ScoreRow) => {
    const out: ScoreRow = { ...EMPTY, ...row }
    for (const c of caColumns) out[CA_FIELD[c.slot]] = slotTotal(out, c.slot)
    return out
  }

  /** A restored draft on top of the saved row: CBT parts the teacher can't type stay as saved. */
  const merge = (savedRow: ScoreRow | undefined, draftRow: Partial<ScoreRow>): ScoreRow => {
    const base: ScoreRow = { ...EMPTY, ...savedRow }
    const out: ScoreRow = { ...base, ...draftRow }
    for (const i of inputs) if (!i.editable) out[i.field] = base[i.field]
    return out
  }

  /** Whether any column takes CBT marks (so "Bring in CBT scores" is worth showing). */
  const usesCbt = groups.some((g) => split(g.slot).cbtMax > 0 && (g.slot !== 'exam' || split('exam').mode !== 'MANUAL'))
  const kind: 'MANUAL_ONLY' | 'CBT_ONLY' | 'HYBRID' = groups.every((g) => g.boxes.every((b) => b.editable && b.part !== 'cbt'))
    ? 'MANUAL_ONLY'
    : groups.every((g) => g.boxes.every((b) => b.part === 'cbt' && !b.editable))
      ? 'CBT_ONLY'
      : 'HYBRID'

  const describe = (c: LayoutColumn) => {
    const sp = split(c.slot)
    if (sp.mode === 'HYBRID') return `${c.name} ${c.maxScore} (CBT ${sp.cbtMax} + written ${sp.essayMax})`
    if (sp.mode === 'CBT' && !sp.cbtEditable) return `${c.name} ${c.maxScore} (CBT)`
    return `${c.name} ${c.maxScore}`
  }
  const summary = columns.map(describe).join(' + ')
  return { mode: kind, columns, caColumns, examColumn, examMax, essayMax, examName, groups, inputs, slotTotal, fieldMax, fieldLabel, compute, missingFor, problemIn, toUpdate, merge, usesCbt, summary }
}

/** Scores as saved on the server, keyed by student. */
export function savedScores(gb: Gradebook | null | undefined): Scores | null {
  if (!gb?.students) return null
  const out: Scores = {}
  for (const s of gb.students) {
    const row: ScoreRow = { ...EMPTY, teacherRemark: s.teacherRemark || '' }
    for (const f of NUM_FIELDS) row[f] = Number(s[f]) || 0
    out[s.studentId] = row
  }
  return out
}

/** Fields a teacher can change (CBT parts aren't compared: they follow the CBT). */
const FIELDS: (keyof ScoreRow)[] = ['ca1Score', 'ca2Score', 'ca3Score', 'assignmentScore', 'ca1Essay', 'ca2Essay', 'ca3Essay', 'assignmentEssay', 'examCbtScore', 'examEssayScore', 'teacherRemark']
const rowSig = (r?: Partial<ScoreRow>) => FIELDS.map((f) => (f === 'teacherRemark' ? String(r?.[f] ?? '').trim() : Number(r?.[f] ?? 0))).join('|')
/** Students whose entries differ between two sets of scores. */
export const changedStudents = (a: Scores, b: Scores) => Object.keys(a).filter((id) => a[id] && rowSig(a[id]) !== rowSig(b[id]))
