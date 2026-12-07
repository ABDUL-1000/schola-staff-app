import { useQuery } from '@tanstack/react-query'
import { api, get } from '@/core/api'

/** The staff member's pay: salary account (/staff/hr/bank-account) and payslips (/staff/hr/payroll). Same API as the staff web portal. */

export const BANK = '/staff/hr/bank-account'

export type PayStatus = 'PENDING' | 'HELD' | 'PROCESSING' | 'PAID' | 'FAILED'
export interface PayLine {
  name: string
  type: 'fixed' | 'percentage' | 'per_day'
  value: number
  days?: number
}
export interface Payslip {
  id: string
  month: number
  year: number
  baseAmount: number
  grossPay: number
  netPay: number
  allowances: PayLine[] | null
  deductions: PayLine[] | null
  bonuses: PayLine[] | null
  note: string | null
  holdReason: string | null
  status: PayStatus
  paidVia: 'WALLET' | 'MANUAL' | null
  paymentDate: string | null
  bank: { bankName: string; accountNumber: string; accountName: string } | null
}
export interface BankAccount {
  id: string
  bankName: string
  bankCode: string
  accountNumber: string
  accountName: string
  status: string
  addedBySchool: boolean
  remark: string | null
  reviewedAt: string | null
  createdAt: string
}
export interface MyAccount {
  current: BankAccount | null
  pending: BankAccount | null
  rejected: BankAccount | null
}

export const usePayslips = () =>
  useQuery({
    queryKey: ['pay', 'payslips'],
    queryFn: () => get<Payslip[]>('/staff/hr/payroll'),
    // While a salary is on its way, check again so "Paid" shows up.
    refetchInterval: (q) => (q.state.data?.some((p) => p.status === 'PROCESSING') ? 15_000 : false),
  })
export const useSalaryAccount = () => useQuery({ queryKey: ['pay', 'account'], queryFn: () => get<MyAccount>(BANK) })
export const useBanks = () => useQuery({ queryKey: ['pay', 'banks'], queryFn: () => get<{ banks: { name: string; code: string }[] }>(`${BANK}/banks`), staleTime: 60 * 60 * 1000 })
export const withdrawRequest = async () => (await api.delete(`${BANK}/request`)).data.data as MyAccount

/** To staff, a failed transfer is simply not paid yet (the school tries again). */
export const STATUS: Record<PayStatus, { label: string; tone: 'warning' | 'muted' | 'primary' | 'success' }> = {
  PENDING: { label: 'Not paid yet', tone: 'warning' },
  HELD: { label: 'Delayed', tone: 'muted' },
  PROCESSING: { label: 'On its way', tone: 'primary' },
  PAID: { label: 'Paid', tone: 'success' },
  FAILED: { label: 'Not paid yet', tone: 'warning' },
}

const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December']
export const monthName = (m: number) => MONTHS[m - 1] ?? ''
/** ₦1,234 or ₦1,234.50 (written by hand: Intl on Android can be limited). */
export const naira = (n: number) => {
  const neg = n < 0
  const [whole, frac] = Math.abs(n).toFixed(2).split('.')
  const grouped = whole.replace(/\B(?=(\d{3})+(?!\d))/g, ',')
  return `${neg ? '−' : ''}₦${grouped}${frac === '00' ? '' : `.${frac}`}`
}
const SHORT = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']
export const day = (iso: string | null) => {
  if (!iso) return ''
  const d = new Date(iso)
  return `${d.getDate()} ${SHORT[d.getMonth()]} ${d.getFullYear()}`
}
export const lineAmount = (l: PayLine, base: number) => (l.type === 'percentage' ? (base * l.value) / 100 : l.type === 'per_day' ? l.value * (l.days ?? 0) : l.value)
export const lineLabel = (l: PayLine) => (l.type === 'percentage' ? `${l.name} (${l.value}%)` : l.type === 'per_day' ? `${l.name} (${l.days ?? 0} days × ${naira(l.value)})` : l.name)

/** One line under a payslip in the list. */
export const payslipSummary = (p: Payslip) =>
  p.status === 'PAID'
    ? `Paid ${day(p.paymentDate)}${p.bank ? ` to ${p.bank.bankName} ${p.bank.accountNumber}` : ''}`
    : p.status === 'HELD'
      ? `Delayed${p.holdReason ? `: ${p.holdReason}` : ''}`
      : (p.note ?? '')

/** Plain-text payslip for the share sheet. */
export function payslipText(p: Payslip, staffName?: string) {
  const out = [`Payslip: ${monthName(p.month)} ${p.year}`]
  if (staffName) out.push(staffName)
  out.push('', 'EARNINGS', `Basic salary: ${naira(p.baseAmount)}`)
  for (const l of p.allowances ?? []) out.push(`${lineLabel(l)}: ${naira(lineAmount(l, p.baseAmount))}`)
  out.push(`Gross pay: ${naira(p.grossPay)}`)
  if (p.deductions?.length) {
    out.push('', 'DEDUCTIONS')
    for (const l of p.deductions) out.push(`${lineLabel(l)}: −${naira(lineAmount(l, p.baseAmount))}`)
  }
  if (p.bonuses?.length) {
    out.push('', 'BONUSES THIS MONTH')
    for (const l of p.bonuses) out.push(`${lineLabel(l)}: +${naira(lineAmount(l, p.baseAmount))}`)
  }
  out.push('', `NET PAY: ${naira(p.netPay)}`, `Status: ${STATUS[p.status].label}`)
  if (p.status === 'PAID') out.push(`Paid ${day(p.paymentDate)}${p.bank ? ` to ${p.bank.accountName}, ${p.bank.bankName} ${p.bank.accountNumber}` : ''}`)
  if (p.note) out.push(`Note from your school: ${p.note}`)
  return out.join('\n')
}
