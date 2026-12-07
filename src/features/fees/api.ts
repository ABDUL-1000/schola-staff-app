import { useQuery } from '@tanstack/react-query'
import { get } from '@/core/api'
import type { Profile } from '@/features/profile/api'

/**
 * Student fees, same API as the staff web portal:
 *  - form teachers: their class's fee status (read only), /staff/finance/my-class-fees;
 *  - bursars: every student, record payments and change a student's fee, /staff/finance/*.
 */

/** Bursar: the BURSAR duty, or the older canManageFinance flag (same rule as the server). */
export const isBursar = (p: Profile | null | undefined) => !!p && (p.canManageFinance === true || (p.designations ?? []).includes('BURSAR'))

// ----- form teacher -----

export interface ClassFeeBill {
  id: string
  totalBilled: number | string
  totalPaid: number | string
  outstandingBalance?: number | string
  feeStructure?: { title?: string | null; dueDate?: string | null } | null
}
export interface ClassFeeRow {
  studentId: string
  fullname: string
  regNumber: string | null
  totalBilled: number
  totalPaid: number
  outstandingBalance: number
  status: 'PAID' | 'PARTIAL' | 'UNPAID' | 'OVERDUE' | string
  bills: ClassFeeBill[]
}
export interface ClassFees {
  className: string | null
  classId?: string
  classes?: { id: string; name: string }[]
  students: ClassFeeRow[]
}
export const useClassFees = (termId: string | null, classId: string | null) =>
  useQuery({
    queryKey: ['fees', 'class', termId, classId],
    queryFn: () => get<ClassFees>('/staff/finance/my-class-fees', { ...(termId ? { termId } : {}), ...(classId ? { classId } : {}) }),
    enabled: !!termId,
  })

// ----- bursar -----

export interface BalanceRow {
  studentId: string
  fullname: string
  regNumber: string | null
  className: string | null
  adjustments: number
  totalDue: number
  paid: number
  balance: number
  status: 'PAID' | 'PARTIAL' | 'OWING' | 'NO_BILL'
  overdue: boolean
}
export interface Balances {
  term: { id: string; name: string }
  summary: { students: number; totalDue: number; totalPaid: number; outstanding: number; paidCount: number; partialCount: number; owingCount: number; noBillCount: number; overdueCount: number }
  students: BalanceRow[]
  pagination: { page: number; totalPages: number; hasNextPage: boolean; hasPrevPage: boolean; total?: number }
}
export interface Statement {
  student: { id: string; fullname: string; regNumber: string | null; class: { id: string; name: string } | null }
  term: { id: string; name: string; session?: { name: string } | null }
  bills: { id: string; title: string; totalBilled: number | string; totalPaid: number | string; outstandingBalance: number | string }[]
  items: { id: string; billId: string; feeTitle: string; name: string; amount: number }[]
  payments: { id: string; amount: number | string; method: string; status: string; receiptNumber: string | null; reference: string | null; paidAt: string; recordedByName: string | null; feeTitle: string | null; canReverse: boolean }[]
  adjustments: { id: string; amount: number | string; reason: string; createdByName: string | null; createdAt: string; feeTitle: string | null }[]
  balance: BalanceRow | undefined
}

export const useFinanceClasses = (enabled: boolean) =>
  useQuery({ queryKey: ['fees', 'classes'], queryFn: () => get<{ id: string; name: string }[]>('/staff/finance/classes'), enabled, staleTime: 5 * 60_000 })

export const useBalances = (params: { termId: string | null; classId: string; status: string; search: string; page: number }, enabled: boolean) =>
  useQuery({
    queryKey: ['fees', 'balances', params],
    queryFn: () =>
      get<Balances>('/staff/finance/students', {
        ...(params.termId ? { termId: params.termId } : {}),
        ...(params.classId ? { classId: params.classId } : {}),
        ...(params.status ? { status: params.status } : {}),
        ...(params.search.trim().length >= 2 ? { search: params.search.trim() } : {}),
        page: params.page,
        limit: 50,
      }),
    enabled,
    placeholderData: (prev) => prev,
  })

export const useStatement = (studentId: string, termId: string | undefined) =>
  useQuery({ queryKey: ['fees', 'statement', studentId, termId], queryFn: () => get<Statement>(`/staff/finance/students/${studentId}`, termId ? { termId } : undefined) })

// ----- labels -----

export const STATUS: Record<string, { label: string; tone: 'success' | 'warning' | 'danger' | 'muted' }> = {
  PAID: { label: 'Paid', tone: 'success' },
  PARTIAL: { label: 'Part paid', tone: 'warning' },
  OWING: { label: 'Owing', tone: 'danger' },
  UNPAID: { label: 'Not paid', tone: 'danger' },
  OVERDUE: { label: 'Overdue', tone: 'danger' },
  NO_BILL: { label: 'No bill', tone: 'muted' },
}
export const statusOf = (s: string) => STATUS[s] ?? { label: s, tone: 'muted' as const }

export const STATUS_FILTERS = [
  { label: 'All students', value: '' },
  { label: 'Paid', value: 'PAID' },
  { label: 'Part paid', value: 'PARTIAL' },
  { label: 'Owing', value: 'OWING' },
  { label: 'Overdue', value: 'OVERDUE' },
  { label: 'No bill', value: 'NO_BILL' },
]

/** Offline methods a bursar can record (the server's manual payment methods). */
export const PAYMENT_METHODS = [
  { label: 'Cash', value: 'CASH' },
  { label: 'Bank transfer', value: 'BANK_TRANSFER' },
  { label: 'POS', value: 'POS' },
  { label: 'Bank draft', value: 'BANK_DRAFT' },
]
const OTHER_METHODS: Record<string, string> = { MANUAL_CASH: 'Cash', OFFLINE_BANK_TRANSFER: 'Bank transfer', MANUAL_WIRE: 'Wire', PAYSTACK: 'Paystack (online)', FLUTTERWAVE: 'Flutterwave (online)', MONNIFY: 'Monnify (online)' }
export const methodLabel = (m?: string) => PAYMENT_METHODS.find((p) => p.value === m)?.label || (m && OTHER_METHODS[m]) || m || '–'

/** ₦1,234 or ₦1,234.50 */
export const money = (v: number | string | null | undefined) => {
  const n = Number(v || 0)
  const [whole, frac] = Math.abs(n).toFixed(2).split('.')
  return `${n < 0 ? '−' : ''}₦${whole.replace(/\B(?=(\d{3})+(?!\d))/g, ',')}${frac === '00' ? '' : `.${frac}`}`
}
/** Typed amount → number (commas allowed). */
export const parseAmount = (s: string) => Number(s.replace(/,/g, '')) || 0
/** Keep digits and one dot, and group thousands while typing. */
export const formatAmountInput = (s: string) => {
  const clean = s.replace(/[^\d.]/g, '').replace(/(\..*)\./g, '$1')
  const [w, f] = clean.split('.')
  const grouped = (w || '').replace(/^0+(?=\d)/, '').replace(/\B(?=(\d{3})+(?!\d))/g, ',')
  return f !== undefined ? `${grouped}.${f.slice(0, 2)}` : grouped
}
