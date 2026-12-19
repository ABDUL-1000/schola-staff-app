import AsyncStorage from '@react-native-async-storage/async-storage'
import { get } from '@/core/api'
import type { APIError } from '@/core/api'

/** One class's register for a day. Shared by the register screen and the offline download. */
export type Status = 'PRESENT' | 'ABSENT' | 'LATE' | 'EXCUSED'
export interface Row {
  student: { id: string; fullname: string; regNumber: string | null }
  attendance: { status: Status } | null
}

/** yyyy-mm-dd in the phone's time zone. */
export const dayKey = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`

/** Where the class list is kept on the phone (cleared on sign-out). */
export const REGISTER_CACHE = 'schola.register.'

/** Fetch the register and keep the class list on the phone; offline, use the kept class list. */
export async function loadRegister(classId: string, date: string, period = 1): Promise<{ rows: Row[]; cached: boolean }> {
  const key = REGISTER_CACHE + classId
  try {
    const rows = await get<Row[]>(`/staff/attendance/class/${classId}/records`, { date, period })
    await AsyncStorage.setItem(key, JSON.stringify(rows.map((r) => ({ student: r.student, attendance: null })))).catch(() => undefined)
    return { rows, cached: false }
  } catch (e) {
    if ((e as APIError).statusCode === 0) {
      const raw = await AsyncStorage.getItem(key).catch(() => null)
      if (raw) return { rows: JSON.parse(raw) as Row[], cached: true }
    }
    throw e
  }
}
