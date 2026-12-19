import { View } from 'react-native'
import { router, useLocalSearchParams } from 'expo-router'
import { Ionicons } from '@expo/vector-icons'
import { errorText } from '@/core/api'
import { Badge, Button, Card, Empty, Loading, Notice, Screen, Txt, useColors } from '@/core/ui'
import { radius, space } from '@/core/theme'
import { useQuizResults } from '@/features/teach/api'

import { tr } from '@/core/i18n'
const fmt = (n: number | null) => (n == null ? '—' : String(Math.round(n * 10) / 10))
const mins = (s: number | null) => (s == null ? null : s < 60 ? `${s}s` : `${Math.round(s / 60)} min`)

/** Who took the quiz and what they scored, best first; then who hasn't taken it. */
export default function QuizResultsScreen() {
  const { id } = useLocalSearchParams<{ id: string }>()
  const c = useColors()
  const r = useQuizResults(id)

  if (r.isLoading) return <Loading />
  if (r.isError || !r.data)
    return (
      <Screen edges={['bottom']}>
        <Notice tone="danger" text={errorText(r.error, "Couldn't load the results")} />
        <Button title={tr('Try again')} variant="outline" onPress={() => void r.refetch()} />
      </Screen>
    )

  const { exam, stats, taken, notTaken } = r.data
  const tone = (p: number | null) => (p == null ? 'muted' : p >= 70 ? 'success' : p >= 50 ? 'warning' : 'danger') as 'muted' | 'success' | 'warning' | 'danger'

  return (
    <Screen edges={['bottom']} refreshing={r.isRefetching} onRefresh={() => void r.refetch()}>
      <Card>
        <Txt variant="title">{exam.title}</Txt>
        <Txt tone="muted">
          {tr('{{subject}} · {{className}} · out of {{value}}', { subject: exam.subject, className: exam.className, value: fmt(exam.outOf) })}
        </Txt>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space(3), marginTop: space(2) }}>
          <Stat label={tr('Taken')} value={`${stats.taken} / ${stats.classSize}`} />
          <Stat label={tr('Average')} value={stats.average == null ? '—' : `${fmt(stats.average)} (${stats.averagePercent ?? 0}%)`} />
          <Stat label={tr('Highest')} value={fmt(stats.highest)} />
          <Stat label={tr('Lowest')} value={fmt(stats.lowest)} />
          {stats.passed != null ? <Stat label={tr('Passed')} value={`${stats.passed} / ${stats.taken}`} /> : null}
        </View>
        {stats.needsMarking ? <Notice tone="warning" text={tr('{{needsMarking}} still need written answers marked. Tap a student marked “To mark”.', { needsMarking: stats.needsMarking })} /> : null}
        {!exam.resultsReleased ? <Notice tone="primary" text={tr('Students can\'t see their scores yet. Release results when you\'re ready.')} /> : null}
      </Card>

      <Txt variant="title">{tr('Scores ({{length}})', { length: taken.length })}</Txt>
      {!taken.length ? <Empty title={tr('No one has taken it yet')} text={tr('Scores appear here as students finish.')} icon={<Ionicons name="hourglass-outline" size={28} color={c.muted} />} /> : null}
      {taken.map((t, i) => (
        <Card key={t.attemptId} onPress={() => router.push({ pathname: t.needsMarking ? '/quizzes/[id]/mark' : '/quizzes/[id]/attempt', params: { id, attemptId: t.attemptId } })}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: space(3) }}>
            <View style={{ width: 32, height: 32, borderRadius: radius.md, backgroundColor: c.primarySoft, alignItems: 'center', justifyContent: 'center' }}>
              <Txt variant="small" weight="semibold" tone="primary">
                {i + 1}
              </Txt>
            </View>
            <View style={{ flex: 1 }}>
              <Txt weight="semibold" numberOfLines={1}>
                {t.name}
              </Txt>
              <Txt variant="small" tone="muted" numberOfLines={1}>
                {[t.regNumber, mins(t.durationSec)].filter(Boolean).join(' · ')}
              </Txt>
            </View>
            <View style={{ alignItems: 'flex-end' }}>
              <Txt weight="semibold" tone={tone(t.percent)}>
                {fmt(t.score)} / {fmt(exam.outOf)}
              </Txt>
              {t.needsMarking ? <Badge label={tr('To mark')} tone="warning" /> : <Txt variant="small" tone="muted">{t.percent ?? 0}%</Txt>}
            </View>
            <Ionicons name="chevron-forward" size={16} color={c.muted} />
          </View>
        </Card>
      ))}

      {notTaken.length ? (
        <>
          <Txt variant="title">{tr('Not taken ({{length}})', { length: notTaken.length })}</Txt>
          <Card>
            {notTaken.map((s) => (
              <View key={s.studentId} style={{ flexDirection: 'row', justifyContent: 'space-between', gap: space(2), paddingVertical: 2 }}>
                <Txt numberOfLines={1} style={{ flex: 1 }}>
                  {s.name}
                </Txt>
                {s.regNumber ? (
                  <Txt variant="small" tone="muted">
                    {s.regNumber}
                  </Txt>
                ) : null}
              </View>
            ))}
          </Card>
        </>
      ) : null}
    </Screen>
  )
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <View style={{ minWidth: 70 }}>
      <Txt variant="small" tone="muted">
        {label}
      </Txt>
      <Txt weight="semibold">{value}</Txt>
    </View>
  )
}
