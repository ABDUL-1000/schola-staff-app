import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { api, get, post } from '@/core/api'

/** Quizzes (CBT), the curriculum (scheme of work), AI questions and the past-question bank: same API as the web portal. */

// ---------- quizzes ----------

export type ExamStatus = 'DRAFT' | 'PUBLISHED' | 'CLOSED' | 'ARCHIVED'
export type ExamKind = 'QUIZ' | 'TEST' | 'FINAL'
/** What teachers call each kind. FINAL is the end-of-term exam. */
export const KIND_LABEL: Record<ExamKind, string> = { QUIZ: 'Quiz', TEST: 'Test', FINAL: 'Exam' }
export const kindOf = (t: string | null | undefined): ExamKind => (t === 'TEST' || t === 'FINAL' ? t : 'QUIZ')
export const CA_LABEL: Record<string, string> = { CA1: '1st CA', CA2: '2nd CA', CA3: '3rd CA', CA4: '4th CA' }
/** Score column → CBT test slot (the 4th CA column is "assignment"). */
export const SLOT_CODE: Record<string, string> = { ca1: 'CA1', ca2: 'CA2', ca3: 'CA3', assignment: 'CA4' }

export interface QuizSummary {
  id: string
  title: string
  type: 'TEST' | 'QUIZ' | 'FINAL' | null
  caSlot?: string | null
  status: ExamStatus
  isVerified: boolean
  reviewStatus: 'PENDING' | 'APPROVED' | 'REJECTED' | string
  reviewComment?: string | null
  publishResults: boolean
  passcode: string | null
  allocatedTime: number | null
  /** Students get an on-screen scientific calculator while they write. */
  allowCalculator?: boolean
  totalScore: string | number
  createdAt: string
  class: { name: string }
  subject: { name: string }
  _count: { questions: number }
}
export interface QuizOption {
  id: string
  text: string
  isCorrect: boolean
  orderIndex: number
  /** A picture used as the option. */
  imageUrl?: string | null
}
export interface QuizQuestion {
  id: string
  text: string
  explanation: string | null
  questionType: string
  allocatedScore: string | number
  orderIndex: number
  options: QuizOption[]
  /** Pictures/diagrams on the question. */
  attachments?: { fileUrl: string; fileName?: string; mimeType?: string | null }[]
}
export interface QuizSection {
  id: string
  title: string
  instructions: string | null
  type: string
  orderIndex: number
  answerAll: boolean
  maxQuestionsToAnswer: number | null
  questions: QuizQuestion[]
}
export interface QuizDetail extends Omit<QuizSummary, 'class' | 'subject' | '_count'> {
  classId: string
  subjectId: string
  instructions: string | null
  sections: QuizSection[]
}

/** One question to add (same shape the AI and the web's "save questions" use). */
export interface NewQuestion {
  type: 'OBJECTIVE' | 'THEORY'
  text: string
  options: string[]
  /** The exact text of the right option (objective), or the marking guide (theory). */
  answer: string
  explanation?: string
  marks: number
  /** Pictures/diagrams (uploaded web addresses). */
  images?: string[]
}

/** Where a quiz is in its life: draft → live → closed. Practice quizzes skip the exam officer. */
export function quizState(q: Pick<QuizSummary, 'status' | 'isVerified' | 'reviewStatus'>) {
  if (q.status === 'DRAFT') return q.reviewStatus === 'REJECTED' ? { label: 'Returned', tone: 'danger' as const } : { label: 'Draft', tone: 'muted' as const }
  if (q.status === 'PUBLISHED') return q.isVerified ? { label: 'Live', tone: 'success' as const } : q.reviewStatus === 'REJECTED' ? { label: 'Returned', tone: 'danger' as const } : { label: 'Waiting approval', tone: 'warning' as const }
  if (q.status === 'CLOSED') return { label: 'Closed', tone: 'muted' as const }
  return { label: 'Archived', tone: 'muted' as const }
}

/** `period`: a term or session (see features/period); none = every session. */
export const useMyQuizzes = (period: { termId?: string; sessionId?: string } = {}, enabled = true) =>
  useQuery({
    queryKey: ['quizzes', period],
    queryFn: () => get<{ exams: QuizSummary[] }>('/staff/exam', { limit: 100, ...period }),
    enabled,
  })

