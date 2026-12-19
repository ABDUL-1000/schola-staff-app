import { View } from 'react-native'
import { Stack, useLocalSearchParams } from 'expo-router'
import { Badge, Card, Empty, Loading, Screen, Txt, useColors } from '@/core/ui'
import { space } from '@/core/theme'
import { money, statusOf, useClassFees } from '@/features/fees/api'

import { tr } from '@/core/i18n'
/** Form teacher: one student's fee status (read only). */
export default function ClassStudentFeesScreen() {
  const { studentId, termId, classId } = useLocalSearchParams<{ studentId: string; termId: string; classId?: string }>()
  const c = useColors()
  const q = useClassFees(termId, classId || null)
  if (q.isLoading) return <Loading />
  const r = q.data?.students.find((s) => s.studentId === studentId)
  if (!r) return <Empty title={tr('Student not found')} text={tr('Go back and pull down to refresh.')} />
  const st = statusOf(r.status)

  return (
    <Screen edges={['bottom']} refreshing={q.isRefetching} onRefresh={() => void q.refetch()}>
      <Stack.Screen options={{ title: r.fullname }} />
      <Txt tone="muted">
        {[q.data?.className, r.regNumber].filter(Boolean).join(' · ')}
      </Txt>
      <Card>
        <View style={{ flexDirection: 'row' }}>
          {(
            [
              ['Billed', money(r.totalBilled), 'default'],
              ['Paid', money(r.totalPaid), 'success'],
              ['Owing', money(r.outstandingBalance), r.outstandingBalance > 0 ? 'danger' : 'default'],
            ] as const
          ).map(([label, value, tone]) => (
            <View key={label} style={{ flex: 1, alignItems: 'center' }}>
              <Txt variant="small" tone="muted">
                {label}
              </Txt>
              <Txt weight="semibold" tone={tone}>
                {value}
              </Txt>
            </View>
          ))}
        </View>
        <View style={{ alignItems: 'center' }}>
          <Badge label={st.label} tone={st.tone} />
        </View>
      </Card>

      <Card>
        <Txt weight="semibold">{tr('Bills this term')}</Txt>
        {r.bills.length === 0 ? (
          <Txt tone="muted">{tr('No fee is set for this student this term.')}</Txt>
        ) : (
          r.bills.map((b, i) => {
            const billed = Number(b.totalBilled)
            const paid = Number(b.totalPaid)
            return (
              <View key={b.id} style={{ flexDirection: 'row', gap: space(3), paddingVertical: space(2), borderTopWidth: i ? 1 : 0, borderTopColor: c.border }}>
                <View style={{ flex: 1 }}>
                  <Txt>{b.feeStructure?.title ?? 'School fees'}</Txt>
                  <Txt variant="small" tone="muted">
                    {tr('Paid {{value}} of {{value2}}', { value: money(paid), value2: money(billed) })}
                  </Txt>
                </View>
                <Txt weight="semibold" tone={billed - paid > 0 ? 'danger' : 'success'}>
                  {billed - paid > 0 ? money(billed - paid) : 'Paid'}
                </Txt>
              </View>
            )
          })
        )}
      </Card>
      <Txt variant="small" tone="muted">
        {tr('Payments are recorded by the bursar. Ask them if a payment is missing.')}
      </Txt>
    </Screen>
  )
}
