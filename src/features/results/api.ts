import { useQuery } from '@tanstack/react-query'
import { get } from '@/core/api'
import { esc, safeUrl } from '@/core/pdf'
import { reportLang, reportText } from '@/core/report-lang'

/** Form-teacher results: the class's report sheets and each student's report card (same API as the web portal). */

export type Ratings = Record<string, number>
export interface ReportSheet {
  id: string
  student: { id: string; fullname: string; regNumber: string | null }
  classPosition: number | null
  totalScoreObtained: number | string | null
  overallPercentage: number | string | null
  overallGrade: string | null
  status: 'DRAFT' | 'PUBLISHED' | string
  teacherEditsAllowed?: boolean
  affectiveDomain: Ratings | null
  psychomotorDomain: Ratings | null
  formTeacherRemark: string | null
}
export interface SubjectResult {
  subjectName: string
  caTotal: number | string | null
  examTotal: number | string | null
  totalScore: number | string | null
  grade: string | null
  gradeRemark?: string | null
  teacherRemark?: string | null
  subjectPositionFormatted?: string | null
}
export interface ReportCard {
  student: { fullname: string; regNumber: string | null; className?: string | null; gender?: string | null; profileImage?: string | null }
  term: { name: string; sessionName?: string | null }
  school?: { schoolName?: string | null; logo?: string | null; address?: string | null } | null
  reportSheet: (Partial<ReportSheet> & { classPositionFormatted?: string | null; totalStudentsInClass?: number | null; totalScoreObtainable?: number | null; principalRemark?: string | null; timesPresent?: number | null; timesSchoolOpened?: number | null; nextTermBegins?: string | null }) | null
  subjects: SubjectResult[]
}

export const useReportSheets = (termId: string, classId: string) =>
  useQuery({ queryKey: ['report-sheets', termId, classId], queryFn: () => get<ReportSheet[]>(`/staff/grading/report-sheets/${termId}/class/${classId}`), enabled: !!termId && !!classId })

export const useReportCard = (classId: string, studentId: string, termId: string) =>
  useQuery({
    queryKey: ['report-card', classId, studentId, termId],
    queryFn: () => get<ReportCard>(`/staff/form-class/${classId}/students/${studentId}/report-card`, { termId }),
    enabled: !!classId && !!studentId,
  })

/** Published and not reopened by the school: read-only. */
export const isLocked = (s: { status?: string; teacherEditsAllowed?: boolean } | null | undefined) => s?.status === 'PUBLISHED' && !s.teacherEditsAllowed

export const DEFAULT_AFFECTIVE: Ratings = {
  Punctuality: 4,
  Attendance: 5,
  Neatness: 4,
  Politeness: 5,
  Honesty: 5,
  'Relationship with Peers': 4,
  'Self Control': 4,
  Attentiveness: 4,
  Reliability: 4,
}
export const DEFAULT_PSYCHOMOTOR: Ratings = {
  Handwriting: 4,
  'Verbal Fluency': 4,
  'Sports & Games': 4,
  'Crafts & Drawing': 3,
  'Musical Skills': 3,
  'Practical / Lab Work': 4,
  'Handling Tools': 4,
}
export const RATING_LABEL: Record<number, string> = { 5: 'Excellent', 4: 'Good', 3: 'Fair', 2: 'Poor', 1: 'Very poor' }

export const num = (v: unknown) => {
  const n = Number(v)
  return Number.isFinite(n) ? Math.round(n * 100) / 100 : null
}
/** 1st, 2nd, 3rd, 4th… */
export const ordinal = (n: number | null | undefined) => {
  if (!n) return '–'
  const s = ['th', 'st', 'nd', 'rd']
  const v = n % 100
  return `${n}${s[(v - 20) % 10] || s[v] || s[0]}`
}

