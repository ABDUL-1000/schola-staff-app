/** Leave requests (/staff/hr/leave-requests). */

export interface LeaveRequest {
  id: string
  leaveType: string
  startDate: string
  endDate: string
  reason: string
  status: 'PENDING' | 'APPROVED' | 'REJECTED' | string
  reviewRemark: string | null
}
export const LEAVE_TYPES = [
  { label: 'Annual leave', value: 'ANNUAL' },
  { label: 'Sick leave', value: 'SICK' },
  { label: 'Maternity leave', value: 'MATERNITY' },
  { label: 'Casual leave', value: 'CASUAL' },
  { label: 'Other', value: 'OTHER' },
]
