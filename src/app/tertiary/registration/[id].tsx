import { useState } from 'react'
import { Alert, View } from 'react-native'
import { Stack, router, useLocalSearchParams } from 'expo-router'
import { Ionicons } from '@expo/vector-icons'
import { errorText } from '@/core/api'
import { confirm } from '@/core/confirm'
import { shortDate } from '@/core/date-field'
import { NoteDialog } from '@/core/note-dialog'
import { Badge, Button, Card, Loading, Notice, Screen, Txt, useColors } from '@/core/ui'
import { space } from '@/core/theme'
import { REG_STATUS, levelLabel, useRegistration, useTertiaryAction } from '@/features/tertiary/api'

import { tr } from '@/core/i18n'
/** One student's course registration: approve, send back with a note, or reopen. */
export default function RegistrationScreen() {
  const { id } = useLocalSearchParams<{ id: string }>()
  const c = useColors()
  const q = useRegistration(id)
  const review = useTertiaryAction<{ action: 'approve' | 'reject' | 'reopen'; note?: string }>('post', () => `/registrations/${id}/review`)
  const [sendBack, setSendBack] = useState(false)

  const act = async (action: 'approve' | 'reject' | 'reopen', note?: string) => {
    try {
      await review.mutateAsync({ action, note })
      setSendBack(false)
      const done = { approve: 'Registration approved', reject: 'Sent back to the student', reopen: 'Reopened for changes' }[action]
      Alert.alert(done, action === 'reject' ? tr('They can change their courses and submit again.') : undefined, [{ text: 'OK', onPress: () => router.back() }])
    } catch (e) {
      Alert.alert(tr('Something went wrong'), errorText(e))
    }
  }

  if (q.isLoading) return <Loading />
  if (q.isError || !q.data)
    return (
      <Screen edges={['bottom']}>
        <Notice tone="danger" text={errorText(q.error, "Couldn't load this registration")} />
        <Button title={tr('Try again')} variant="outline" onPress={() => void q.refetch()} />
      </Screen>
    )
  const { student, registration: r, limits, problems } = q.data
  const st = REG_STATUS[r.status]
  const outOfRange = r.totalUnits < limits.minPerSemester || r.totalUnits > limits.maxPerSemester

  return (
    <Screen edges={['bottom']} refreshing={q.isRefetching} onRefresh={() => void q.refetch()}>
      <Stack.Screen options={{ title: student.name }} />
      <Card>
        <Txt variant="title">{student.name}</Txt>
        <Txt tone="muted">
          {student.matricNumber} · {levelLabel(student.level)}
        </Txt>
        <Txt variant="small" tone="muted">
          {student.programme} · {q.data.semester}
        </Txt>
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: space(1) }}>
          <Badge label={st.label} tone={st.tone} />
          <Txt variant="small" tone={outOfRange ? 'danger' : 'muted'}>
            {tr('{{totalUnits}} units (allowed {{minPerSemester}}–{{maxPerSemester}})', { totalUnits: r.totalUnits, minPerSemester: limits.minPerSemester, maxPerSemester: limits.maxPerSemester })}
          </Txt>
        </View>
        {r.submittedAt ? (
          <Txt variant="small" tone="muted">
            {tr('Submitted {{value}}', { value: shortDate(r.submittedAt) })}
          </Txt>
        ) : null}
      </Card>

      {problems.length ? (
        <Card style={{ borderWidth: 1, borderColor: c.danger }}>
          <Txt weight="semibold" tone="danger">
            {tr('Check before approving')}
          </Txt>
          {problems.map((p) => (
            <View key={p} style={{ flexDirection: 'row', gap: space(2) }}>
              <Ionicons name="alert-circle" size={16} color={c.danger} style={{ marginTop: 2 }} />
              <Txt variant="small" tone="danger" style={{ flex: 1 }}>
                {p}
              </Txt>
            </View>
          ))}
        </Card>
      ) : null}

      <Card style={{ padding: 0, gap: 0, overflow: 'hidden' }}>
        <Txt weight="semibold" style={{ padding: space(4), paddingBottom: space(2) }}>
          {tr('Courses ({{length}})', { length: r.courses.length })}
        </Txt>
        {r.courses.map((co) => (
          <View key={co.courseId} style={{ flexDirection: 'row', alignItems: 'center', gap: space(3), paddingHorizontal: space(4), paddingVertical: space(2.5), borderTopWidth: 1, borderTopColor: c.border }}>
            <Txt weight="semibold" style={{ width: 76 }}>
              {co.code}
            </Txt>
            <View style={{ flex: 1 }}>
              <Txt variant="small" numberOfLines={2}>
                {co.title}
              </Txt>
              {co.isCarryover ? (
                <Txt variant="small" tone="warning">
                  {tr('Carry-over')}
                </Txt>
              ) : null}
            </View>
            <Txt variant="small" tone="muted">
              {co.creditUnits}u
            </Txt>
          </View>
        ))}
      </Card>

      {r.reviewNote ? (
        <Txt variant="small" tone="muted">
          {tr('Note{{value}}: {{reviewNote}}', { value: r.reviewedBy ? tr('from {{reviewedBy}}', { reviewedBy: r.reviewedBy }) : '', reviewNote: r.reviewNote })}
        </Txt>
      ) : null}

      {r.status === 'SUBMITTED' ? (
        <View style={{ flexDirection: 'row', gap: space(2) }}>
          <Button title={tr('Send back')} variant="outline" disabled={review.isPending} onPress={() => setSendBack(true)} style={{ flex: 1 }} />
          <Button title={tr('Approve')} loading={review.isPending} onPress={() => void act('approve')} style={{ flex: 1 }} />
        </View>
      ) : null}
      {r.status === 'APPROVED' ? (
        <Button
          title={tr('Reopen for changes')}
          variant="outline"
          loading={review.isPending}
          onPress={() =>
            void confirm(tr('Reopen this registration?'), tr('The student can change their courses and submit again.'), tr('Reopen'), false).then((ok) => {
              if (ok) void act('reopen')
            })
          }
        />
      ) : null}

      <NoteDialog
        open={sendBack}
        title={tr('Send back to the student')}
        message={tr('Tell them what to change.')}
        placeholder={tr('e.g. Add GST 112, it\'s compulsory')}
        confirmText={tr('Send back')}
        loading={review.isPending}
        onClose={() => setSendBack(false)}
        onSubmit={(n) => void act('reject', n)}
      />
    </Screen>
  )
}
