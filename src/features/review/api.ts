import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { get, post } from '@/core/api'
import type { Profile } from '@/features/profile/api'
import type { QuestionPaper, ReviewComment } from '@/features/papers/api'
import type { QuizSection } from '@/features/teach/api'

/** The exam officer's approval queues for written papers and CBT tests/exams: same API as the web portal. */

export const isExamOfficer = (p: Profile | null | undefined) => !!p && (p.designations ?? []).includes('EXAM_OFFICER')

export type Queue = 'PENDING' | 'APPROVED' | 'REJECTED'
export interface ReviewMetrics {
  papers: { pending: number; approved: number; rejected: number }
  cbt: { pending: number; approved: number; rejected: number }
}
export interface CbtListItem {
  id: string
  title: string
  type: 'TEST' | 'QUIZ' | 'FINAL' | null
  status: string
  reviewStatus: Queue
  totalScore: string | number
  allocatedTime: number | null
  updatedAt: string
  class?: { name: string }
  subject?: { name: string }
  teacher?: { fullname: string }
  _count?: { questions: number; attempts: number; reviewComments: number }
}
export interface CbtDetail extends CbtListItem {
  instructions?: string | null
  caSlot?: string | null
  sections: QuizSection[]
  reviewComments: ReviewComment[]
}

/** Papers use SUBMITTED for "waiting"; CBT uses PENDING. */
const PAPER_STATUS: Record<Queue, string> = { PENDING: 'SUBMITTED', APPROVED: 'APPROVED', REJECTED: 'REJECTED' }

export const useReviewMetrics = (enabled = true) => useQuery({ queryKey: ['review', 'metrics'], queryFn: () => get<ReviewMetrics>('/staff/exam-review/metrics'), enabled })
type Period = { termId?: string; sessionId?: string }
export const useReviewPapers = (queue: Queue, period: Period = {}, enabled = true) =>
  useQuery({ queryKey: ['review', 'papers', queue, period], queryFn: () => get<{ papers: QuestionPaper[] }>('/staff/exam-review/papers', { status: PAPER_STATUS[queue], limit: 100, ...period }), enabled })
export const useReviewCbts = (queue: Queue, period: Period = {}, enabled = true) =>
  useQuery({ queryKey: ['review', 'cbt', queue, period], queryFn: () => get<{ exams: CbtListItem[] }>('/staff/exam-review/cbt', { reviewStatus: queue, limit: 100, ...period }), enabled })
export const useReviewPaper = (id: string) => useQuery({ queryKey: ['review', 'paper', id], queryFn: () => get<QuestionPaper>(`/staff/exam-review/papers/${id}`), enabled: !!id })
export const useReviewCbt = (id: string) => useQuery({ queryKey: ['review', 'cbt-detail', id], queryFn: () => get<CbtDetail>(`/staff/exam-review/cbt/${id}`), enabled: !!id })

export type ReviewKind = 'papers' | 'cbt'
export function useReviewAction() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (b: { kind: ReviewKind; id: string; action: 'approve' | 'reject' | 'comments'; comment?: string }) =>
      post<{ message?: string }>(`/staff/exam-review/${b.kind}/${b.id}/${b.action}`, { comment: b.comment }),
    onSuccess: () => void qc.invalidateQueries({ queryKey: ['review'] }),
  })
}
