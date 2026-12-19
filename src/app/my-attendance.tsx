import { useState } from 'react'
import { Pressable, View } from 'react-native'
import { useQuery } from '@tanstack/react-query'
import { Ionicons } from '@expo/vector-icons'
import { errorText, get } from '@/core/api'
import { shortDate } from '@/core/date-field'
import { Badge, Card, Empty, Notice, Screen, Txt, useColors } from '@/core/ui'
import { radius, space } from '@/core/theme'

import { tr } from '@/core/i18n'
interface History {
  overview: { onTimeArrivals: number; lateArrivals: number; absentDays: number; excusedDays: number; totalLateFees: number; attendanceRate: number; month: number; year: number }
  records: { id: string; date: string; status: string; checkinTime: string | null; checkoutTime: string | null; lateMinutes: number; lateFee: number | string; remark?: string | null }[]
}

const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December']
const STATUS: Record<string, { label: string; tone: 'success' | 'warning' | 'danger' | 'muted' }> = {
  PRESENT: { label: 'On time', tone: 'success' },
  LATE: { label: 'Late', tone: 'warning' },
  ABSENT: { label: 'Absent', tone: 'danger' },
  EXCUSED: { label: 'Excused', tone: 'muted' },
}
const time = (iso: string | null) => (iso ? new Date(iso).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : '–')
const naira = (n: number) => `₦${Math.round(n).toString().replace(/\B(?=(\d{3})+(?!\d))/g, ',')}`

/** The staff member's own clock-in history, month by month. */
export default function MyAttendanceScreen() {
  const c = useColors()
  const now = new Date()
  const [ym, setYm] = useState({ month: now.getMonth() + 1, year: now.getFullYear() })
  const q = useQuery({ queryKey: ['attendance', 'mine', ym.month, ym.year], queryFn: () => get<History>('/staff/attendance/my-history', ym) })
  const isThisMonth = ym.month === now.getMonth() + 1 && ym.year === now.getFullYear()
  const move = (n: number) => {
    const d = new Date(ym.year, ym.month - 1 + n, 1)
    setYm({ month: d.getMonth() + 1, year: d.getFullYear() })
  }
  const o = q.data?.overview

  return (
    <Screen edges={['bottom']} refreshing={q.isRefetching} onRefresh={() => void q.refetch()}>
      <View style={{ flexDirection: 'row', alignItems: 'center' }}>
        <Pressable onPress={() => move(-1)} hitSlop={10} accessibilityLabel={tr('Previous month')} style={{ padding: space(2) }}>
          <Ionicons name="chevron-back" size={22} color={c.text} />
        </Pressable>
        <Txt variant="title" style={{ flex: 1, textAlign: 'center' }}>
          {MONTHS[ym.month - 1]} {ym.year}
        </Txt>
        <Pressable onPress={() => move(1)} disabled={isThisMonth} hitSlop={10} accessibilityLabel={tr('Next month')} style={{ padding: space(2), opacity: isThisMonth ? 0.3 : 1 }}>
          <Ionicons name="chevron-forward" size={22} color={c.text} />
        </Pressable>
      </View>

      {q.isError ? <Notice tone="danger" text={errorText(q.error, "Couldn't load your attendance")} /> : null}

      {o ? (
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space(2) }}>
          <Stat label={tr('Attendance')} value={`${Math.round(o.attendanceRate)}%`} />
          <Stat label={tr('On time')} value={String(o.onTimeArrivals)} />
          <Stat label={tr('Late')} value={String(o.lateArrivals)} />
          <Stat label={tr('Absent')} value={String(o.absentDays)} />
          {o.totalLateFees > 0 ? <Stat label={tr('Late fees')} value={naira(Number(o.totalLateFees))} /> : null}
        </View>
      ) : null}

      {q.isLoading ? (
        <Txt tone="muted">{tr('Loading…')}</Txt>
      ) : !q.data?.records.length ? (
        <Empty icon={<Ionicons name="time-outline" size={36} color={c.muted} />} title={tr('No records this month')} text={tr('Clock in on the Today tab each morning.')} />
      ) : (
        <Card style={{ padding: 0, gap: 0 }}>
          {q.data.records.map((r, i) => {
            const st = STATUS[r.status] ?? { label: r.status, tone: 'muted' as const }
            return (
              <View key={r.id} style={{ flexDirection: 'row', alignItems: 'center', gap: space(3), padding: space(3.5), borderTopWidth: i ? 1 : 0, borderTopColor: c.border }}>
                <View style={{ flex: 1 }}>
                  <Txt weight="medium">{shortDate(r.date)}</Txt>
                  <Txt variant="small" tone="muted">
                    {tr('In {{value}} · Out {{value2}}{{value3}}{{value4}}', { value: time(r.checkinTime), value2: time(r.checkoutTime), value3: r.lateMinutes > 0 ? tr('· {{lateMinutes}} min late', { lateMinutes: r.lateMinutes }) : '', value4: Number(r.lateFee) > 0 ? tr('· {{value}} fee', { value: naira(Number(r.lateFee)) }) : '' })}
                  </Txt>
                </View>
                <Badge label={st.label} tone={st.tone} />
              </View>
            )
          })}
        </Card>
      )}
    </Screen>
  )
}

function Stat({ label, value }: { label: string; value: string }) {
  const c = useColors()
  return (
    <View style={{ flexGrow: 1, minWidth: '30%', backgroundColor: c.card, borderRadius: radius.md, padding: space(3), alignItems: 'center' }}>
      <Txt variant="title" tone="primary">
        {value}
      </Txt>
      <Txt variant="small" tone="muted">
        {label}
      </Txt>
    </View>
  )
}
