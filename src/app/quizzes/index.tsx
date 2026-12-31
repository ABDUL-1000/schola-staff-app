import { useState } from 'react'
import { View } from 'react-native'
import { router } from 'expo-router'
import { Ionicons } from '@expo/vector-icons'
import { errorText } from '@/core/api'
import { Badge, Button, Card, Empty, Notice, Screen, Txt, useColors } from '@/core/ui'
import { space } from '@/core/theme'
import { CA_LABEL, KIND_LABEL, kindOf, quizState, useMyQuizzes, type ExamKind } from '@/features/teach/api'
import { PeriodField, usePeriod } from '@/features/period'
import { Chips } from '@/features/teach/ui'

import { tr } from '@/core/i18n'
type Filter = 'ALL' | ExamKind
const FILTERS: Filter[] = ['ALL', 'TEST', 'FINAL', 'QUIZ']
const FILTER_LABEL: Record<Filter, string> = { ALL: 'All', TEST: 'Tests', FINAL: 'Exams', QUIZ: 'Quizzes' }
const KIND_ICON = { QUIZ: 'game-controller-outline', TEST: 'clipboard-outline', FINAL: 'ribbon-outline' } as const

/** The teacher's CBT: tests and exams that count towards results, and practice quizzes. */
export default function QuizzesScreen() {
  const c = useColors()
  const period = usePeriod()
  const q = useMyQuizzes(period.params, period.ready)
  const [filter, setFilter] = useState<Filter>('ALL')
  const all = q.data?.exams ?? []
  const shown = filter === 'ALL' ? all : all.filter((x) => kindOf(x.type) === filter)
  return (
    <Screen edges={['bottom']} refreshing={q.isRefetching} onRefresh={() => void q.refetch()}>
      <Txt tone="muted">{tr('Set CBT tests and exams that count towards results (the exam officer approves them first), or practice quizzes students take straight away.')}</Txt>
      <Button title={tr('New test, exam or quiz')} icon={<Ionicons name="add" size={18} color={c.white} />} onPress={() => router.push('/quizzes/new')} />
      <View style={{ flexDirection: 'row', gap: space(2) }}>
        <Button title={tr('Question papers')} variant="outline" style={{ flex: 1 }} icon={<Ionicons name="document-text-outline" size={16} color={c.text} />} onPress={() => router.push('/papers')} />
        <Button title={tr('Past questions')} variant="outline" style={{ flex: 1 }} icon={<Ionicons name="school-outline" size={16} color={c.text} />} onPress={() => router.push('/past-questions')} />
      </View>
      <PeriodField period={period} />
      <Chips options={FILTERS} value={filter} onChange={setFilter} label={(f) => tr(FILTER_LABEL[f])} />

      {q.isLoading || !period.ready ? (
        <Txt tone="muted">{tr('Loading…')}</Txt>
      ) : q.isError ? (
        <>
          <Notice tone="danger" text={errorText(q.error, "Couldn't load your CBT")} />
          <Button title={tr('Try again')} variant="outline" onPress={() => void q.refetch()} />
        </>
      ) : !shown.length ? (
        <Empty
          icon={<Ionicons name="game-controller-outline" size={36} color={c.muted} />}
          title={filter === 'ALL' ? tr('Nothing set yet') : tr('No {{kind}} yet', { kind: tr(FILTER_LABEL[filter]).toLowerCase() })}
          text={tr('Create one, then add questions you write, AI questions, Word files or WAEC/JAMB past questions.')}
        />
      ) : (
        shown.map((x) => {
          const st = quizState(x)
          const kind = kindOf(x.type)
          const kindText = kind === 'TEST' && x.caSlot ? `${tr(KIND_LABEL[kind])} · ${tr(CA_LABEL[x.caSlot] ?? x.caSlot)}` : tr(KIND_LABEL[kind])
          return (
            <Card key={x.id} onPress={() => router.push({ pathname: '/quizzes/[id]', params: { id: x.id } })}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: space(3) }}>
                <View style={{ width: 44, height: 44, borderRadius: 12, backgroundColor: c.primarySoft, alignItems: 'center', justifyContent: 'center' }}>
                  <Ionicons name={KIND_ICON[kind]} size={20} color={c.primary} />
                </View>
                <View style={{ flex: 1, gap: 2 }}>
                  <Txt weight="semibold" numberOfLines={1}>
                    {x.title}
                  </Txt>
                  <Txt variant="small" tone="muted" numberOfLines={1}>
                    {kindText} · {x.subject.name} · {x.class.name}
                  </Txt>
                  <Txt variant="small" tone="muted">
                    {tr('{{questions}} question{{value}}{{value2}}{{value3}}', { questions: x._count.questions, value: x._count.questions === 1 ? '' : 's', value2: x.allocatedTime ? tr('· {{allocatedTime}} min', { allocatedTime: x.allocatedTime }) : '', value3: x.publishResults ? tr('· results out') : '' })}
                  </Txt>
                </View>
                <View style={{ alignItems: 'flex-end', gap: 4 }}>
                  <Badge label={tr(st.label)} tone={st.tone} />
                  <Ionicons name="chevron-forward" size={18} color={c.muted} />
                </View>
              </View>
            </Card>
          )
        })
      )}
    </Screen>
  )
}
