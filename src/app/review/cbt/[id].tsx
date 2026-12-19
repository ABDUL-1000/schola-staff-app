import { View } from 'react-native'
import { Stack, useLocalSearchParams } from 'expo-router'
import { errorText } from '@/core/api'
import { Badge, Button, Card, Loading, Notice, Screen, Txt } from '@/core/ui'
import { space } from '@/core/theme'
import { CA_LABEL, KIND_LABEL, isManual, kindOf } from '@/features/teach/api'
import { QuestionView } from '@/features/teach/ui'
import { useReviewCbt } from '@/features/review/api'
import { DecisionPanel } from '@/features/review/decision'

import { tr } from '@/core/i18n'
const REVIEW_STATE = { PENDING: { label: 'Waiting', tone: 'warning' }, APPROVED: { label: 'Approved', tone: 'success' }, REJECTED: { label: 'Returned', tone: 'danger' } } as const

/** Exam officer: read a CBT test or exam with its answers, then approve or return it. */
export default function ReviewCbtScreen() {
  const { id } = useLocalSearchParams<{ id: string }>()
  const q = useReviewCbt(id)
  if (q.isLoading) return <Loading />
  if (q.isError || !q.data)
    return (
      <Screen edges={['bottom']}>
        <Notice tone="danger" text={errorText(q.error, "Couldn't load this exam")} />
        <Button title={tr('Try again')} variant="outline" onPress={() => void q.refetch()} />
      </Screen>
    )
  const x = q.data
  const st = REVIEW_STATE[x.reviewStatus] ?? REVIEW_STATE.PENDING
  const kind = kindOf(x.type)
  const sections = [...x.sections].sort((a, b) => a.orderIndex - b.orderIndex).map((s) => ({ ...s, questions: [...s.questions].sort((a, b) => a.orderIndex - b.orderIndex) }))
  // Questions are numbered straight through the exam.
  const starts = sections.map((_, si) => sections.slice(0, si).reduce((sum, s) => sum + s.questions.length, 0))
  return (
    <Screen edges={['bottom']} refreshing={q.isRefetching} onRefresh={() => void q.refetch()}>
      <Stack.Screen options={{ title: x.title }} />
      <Card>
        <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: space(2) }}>
          <View style={{ flex: 1 }}>
            <Txt variant="title">{x.title}</Txt>
            <Txt tone="muted">
              {[kind === 'TEST' && x.caSlot ? `${tr(KIND_LABEL[kind])} · ${tr(CA_LABEL[x.caSlot] ?? x.caSlot)}` : tr(KIND_LABEL[kind]), x.subject?.name, x.class?.name].filter(Boolean).join(' · ')}
            </Txt>
            <Txt variant="small" tone="muted">
              {tr('Set by {{name}}', { name: x.teacher?.fullname ?? '' })}
            </Txt>
          </View>
          <Badge label={tr(st.label)} tone={st.tone} />
        </View>
        <Txt variant="small" tone="muted">
          {[tr('{{n}} marks', { n: Number(x.totalScore) }), x.allocatedTime ? tr('{{m}} min', { m: x.allocatedTime }) : null].filter(Boolean).join(' · ')}
        </Txt>
        {x.instructions ? <Txt variant="small">{x.instructions}</Txt> : null}
      </Card>
      {!sections.length ? <Notice tone="warning" text={tr('This exam has no questions.')} /> : null}
      {sections.map((s, si) => (
        <Card key={s.id}>
          <Txt weight="semibold">{s.title}</Txt>
          {s.instructions ? (
            <Txt variant="small" tone="muted">
              {s.instructions}
            </Txt>
          ) : null}
          {s.questions.map((qq, qi) => (
            <QuestionView
              key={qq.id}
              n={starts[si] + qi + 1}
              meta={isManual(qq.questionType) ? tr('Theory · {{n}} marks', { n: Number(qq.allocatedScore) }) : tr('{{n}} marks', { n: Number(qq.allocatedScore) })}
              text={qq.text}
              options={qq.options.map((o) => o.text)}
              answer={qq.options.find((o) => o.isCorrect)?.text}
              explanation={qq.explanation}
              images={(qq.attachments ?? []).filter((a) => (a.mimeType ?? 'image/').startsWith('image/')).map((a) => a.fileUrl)}
              optionImages={qq.options.map((o) => o.imageUrl)}
            />
          ))}
        </Card>
      ))}
      <DecisionPanel kind="cbt" id={x.id} canDecide={x.status !== 'DRAFT' && x.reviewStatus === 'PENDING'} thread={x.reviewComments ?? []} />
    </Screen>
  )
}