export const useQuiz = (id: string) =>
  useQuery({
    queryKey: ['quiz', id],
    queryFn: async () => (await get<{ exam: QuizDetail }>(`/staff/exam/${id}`)).exam,
    enabled: !!id,
  })

export function useQuizAction<B = void, R = unknown>(fn: (b: B) => Promise<R>) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: fn,
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['quizzes'] })
      void qc.invalidateQueries({ queryKey: ['quiz'] })
    },
  })
}

export const createQuiz = (b: { classId: string; subjectId: string; title: string; passcode: string; allocatedTime?: number; instructions?: string; type?: ExamKind; caSlot?: string; allowCalculator?: boolean }) =>
  post<{ exam: { id: string } }>('/staff/exam/create', { ...b, type: b.type ?? 'QUIZ', caSlot: b.type === 'TEST' ? b.caSlot : undefined })

/** The school's score columns for a subject in a class (CA1, CA2, CA3, exam) with their marks. */
export const useAssessmentLayout = (classId?: string, subjectId?: string) =>
  useQuery({
    queryKey: ['assessment-layout', classId, subjectId],
    queryFn: () =>
      get<{ columns: { slot: string; name: string; maxScore: number; mode?: 'MANUAL' | 'CBT' | 'HYBRID'; cbtMax?: number; essayMax?: number; explicit?: boolean }[] }>(
        '/staff/grading/assessment-layout',
        { classId, subjectId },
      ),
    enabled: !!classId && !!subjectId,
    staleTime: 10 * 60_000,
  })

/** Add questions to a draft quiz. Older servers only had the AI route for this. */
export const addQuestions = async (examId: string, questions: NewQuestion[], sectionTitle?: string) => {
  try {
    return await post<{ message: string }>(`/staff/exam/${examId}/questions`, { questions, sectionTitle })
  } catch (e) {
    if ((e as { statusCode?: number }).statusCode !== 404) throw e
    return post<{ message: string }>('/staff/ai/save-questions', { target: 'exam', examId, questions, sectionTitle })
  }
}

/** Upload a picture (photo or diagram) for a question; gives back its web address. */
export async function uploadPicture(asset: { uri: string; fileName?: string | null; mimeType?: string | null }) {
  const form = new FormData()
  const type = asset.mimeType || 'image/jpeg'
  const name = asset.fileName || `picture.${type.split('/')[1] || 'jpg'}`
  form.append('file', { uri: asset.uri, name, type } as unknown as Blob)
  form.append('folder', 'exams')
  const r = await api.post('/upload', form, { headers: { 'Content-Type': 'multipart/form-data' }, timeout: 60_000 })
  return (r.data.data as { url: string }).url
}

/** Questions read from a Word file by the server (pictures already uploaded). */
export interface WordQuestions {
  sections: { title: string; instructions: string | null; questions: { text: string; options: string[]; answer: string; marks: number | null; images: string[] }[] }[]
  warnings: string[]
  equations: number
  skippedPictures: number
}
export async function readWordFile(file: { uri: string; name: string; mimeType?: string | null }) {
  const form = new FormData()
  form.append('file', { uri: file.uri, name: file.name, type: file.mimeType || 'application/vnd.openxmlformats-officedocument.wordprocessingml.document' } as unknown as Blob)
  const r = await api.post('/staff/question-tools/word-import', form, { headers: { 'Content-Type': 'multipart/form-data' }, timeout: 120_000 })
  return r.data.data as WordQuestions
}

export const updateQuiz = async (id: string, body: Record<string, unknown>) => (await api.patch(`/staff/exam/${id}`, body)).data
export const publishQuiz = (id: string) => post(`/staff/exam/${id}/publish`)
export const closeQuiz = (id: string) => post(`/staff/exam/${id}/close`)
export const deleteQuiz = async (id: string) => (await api.delete(`/staff/exam/${id}`)).data
export const setResults = async (id: string, publishResults: boolean) => (await api.patch(`/staff/exam/${id}/toggle-results`, { publishResults })).data

