import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { api, get } from '@/core/api'

/** School admins (staff with the ADMIN designation) set up class subjects, teachers and periods. */

export interface AdminClass {
  id: string
  name: string
  branchId: string
  branch?: { name: string } | null
  _count?: { students?: number }
  /** Subjects on the class, and which still have no teacher. */
  staffing?: { subjects: number; noTeacher: number; noTeacherSubjects?: string[] }
  /** This term's school fees: students paid in full and students owing. */
  fees?: { termName: string; feesSet: boolean; paidCount: number; owingCount: number; owing: number; paid: number } | null
}

export interface ClassSubject {
  assignmentId: string
  subjectId: string
  name: string
  teacher: { id: string; fullname: string } | null
  periods: number
}

export interface ClassSubjects {
  class: { id: string; name: string; branchId: string }
  subjects: ClassSubject[]
}

export type WeekDayKey = 'MONDAY' | 'TUESDAY' | 'WEDNESDAY' | 'THURSDAY' | 'FRIDAY' | 'SATURDAY' | 'SUNDAY'

export interface SlotOption {
  day: WeekDayKey
  periodId: string
  label: string
  startTime: string
  endTime: string
  kind: 'break' | 'free' | 'mine' | 'class' | 'teacher' | 'blocked'
  detail?: string | null
}

export interface TeachingSlots {
  days: { day: WeekDayKey; periods: SlotOption[] }[]
  counts: { mine: number; free: number }
}

export const slotKey = (s: { day: WeekDayKey; periodId: string }) => `${s.day}_${s.periodId}`
export const keyToSlot = (k: string) => {
  const [day, periodId] = k.split('_') as [WeekDayKey, string]
  return { day, periodId }
}

const keys = {
  classes: ['admin', 'classes'] as const,
  subjects: (classId: string) => ['admin', 'class-subjects', classId] as const,
  slots: (staffId: string, classId: string, subjectId: string) => ['admin', 'slots', staffId, classId, subjectId] as const,
}

export function useAdminClasses() {
  return useQuery({
    queryKey: keys.classes,
    queryFn: async () => (await get<{ classes: AdminClass[] }>('/staff/admin/classes', { page: 1, limit: 500 })).classes,
  })
}

export function useClassSubjects(classId: string) {
  return useQuery({
    queryKey: keys.subjects(classId),
    queryFn: () => get<ClassSubjects>(`/staff/admin/classes/${classId}/subjects`),
    enabled: !!classId,
  })
}

export function useBranchSubjects(branchId?: string) {
  return useQuery({
    queryKey: ['admin', 'subjects', branchId],
    queryFn: async () => (await get<{ subjects: { id: string; name: string }[] }>('/staff/admin/subjects', { branchId, page: 1, limit: 500 })).subjects,
    enabled: !!branchId,
  })
}

export function useBranchTeachers(branchId?: string) {
  return useQuery({
    queryKey: ['admin', 'teachers', branchId],
    queryFn: async () => (await get<{ staffs: { id: string; fullname: string }[] }>('/staff/admin/teachers', { branchId, page: 1, limit: 500 })).staffs,
    enabled: !!branchId,
  })
}

/** Save the class's whole subject list (subjects left out are removed from the class). */
export function useSaveClassSubjects(classId: string) {
  const qc = useQueryClient()
  return useMutation({
    /** replace: a subject's teacher changes from one teacher to another (one teacher per subject per class). */
    mutationFn: async ({ subjects, replace }: { subjects: { subjectId: string; staffId: string | null }[]; replace?: boolean }) =>
      (await api.put('/staff/admin/class-subjects', { classId, subjects, replace })).data as { message?: string },
    onSettled: () => {
      void qc.invalidateQueries({ queryKey: keys.subjects(classId) })
    },
  })
}

export function useTeachingSlots(staffId: string, classId: string, subjectId: string) {
  return useQuery({
    queryKey: keys.slots(staffId, classId, subjectId),
    queryFn: () => get<TeachingSlots>(`/staff/admin/teachers/${staffId}/teaching/slots`, { classId, subjectId }),
    enabled: !!staffId && !!classId && !!subjectId,
  })
}

export function useSaveSlots(staffId: string, classId: string) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async ({ assignmentId, slots }: { assignmentId: string; slots: { day: WeekDayKey; periodId: string }[] }) =>
      (await api.put(`/staff/admin/teachers/${staffId}/teaching/${assignmentId}/slots`, { slots })).data as { message?: string },
    onSettled: () => {
      void qc.invalidateQueries({ queryKey: ['admin', 'slots', staffId] })
      void qc.invalidateQueries({ queryKey: keys.subjects(classId) })
      void qc.invalidateQueries({ queryKey: ['timetable'] })
    },
  })
}
