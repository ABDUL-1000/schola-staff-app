import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { api, get, post } from '@/core/api'
import type { DiagramQuestionFields } from '@/features/diagram-blocks'

/** Written question papers a teacher sets and sends to the exam officer: same API as the web portal. */

/** A paper question. Nursery/primary questions can also carry diagram blocks (made on the staff website). */
export interface PaperQuestion extends DiagramQuestionFields {
  text: string
  marks?: number
  /** Options for an objective question; none for theory. */
  options?: string[]
  /** The right option (objective) or the marking guide (theory). */
  answer?: string
  /** Pictures/diagrams (uploaded web addresses). */
  images?: string[]
}
export interface PaperSection {
  title: string
  instructions?: string
  questions: PaperQuestion[]
}
export type PaperStatus = 'DRAFT' | 'SUBMITTED' | 'APPROVED' | 'REJECTED'
export type PaperType = 'EXAM' | 'TEST' | 'CA' | 'QUIZ' | 'ASSIGNMENT'
export const PAPER_TYPES: PaperType[] = ['EXAM', 'TEST', 'CA', 'QUIZ', 'ASSIGNMENT']
export const PAPER_TYPE_LABEL: Record<PaperType, string> = { EXAM: 'Exam', TEST: 'Test', CA: 'CA', QUIZ: 'Quiz', ASSIGNMENT: 'Assignment' }

export interface ReviewComment {
  id: string
  authorName: string
  action: 'SUBMITTED' | 'COMMENT' | 'APPROVED' | 'REJECTED' | 'CHANGES_REQUESTED'
  comment?: string | null
  createdAt: string
}
export interface QuestionPaper {
  id: string
  title: string
  type: PaperType
  status: PaperStatus
  classId: string
  subjectId: string
  termId?: string | null
  instructions?: string | null
  durationMinutes?: number | null
  totalMarks?: string | number | null
  sections: PaperSection[]
  attachmentUrl?: string | null
  attachmentName?: string | null
  reviewComment?: string | null
  submittedAt?: string | null
  updatedAt: string
  class?: { id: string; name: string }
  subject?: { id: string; name: string }
  term?: { id: string; name: string; session?: { name: string } } | null
  teacher?: { id: string; fullname: string }
  comments?: ReviewComment[]
  _count?: { comments: number }
}

export const PAPER_STATE: Record<PaperStatus, { label: string; tone: 'muted' | 'warning' | 'success' | 'danger' }> = {
  DRAFT: { label: 'Draft', tone: 'muted' },
  SUBMITTED: { label: 'Waiting approval', tone: 'warning' },
  APPROVED: { label: 'Approved', tone: 'success' },
  REJECTED: { label: 'Returned', tone: 'danger' },
}
export const canEditPaper = (p: Pick<QuestionPaper, 'status'>) => p.status === 'DRAFT' || p.status === 'REJECTED'

export const questionCount = (sections: PaperSection[]) => sections.reduce((n, s) => n + (s.questions?.length ?? 0), 0)
export const marksTotal = (sections: PaperSection[]) => sections.reduce((n, s) => n + s.questions.reduce((m, q) => m + (Number(q.marks) || 0), 0), 0)

const BASE = '/staff/question-papers'

/** `period`: a term or session (see features/period); none = every session. */
export const useMyPapers = (period: { termId?: string; sessionId?: string } = {}, enabled = true) =>
  useQuery({
    queryKey: ['papers', 'list', period],
    queryFn: () => get<{ papers: QuestionPaper[]; counts: Partial<Record<PaperStatus, number>> }>(BASE, { limit: 100, ...period }),
    enabled,
  })
export const usePaper = (id: string) => useQuery({ queryKey: ['papers', id], queryFn: () => get<QuestionPaper>(`${BASE}/${id}`), enabled: !!id })

export function usePaperAction<B = void, R = unknown>(fn: (b: B) => Promise<R>) {
  const qc = useQueryClient()
  return useMutation({ mutationFn: fn, onSuccess: () => void qc.invalidateQueries({ queryKey: ['papers'] }) })
}

export type PaperInput = Partial<Pick<QuestionPaper, 'classId' | 'subjectId' | 'termId' | 'title' | 'type' | 'instructions' | 'durationMinutes' | 'sections'>> & { totalMarks?: number | null }
export const createPaper = (b: PaperInput) => post<{ paper: QuestionPaper }>(BASE, b)
export const updatePaper = async (id: string, b: PaperInput) => (await api.patch(`${BASE}/${id}`, b)).data.data as { paper: QuestionPaper }
export const deletePaper = async (id: string) => (await api.delete(`${BASE}/${id}`)).data
export const submitPaper = (id: string, note?: string) => post(`${BASE}/${id}/submit`, { note })
export const withdrawPaper = (id: string) => post(`${BASE}/${id}/withdraw`)
export const commentOnPaper = (id: string, comment: string) => post(`${BASE}/${id}/comments`, { comment })