/** The quiz without one question (sections left empty are dropped), in the shape PATCH /staff/exam/:id expects. */
export function withoutQuestion(quiz: QuizDetail, questionId: string) {
  return {
    sections: quiz.sections
      .map((s) => ({ ...s, questions: s.questions.filter((q) => q.id !== questionId) }))
      .filter((s) => s.questions.length)
      .map((s, si) => ({
        id: s.id,
        title: s.title,
        instructions: s.instructions,
        type: s.type,
        orderIndex: si,
        answerAll: s.answerAll,
        maxQuestionsToAnswer: s.maxQuestionsToAnswer,
        questions: s.questions.map((q, qi) => ({
          id: q.id,
          text: q.text,
          explanation: q.explanation,
          questionType: q.questionType,
          allocatedScore: Number(q.allocatedScore),
          orderIndex: qi,
          // Keep option pictures: the server replaces the options with what's sent.
          options: q.options.map((o) => ({ text: o.text, isCorrect: o.isCorrect, orderIndex: o.orderIndex, imageUrl: o.imageUrl ?? null })),
        })),
      })),
  }
}

/** A short code students type to start; easy to read out (no 0/O or 1/I). */
export function makePasscode() {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'
  return Array.from({ length: 5 }, () => chars[Math.floor(Math.random() * chars.length)]).join('')
}

// ---------- curriculum ----------

export interface SchemeWeek {
  weekNumber: number
  topic: string
  subTopic?: string | null
  learningObjectives: string[]
  suggestedActivities: string[]
}
export interface Scheme {
  id: string
  classLevel: string
  subject: string
  term: number
  source: 'STARTER' | 'IMPORTED' | 'AI_GENERATED' | 'SCHOOL'
  isSchoolCopy: boolean
  weeks: SchemeWeek[]
}
export const SCHEME_SOURCE: Record<Scheme['source'], { label: string; tone: 'primary' | 'success' | 'warning' }> = {
  STARTER: { label: 'Starter scheme (NERDC)', tone: 'primary' },
  IMPORTED: { label: 'Official scheme', tone: 'success' },
  AI_GENERATED: { label: 'AI draft, check it', tone: 'warning' },
  SCHOOL: { label: 'Your school’s copy', tone: 'success' },
}

export const useLevels = () =>
  useQuery({ queryKey: ['curriculum', 'levels'], queryFn: () => get<{ classLevel: string }[]>('/staff/curriculum/levels'), staleTime: Infinity })
export const useCurriculumSubjects = (classLevel: string) =>
  useQuery({
    queryKey: ['curriculum', 'subjects', classLevel],
    queryFn: () => get<{ subject: string; termsWithScheme: number[] }[]>('/staff/curriculum/subjects', { classLevel }),
    enabled: !!classLevel,
    staleTime: 10 * 60_000,
  })
export const useScheme = (p: { classLevel: string; subject: string; term: number }) =>
  useQuery({
    queryKey: ['curriculum', 'scheme', p],
    queryFn: () => get<Scheme | null>('/staff/curriculum/scheme', p),
    enabled: !!p.classLevel && !!p.subject,
  })
export const generateScheme = (p: { classLevel: string; subject: string; term: number }) => post('/staff/curriculum/scheme/generate', p)

/** "JSS 1 A", "SS2 Gold", "Basic 8", "Primary 4" → the curriculum class level. */
export function classLevelOf(name?: string | null): string {
  const s = String(name ?? '').toUpperCase()
  let m = /\b(?:JSS?|JUNIOR)\s*-?\s*([1-3])\b/.exec(s)
  if (m) return `JSS ${m[1]}`
  m = /\b(?:SSS?|SENIOR)\s*-?\s*([1-3])\b/.exec(s)
  if (m) return `SSS ${m[1]}`
  m = /\b(?:PRIMARY|PRY|BASIC|GRADE)\s*-?\s*([1-9])\b/.exec(s)
  if (m) return Number(m[1]) <= 6 ? `Primary ${m[1]}` : `JSS ${Number(m[1]) - 6}`
  return ''
}

// ---------- AI questions ----------

