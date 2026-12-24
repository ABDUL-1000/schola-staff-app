import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { api, get, post } from '@/core/api'

export interface FormClassInfo {
  id: string
  name: string
  access?: 'lead' | 'admin' | 'exam_officer'
  _count?: { students?: number }
}

export interface ClassStudent {
  id: string
  fullname: string
  regNumber?: string | null
  gender?: string | null
  status?: string | null
  profileImage?: string | null
  guardians?: { firstName?: string; lastName?: string; phone?: string }[]
}

export interface NewStudent {
  firstName: string
  middleName?: string
  lastName: string
  gender?: string
  dateOfBirth?: string
  regNumber?: string
  email?: string
  phone?: string
  guardians?: { firstName: string; lastName: string; phone: string; relationship: string; isPrimary: boolean }[]
}

export interface ImportSetup {
  class?: { id: string; name: string }
  regFormat: { saved: boolean; format: string; example: string }
}

export interface ImportResult {
  importedCount: number
  failedCount: number
  errors?: { row: number; error: string }[]
}

export const COLUMNS = ['regNumber', 'firstName', 'lastName', 'middleName', 'gender', 'dateOfBirth', 'guardianName', 'guardianPhone', 'guardianEmail'] as const
export type Column = (typeof COLUMNS)[number]
export type RowData = Partial<Record<Column, string>>

/** Same headings the web import understands, compared without spaces, dots, dashes and case. */
export const HEADER_ALIASES: Partial<Record<string, Column>> = {
  regnumber: 'regNumber', regno: 'regNumber', registrationnumber: 'regNumber', admissionnumber: 'regNumber', admissionno: 'regNumber', admno: 'regNumber',
  firstname: 'firstName', fname: 'firstName',
  lastname: 'lastName', surname: 'lastName',
  middlename: 'middleName', othername: 'middleName', othernames: 'middleName',
  gender: 'gender', sex: 'gender',
  dateofbirth: 'dateOfBirth', dob: 'dateOfBirth', birthdate: 'dateOfBirth',
  guardianname: 'guardianName', parentname: 'guardianName',
  guardianphone: 'guardianPhone', parentphone: 'guardianPhone',
  guardianemail: 'guardianEmail', parentemail: 'guardianEmail',
}
export const headerKey = (h: string) => HEADER_ALIASES[h.toLowerCase().replace(/[\s_.#/-]+/g, '')]

export function checkRow(data: RowData): string[] {
  const errors: string[] = []
  if (!data.firstName) errors.push('First name is missing')
  if (!data.lastName) errors.push('Last name is missing')
  const g = (data.gender || '').toLowerCase()
  if (!g) errors.push('Gender is missing')
  else if (!['m', 'male', 'boy', 'f', 'female', 'girl'].includes(g)) errors.push('Gender should be Male or Female')
  if (data.guardianEmail && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(data.guardianEmail)) errors.push('Parent email looks wrong')
  return errors
}

export interface Row {
  line: number
  data: RowData
  errors: string[]
}

export function markDuplicates(rows: Row[]): Row[] {
  const first = new Map<string, number>()
  return rows.map((r) => {
    const errors = r.errors.filter((e) => !e.startsWith('Same number as row'))
    const key = (r.data.regNumber || '').replace(/\s+/g, '').toUpperCase()
    if (key) {
      if (first.has(key)) errors.push(`Same number as row ${first.get(key)}`)
      else first.set(key, r.line)
    }
    return { ...r, errors }
  })
}

export const useFormClass = (classId: string) => useQuery({ queryKey: ['form-class', classId], queryFn: () => get<FormClassInfo>(`/staff/form-class/${classId}`), enabled: !!classId })

export const useClassStudents = (classId: string, search: string) =>
  useQuery({
    queryKey: ['form-class', classId, 'students', search],
    queryFn: () => get<ClassStudent[]>(`/staff/form-class/${classId}/students`, search ? { search } : undefined),
    enabled: !!classId,
  })

export const useImportSetup = (classId: string) => useQuery({ queryKey: ['form-class', classId, 'import-setup'], queryFn: () => get<ImportSetup>(`/staff/form-class/${classId}/import-setup`), enabled: !!classId })

export const addStudent = (classId: string, body: NewStudent) => post<{ tempPassword?: string; regNumber?: string; student?: { regNumber?: string } }>(`/staff/form-class/${classId}/students`, body)

/** Send good rows. If the server refuses some rows it may answer with an error that still lists them. */
export async function importStudents(classId: string, students: RowData[]): Promise<ImportResult> {
  try {
    return await post<ImportResult>(`/staff/form-class/${classId}/students/import`, { students })
  } catch (e) {
    const data = (e as { data?: { data?: ImportResult } }).data?.data
    if (data?.errors?.length) return { importedCount: data.importedCount ?? 0, failedCount: data.failedCount ?? data.errors.length, errors: data.errors }
    throw e
  }
}

/** Set (or remove, with null) a student's passport photo; upload it first with uploadPhoto. */
export function useSetStudentPhoto(classId: string) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async ({ studentId, profileImage }: { studentId: string; profileImage: string | null }) =>
      (await api.patch(`/staff/form-class/${classId}/students/${studentId}/photo`, { profileImage })).data.data as ClassStudent,
    onSuccess: () => qc.invalidateQueries({ queryKey: ['form-class', classId, 'students'] }),
  })
}
