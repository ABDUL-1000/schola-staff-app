import { View } from 'react-native'
import { router } from 'expo-router'
import { Ionicons } from '@expo/vector-icons'
import { errorText } from '@/core/api'
import { Badge, Button, Card, Empty, Notice, Screen, Txt, useColors } from '@/core/ui'
import { space } from '@/core/theme'
import { quizState, useMyQuizzes } from '@/features/teach/api'

import { tr } from '@/core/i18n'
/** The teacher's CBT quizzes: students play them in the Practice Arena. */
export default function QuizzesScreen() {
  const c = useColors()
  const q = useMyQuizzes()
  const quizzes = q.data?.exams ?? []
  return (
    <Screen edges={['bottom']} refreshing={q.isRefetching} onRefresh={() => void q.refetch()}>
      <Txt tone="muted">{tr('Set a quiz for your class. Students take it as a timed CBT and see their score and the solutions once you release results.')}</Txt>
      <Button title={tr('New quiz')} icon={<Ionicons name="add" size={18} color={c.white} />} onPress={() => router.push('/quizzes/new')} />
      <View style={{ flexDirection: 'row', gap: space(2) }}>
        <Button title={tr('Curriculum')} variant="outline" style={{ flex: 1 }} icon={<Ionicons name="library-outline" size={16} color={c.text} />} onPress={() => router.push('/curriculum')} />
        <Button title={tr('Past questions')} variant="outline" style={{ flex: 1 }} icon={<Ionicons name="school-outline" size={16} color={c.text} />} onPress={() => router.push('/past-questions')} />
      </View>

      {q.isLoading ? (
        <Txt tone="muted">{tr('Loading…')}</Txt>
      ) : q.isError ? (
        <>
          <Notice tone="danger" text={errorText(q.error, "Couldn't load your quizzes")} />
          <Button title={tr('Try again')} variant="outline" onPress={() => void q.refetch()} />
        </>
      ) : !quizzes.length ? (
        <Empty icon={<Ionicons name="game-controller-outline" size={36} color={c.muted} />} title={tr('No quizzes yet')} text={tr('Create one, then add questions you write, AI questions or WAEC/JAMB past questions.')} />
      ) : (
        quizzes.map((x) => {
          const st = quizState(x)
          return (
            <Card key={x.id} onPress={() => router.push({ pathname: '/quizzes/[id]', params: { id: x.id } })}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: space(3) }}>
                <View style={{ width: 44, height: 44, borderRadius: 12, backgroundColor: c.primarySoft, alignItems: 'center', justifyContent: 'center' }}>
                  <Ionicons name="game-controller-outline" size={20} color={c.primary} />
                </View>
                <View style={{ flex: 1, gap: 2 }}>
                  <Txt weight="semibold" numberOfLines={1}>
                    {x.title}
                  </Txt>
                  <Txt variant="small" tone="muted" numberOfLines={1}>
                    {x.subject.name} · {x.class.name}
                  </Txt>
                  <Txt variant="small" tone="muted">
                    {tr('{{questions}} question{{value}}{{value2}}{{value3}}', { questions: x._count.questions, value: x._count.questions === 1 ? '' : 's', value2: x.allocatedTime ? tr('· {{allocatedTime}} min', { allocatedTime: x.allocatedTime }) : '', value3: x.publishResults ? tr('· results out') : '' })}
                  </Txt>
                </View>
                <View style={{ alignItems: 'flex-end', gap: 4 }}>
                  <Badge label={st.label} tone={st.tone} />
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
