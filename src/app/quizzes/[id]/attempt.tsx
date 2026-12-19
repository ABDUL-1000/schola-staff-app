import { View } from 'react-native'
import { Stack, router, useLocalSearchParams } from 'expo-router'
import { Ionicons } from '@expo/vector-icons'
import { errorText } from '@/core/api'
import { Badge, Button, Card, Loading, Notice, Screen, Txt, useColors } from '@/core/ui'
import { radius, space } from '@/core/theme'
import { useQuizAttempt } from '@/features/teach/api'

import { tr } from '@/core/i18n'
const fmt = (n: number | null) => (n == null ? '—' : String(Math.round(n * 10) / 10))

/** One student's answers: what they picked, the right answer, and marks. */
export default function QuizAttemptScreen() {
  const { id, attemptId } = useLocalSearchParams<{ id: string; attemptId: string }>()
  const c = useColors()
  const a = useQuizAttempt(id, attemptId)

  if (a.isLoading) return <Loading />
  if (a.isError || !a.data)
    return (
      <Screen edges={['bottom']}>
        <Notice tone="danger" text={errorText(a.error, "Couldn't load these answers")} />
        <Button title={tr('Try again')} variant="outline" onPress={() => void a.refetch()} />
      </Screen>
    )

  const d = a.data
  const objective = d.questions.filter((q) => q.objective).length
  return (
    <Screen edges={['bottom']} refreshing={a.isRefetching} onRefresh={() => void a.refetch()}>
      <Stack.Screen options={{ title: d.student.name }} />
      <Card>
        <Txt variant="title">{d.student.name}</Txt>
        <Txt tone="muted">{[d.student.regNumber, d.exam.title].filter(Boolean).join(' · ')}</Txt>
        <View style={{ flexDirection: 'row', gap: space(4), marginTop: space(2) }}>
          <View>
            <Txt variant="small" tone="muted">
              {tr('Score')}
            </Txt>
            <Txt weight="semibold">
              {fmt(d.score)} / {fmt(d.exam.outOf)} {d.percent != null ? `(${d.percent}%)` : ''}
            </Txt>
          </View>
          {objective ? (
            <View>
              <Txt variant="small" tone="muted">
                {tr('Correct')}
              </Txt>
              <Txt weight="semibold">
                {d.correct} / {objective}
              </Txt>
            </View>
          ) : null}
        </View>
        {d.needsMarking ? <Notice tone="warning" text={tr('Written answers still need marking.')} /> : null}
        {d.questions.length > objective ? (
          <Button
            title={d.needsMarking ? tr('Mark written answers') : tr('Change marks')}
            variant={d.needsMarking ? 'primary' : 'outline'}
            onPress={() => router.push({ pathname: '/quizzes/[id]/mark', params: { id, attemptId } })}
          />
        ) : null}
      </Card>

      {d.questions.map((q) => {
        const status = !q.answered ? { label: 'Skipped', tone: 'muted' as const } : q.correct === true ? { label: 'Correct', tone: 'success' as const } : q.correct === false ? { label: 'Wrong', tone: 'danger' as const } : { label: 'To mark', tone: 'warning' as const }
        return (
          <Card key={q.id}>
            <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: space(2) }}>
              <Txt weight="semibold" style={{ flex: 1 }}>
                {q.number}. {q.text}
              </Txt>
              <Badge label={status.label} tone={status.tone} />
            </View>
            {q.objective ? (
              <View style={{ gap: space(1.5) }}>
                {q.options.map((o) => {
                  const bg = o.isCorrect ? c.successSoft : o.picked ? c.dangerSoft : 'transparent'
                  const border = o.isCorrect ? c.success : o.picked ? c.danger : c.border
                  return (
                    <View key={o.key} style={{ flexDirection: 'row', alignItems: 'center', gap: space(2), padding: space(2), borderRadius: radius.md, borderWidth: 1, borderColor: border, backgroundColor: bg }}>
                      <Txt weight="semibold">{o.key}.</Txt>
                      <Txt style={{ flex: 1 }}>{o.text}</Txt>
                      {o.isCorrect ? <Ionicons name="checkmark-circle" size={18} color={c.success} /> : o.picked ? <Ionicons name="close-circle" size={18} color={c.danger} /> : null}
                    </View>
                  )
                })}
              </View>
            ) : (
              <View style={{ padding: space(2), borderRadius: radius.md, borderWidth: 1, borderColor: c.border }}>
                <Txt tone={q.answerText ? 'default' : 'muted'}>{q.answerText || 'No answer'}</Txt>
              </View>
            )}
            <Txt variant="small" tone="muted">
              {tr('Marks: {{value}} / {{value2}}', { value: fmt(q.score ?? (q.objective || !q.answered ? (q.correct ? q.marks : 0) : null)), value2: fmt(q.marks) })}
            </Txt>
            {q.explanation ? (
              <Txt variant="small" tone="muted">
                {q.explanation}
              </Txt>
            ) : null}
          </Card>
        )
      })}
    </Screen>
  )
}