export interface GenQuestion {
  type: 'OBJECTIVE' | 'THEORY'
  text: string
  options: string[]
  answer: string
  explanation?: string
  marks: number
}
export interface AiStatus {
  configured: boolean
  remainingToday: number
  /** What's left: the plan's free daily allowance, the school's AI packs, the teacher's own top-ups (older servers leave it out). */
  allowance?: { paused: boolean; freeIncluded: boolean; freeLeftToday: number; schoolLeft: number; mineLeft: number; total: number }
  teacherPack?: { key: string; name: string; price: number; uses: number; days: number } | null
}
export const useAiStatus = () => useQuery({ queryKey: ['ai', 'status'], queryFn: () => get<AiStatus>('/staff/ai/status'), staleTime: 60_000 })
/** A teacher's own AI top-up: returns the Paystack page to open. */
export const startAiTopUp = (packKey?: string) =>
  post<{ reference: string; authorizationUrl: string }>('/staff/ai/packs/pay', { packKey, callbackUrl: 'https://staff.schola.com.ng/dashboard/ai-question-gen' })
/** True when the API refused because there are no AI uses left (402 AI_CREDITS). */
export const isOutOfAi = (e: unknown) => (e as { statusCode?: number; data?: { data?: { code?: string } } } | null)?.data?.data?.code === 'AI_CREDITS'
export const generateQuestions = (b: { classLevel: string; subject: string; topic: string; difficulty: string; count: number; examStyle?: string; fresh?: boolean }) =>
  post<{ data: { questions: GenQuestion[] }; cached: boolean; remainingToday: number | null; canGenerateMore: boolean }>('/staff/ai/questions', { ...b, questionType: 'objective' })

// ---------- past questions ----------

export interface PastQuestion {
  id: string
  examBody: string
  examYear: number | null
  subject: string
  topic: string | null
  questionText: string
  options: Record<string, string>
  correctAnswer: string | null
  solution: string | null
  imageUrl: string | null
}
export const EXAM_LABEL: Record<string, string> = { WAEC: 'WAEC', NECO: 'NECO', BECE: 'BECE', JAMB_UTME: 'JAMB', POST_UTME: 'Post-UTME', OTHER: 'Other' }

export const usePastFacets = () =>
  useQuery({
    queryKey: ['past', 'facets'],
    queryFn: () => get<{ total: number; subjects: { examBody: string; subject: string; count: number }[]; years: number[] }>('/staff/past-questions/facets'),
    staleTime: 10 * 60_000,
  })
export const usePastQuestions = (p: { examBody: string; subject: string; topic: string; q: string; year: string; page: number }) =>
  useQuery({
    queryKey: ['past', 'search', p],
    queryFn: () =>
      get<{ questions: PastQuestion[]; pagination: { totalDocs: number; totalPages: number; hasNextPage: boolean } }>('/staff/past-questions', {
        examBody: p.examBody || undefined,
        subject: p.subject || undefined,
        topic: p.topic || undefined,
        q: p.q || undefined,
        yearFrom: p.year || undefined,
        yearTo: p.year || undefined,
        page: p.page,
        limit: 20,
      }),
    enabled: !!p.subject,
  })

/** A bank question as a quiz question. */
export function fromPast(q: PastQuestion): NewQuestion | null {
  const keys = Object.keys(q.options).sort()
  const options = keys.map((k) => q.options[k]).filter(Boolean)
  const answer = q.correctAnswer ? q.options[q.correctAnswer] : ''
  if (options.length < 2 || !answer) return null
  return { type: 'OBJECTIVE', text: q.questionText, options, answer, explanation: q.solution ?? undefined, marks: 1 }
}

export const usePastTopics = (examBody: string, subject: string) =>
  useQuery({
    queryKey: ['past', 'topics', examBody, subject],
    queryFn: () => get<{ topics: { topic: string; count: number }[] }>('/staff/past-questions/topics', { examBody: examBody || undefined, subject }),
    enabled: !!subject,
    staleTime: 10 * 60_000,
  })

// ---------- quiz results ----------

export interface QuizResults {
  exam: { id: string; title: string; type: string | null; status: ExamStatus; className: string; subject: string; outOf: number; passMark: number | null; resultsReleased: boolean }
  stats: { classSize: number; taken: number; average: number | null; averagePercent: number | null; highest: number | null; lowest: number | null; passed: number | null; needsMarking: number }
  taken: {
    attemptId: string
    studentId: string
    name: string
    regNumber: string | null
    score: number | null
    percent: number | null
    needsMarking: boolean
    passed: boolean | null
    submittedAt: string | null
    durationSec: number | null
  }[]
  notTaken: { studentId: string; name: string; regNumber: string | null }[]
}

