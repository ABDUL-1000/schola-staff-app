import { View } from 'react-native'
import { router } from 'expo-router'
import { useQuery } from '@tanstack/react-query'
import { Ionicons } from '@expo/vector-icons'
import { errorText, get } from '@/core/api'
import { shortDate } from '@/core/date-field'
import { Badge, Button, Card, Empty, Notice, Screen, Txt, useColors } from '@/core/ui'
import { space } from '@/core/theme'
import { LEAVE_TYPES } from '@/features/leave'
import type { LeaveRequest } from '@/features/leave'

import { tr } from '@/core/i18n'
const STATUS = { PENDING: { label: 'Waiting', tone: 'warning' }, APPROVED: { label: 'Approved', tone: 'success' }, REJECTED: { label: 'Declined', tone: 'danger' } } as const
const days = (a: string, b: string) => Math.round((new Date(b).getTime() - new Date(a).getTime()) / 86_400_000) + 1

/** The staff member's leave requests, newest first. */
export default function LeaveScreen() {
  const c = useColors()
  const q = useQuery({ queryKey: ['leave'], queryFn: () => get<LeaveRequest[]>('/staff/hr/leave-requests') })

  return (
    <Screen edges={['bottom']} refreshing={q.isRefetching} onRefresh={() => void q.refetch()}>
      <Button title={tr('Request leave')} icon={<Ionicons name="add" size={20} color={c.white} />} onPress={() => router.push('/leave/new')} />
      {q.isLoading ? (
        <Txt tone="muted">{tr('Loading…')}</Txt>
      ) : q.isError ? (
        <Notice tone="danger" text={errorText(q.error, "Couldn't load your leave requests")} />
      ) : !q.data?.length ? (
        <Empty icon={<Ionicons name="airplane-outline" size={36} color={c.muted} />} title={tr('No leave requests')} text={tr('Requests you send to the school show here with their status.')} />
      ) : (
        q.data.map((l) => {
          const st = STATUS[l.status as keyof typeof STATUS] ?? { label: l.status, tone: 'muted' as const }
          return (
            <Card key={l.id}>
              <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: space(2) }}>
                <View style={{ flex: 1 }}>
                  <Txt weight="semibold">{LEAVE_TYPES.find((t) => t.value === l.leaveType)?.label ?? l.leaveType}</Txt>
                  <Txt variant="small" tone="muted">
                    {tr('{{value}} – {{value2}} · {{value3}} day{{value4}}', { value: shortDate(l.startDate), value2: shortDate(l.endDate), value3: days(l.startDate, l.endDate), value4: days(l.startDate, l.endDate) === 1 ? '' : 's' })}
                  </Txt>
                </View>
                <Badge label={st.label} tone={st.tone} />
              </View>
              <Txt>{l.reason}</Txt>
              {l.reviewRemark ? (
                <Txt variant="small" tone="muted">
                  {tr('School: {{reviewRemark}}', { reviewRemark: l.reviewRemark })}
                </Txt>
              ) : null}
            </Card>
          )
        })
      )}
    </Screen>
  )
}