/** A one-page report card as HTML, for the PDF. */
/** The report card PDF, in the school's language (like the web report card). */
export function reportCardHtml(card: ReportCard) {
  const rs = card.reportSheet
  const tx = reportText(reportLang(card))
  const { L } = tx
  const rows = card.subjects
    .map(
      (s) =>
        `<tr><td>${esc(s.subjectName)}</td><td>${esc(num(s.caTotal) ?? '')}</td><td>${esc(num(s.examTotal) ?? '')}</td><td><b>${esc(num(s.totalScore) ?? '')}</b></td><td>${esc(s.grade ?? '')}</td><td>${esc(tx.position(s.subjectPositionFormatted) ?? '')}</td><td>${esc(L(s.teacherRemark || s.gradeRemark || ''))}</td></tr>`,
    )
    .join('')
  const ratings = (title: string, r: Ratings | null | undefined) =>
    r && Object.keys(r).length
      ? `<div class="box"><h3>${esc(L(title))}</h3>${Object.entries(r)
          .map(([k, v]) => `<div class="kv"><span>${esc(L(k))}</span><b>${esc(v)} · ${esc(L(RATING_LABEL[v] ?? ''))}</b></div>`)
          .join('')}</div>`
      : ''
  const logo = safeUrl(card.school?.logo)
  return `<!DOCTYPE html><html dir="${tx.dir}" lang="${tx.lang}"><head><meta charset="utf-8"><style>
  @page{size:A4;margin:14mm} body{font-family:-apple-system,Roboto,Helvetica,Arial,'Noto Naskh Arabic','Noto Sans Arabic',sans-serif;color:#1f2937;font-size:12px}
  .head{display:flex;align-items:center;gap:12px;border-bottom:3px solid #0B5CAB;padding-bottom:8px}
  .head img{width:56px;height:56px;object-fit:contain} h1{margin:0;font-size:20px;color:#0B5CAB} h2{margin:2px 0 0;font-size:13px;font-weight:600;color:#4b5563}
  .info{display:flex;flex-wrap:wrap;gap:6px 24px;margin:12px 0} .info div span{color:#6b7280}
  table{width:100%;border-collapse:collapse;margin-top:6px} th,td{border:1px solid #d1d5db;padding:5px 6px;text-align:start} th{background:#f3f4f6;font-size:11px}
  .sum{display:flex;gap:10px;margin:12px 0} .sum div{flex:1;border:1px solid #d1d5db;border-radius:6px;padding:8px;text-align:center} .sum b{display:block;font-size:16px;color:#0B5CAB}
  .grid{display:flex;gap:10px} .box{flex:1;border:1px solid #d1d5db;border-radius:6px;padding:8px} .box h3{margin:0 0 6px;font-size:12px}
  .kv{display:flex;justify-content:space-between;padding:2px 0;border-bottom:1px dashed #e5e7eb} .remark{margin-top:10px;border:1px solid #d1d5db;border-radius:6px;padding:8px}
  </style></head><body>
  <div class="head">${logo ? `<img src="${logo}"/>` : ''}<div><h1>${esc(card.school?.schoolName ?? L('Report card'))}</h1><h2>${L('Report card')} · ${esc(L(card.term.name))} ${esc(card.term.sessionName ?? '')}</h2></div></div>
  <div class="info"><div><span>${L('Student')}:</span> <b>${esc(card.student.fullname)}</b></div>${card.student.regNumber ? `<div><span>${L('Reg. no')}:</span> ${esc(card.student.regNumber)}</div>` : ''}${card.student.className ? `<div><span>${L('Class')}:</span> ${esc(card.student.className)}</div>` : ''}${rs?.timesSchoolOpened ? `<div><span>${L('Attendance')}:</span> ${esc(tx.of(rs.timesPresent ?? 0, rs.timesSchoolOpened))}</div>` : ''}</div>
  <table><thead><tr>${['Subject', 'CA', 'Exam', 'Total', 'Grade', 'Position', 'Remark'].map((h) => `<th>${L(h)}</th>`).join('')}</tr></thead><tbody>${rows || `<tr><td colspan="7">${L('No subject results yet.')}</td></tr>`}</tbody></table>
  ${rs ? `<div class="sum"><div>${L('Total')}<b>${esc(num(rs.totalScoreObtained) ?? '–')}${rs.totalScoreObtainable ? ` / ${esc(rs.totalScoreObtainable)}` : ''}</b></div><div>${L('Average')}<b>${esc(num(rs.overallPercentage) ?? '–')}%</b></div><div>${L('Grade')}<b>${esc(rs.overallGrade ?? '–')}</b></div><div>${L('Position')}<b>${esc(
    rs.totalStudentsInClass
      ? tx.of(tx.position(rs.classPositionFormatted ?? ordinal(rs.classPosition)), rs.totalStudentsInClass)
      : tx.position(rs.classPositionFormatted ?? ordinal(rs.classPosition)),
  )}</b></div></div>` : ''}
  <div class="grid">${ratings('Conduct (affective)', rs?.affectiveDomain)}${ratings('Skills (psychomotor)', rs?.psychomotorDomain)}</div>
  ${rs?.formTeacherRemark ? `<div class="remark"><b>${L('Form teacher')}:</b> ${esc(L(rs.formTeacherRemark))}</div>` : ''}
  ${rs?.principalRemark ? `<div class="remark"><b>${L('Principal')}:</b> ${esc(L(rs.principalRemark))}</div>` : ''}
  </body></html>`
}