export interface QuizAttemptReview {
  student: { name: string; regNumber: string | null }
  exam: { title: string; outOf: number }
  score: number | null
  percent: number | null
  needsMarking: boolean
  submittedAt: string | null
  correct: number
  questions: {
    number: number
    id: string
    text: string
    explanation: string | null
    marks: number
    objective: boolean
    options: { key: string; text: string; isCorrect: boolean; picked: boolean }[]
    answerText: string | null
    answered: boolean
    correct: boolean | null
    score: number | null
  }[]
}

/** Every student in the class: score, or not taken yet. */
export const useQuizResults = (id: string, enabled = true) =>
  useQuery({ queryKey: ['quiz', id, 'results'], queryFn: () => get<QuizResults>(`/staff/exam/${id}/results`), enabled: !!id && enabled })

/** One student's answers, marked. */
export const useQuizAttempt = (id: string, attemptId: string) =>
  useQuery({ queryKey: ['quiz', id, 'attempt', attemptId], queryFn: () => get<QuizAttemptReview>(`/staff/exam/${id}/results/${attemptId}`), enabled: !!id && !!attemptId })

// ---------- who sat it (make-ups and retakes) ----------

export type SitStatus = 'ABSENT' | 'WRITING' | 'WROTE'
export interface Sitting {
  exam: { id: string; title: string; status: ExamStatus; className: string; totalScore: number | string }
  summary: { students: number; wrote: number; writing: number; absent: number; makeups: number }
  students: {
    studentId: string
    fullname: string
    regNumber: string | null
    status: SitStatus
    score: number | string | null
    submittedAt: string | null
    offline?: boolean
    makeup: { kind: 'MAKEUP' | 'RETAKE'; reason: string | null; previousScore: number | string | null; grantedBy: string | null; at: string } | null
  }[]
}
export const useSitting = (id: string) => useQuery({ queryKey: ['quiz', id, 'sitting'], queryFn: () => get<Sitting>(`/staff/exam/${id}/sitting`), enabled: !!id })
export const allowMakeup = (id: string, b: { kind: 'MAKEUP' | 'RETAKE'; studentIds: string[]; reason?: string }) => post<Sitting>(`/staff/exam/${id}/makeups`, b)
export const cancelMakeup = async (id: string, studentId: string) => (await api.delete(`/staff/exam/${id}/makeups/${studentId}`)).data

// ---------- marking written answers ----------

export interface MarkingQuestion {
  id: string
  text: string
  explanation: string | null
  questionType: string
  allocatedScore: string | number
  orderIndex: number
  options: { id: string; text: string; isCorrect: boolean; orderIndex: number; imageUrl?: string | null }[]
  attachments?: { fileUrl: string; mimeType?: string | null }[]
}
export interface MarkingAnswer {
  id: string
  questionId: string
  answerText: string | null
  manualScore: string | number | null
  autoScore: string | number | null
  teacherRemark: string | null
  selectedOption?: { id: string; text: string } | null
  files?: { fileUrl: string; fileName?: string | null; mimeType?: string | null }[]
}
export interface MarkingAttempt {
  id: string
  objectiveScore?: string | number | null
  theoryScore?: string | number | null
  student: { id: string; fullname: string; regNumber: string | null }
  exam: { id: string; title: string; totalScore: string | number; sections: { id: string; title: string; orderIndex: number; questions: MarkingQuestion[] }[] }
  answers: MarkingAnswer[]
}
/** Questions the teacher marks by hand: anything that isn't multiple choice or true/false. */
export const isManual = (type: string) => type !== 'MULTIPLE_CHOICE' && type !== 'TRUE_FALSE'
export const useMarkingAttempt = (attemptId: string) =>
  useQuery({
    queryKey: ['quiz', 'marking', attemptId],
    queryFn: async () => (await get<{ attempt: MarkingAttempt }>(`/staff/exam/attempts/${attemptId}`)).attempt,
    enabled: !!attemptId,
  })
/** Save marks; answerId may be the question id for a question the student left blank. */
export const gradeAttempt = async (attemptId: string, grades: { answerId: string; score: number; remark?: string }[]) =>
  (await api.patch(`/staff/exam/attempts/${attemptId}/grade`, { grades })).data
