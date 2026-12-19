import { Linking, View } from 'react-native'
import { Stack, useLocalSearchParams } from 'expo-router'
import { Ionicons } from '@expo/vector-icons'
import { errorText } from '@/core/api'
import { Badge, Button, Card, Loading, Notice, Screen, Txt, useColors } from '@/core/ui'
import { space } from '@/core/theme'
import { PAPER_STATE, PAPER_TYPE_LABEL, marksTotal, questionCount } from '@/features/papers/api'
import { PaperView } from '@/features/papers/ui'
import { useReviewPaper } from '@/features/review/api'
import { DecisionPanel } from '@/features/review/decision'

import { tr } from '@/core/i18n'

/** Exam officer: read a submitted question paper, then approve or return it. */
export default function ReviewPaperScreen() {
  const { id } = useLocalSearchParams<{ id: string }>()
  const c = useColors()
  const q = useReviewPaper(id)
  if (q.isLoading) return <Loading />
  if (q.isError || !q.data)
    return (
      <Screen edges={['bottom']}>
        <Notice tone="danger" text={errorText(q.error, "Couldn't load this paper")} />
        <Button title={tr('Try again')} variant="outline" onPress={() => void q.refetch()} />
      </Screen>
    )
  const p = q.data
  const st = PAPER_STATE[p.status]
  const sections = p.sections ?? []
  return (
    <Screen edges={['bottom']} refreshing={q.isRefetching} onRefresh={() => void q.refetch()}>
      <Stack.Screen options={{ title: p.title }} />
      <Card>
        <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: space(2) }}>
          <View style={{ flex: 1 }}>
            <Txt variant="title">{p.title}</Txt>
            <Txt tone="muted">{[tr(PAPER_TYPE_LABEL[p.type] ?? p.type), p.subject?.name, p.class?.name].filter(Boolean).join(' · ')}</Txt>
            <Txt variant="small" tone="muted">
              {tr('Set by {{name}}', { name: p.teacher?.fullname ?? '' })}
            </Txt>
          </View>
          <Badge label={tr(st.label)} tone={st.tone} />
        </View>
        <Txt variant="small" tone="muted">
          {[
            tr('{{n}} questions', { n: questionCount(sections) }),
            tr('{{n}} marks', { n: p.totalMarks != null ? Number(p.totalMarks) : marksTotal(sections) }),
            p.durationMinutes ? tr('{{m}} min', { m: p.durationMinutes }) : null,
            p.term ? `${p.term.name}${p.term.session ? ` ${p.term.session.name}` : ''}` : null,
          ]
            .filter(Boolean)
            .join(' · ')}
        </Txt>
        {p.instructions ? <Txt variant="small">{p.instructions}</Txt> : null}
      </Card>
      {p.attachmentUrl ? (
        <Card onPress={() => void Linking.openURL(p.attachmentUrl!)}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: space(3) }}>
            <Ionicons name="attach-outline" size={20} color={c.primary} />
            <Txt tone="primary" style={{ flex: 1 }} numberOfLines={1}>
              {p.attachmentName || tr('Attached paper')}
            </Txt>
          </View>
        </Card>
      ) : null}
      <PaperView sections={sections} />
      <DecisionPanel kind="papers" id={p.id} canDecide={p.status === 'SUBMITTED'} thread={p.comments ?? []} />
    </Screen>
  )
}
