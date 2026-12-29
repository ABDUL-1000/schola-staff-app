import { Alert, Pressable, Switch, View } from 'react-native'
import { Stack, router, useLocalSearchParams } from 'expo-router'
import { Ionicons } from '@expo/vector-icons'
import { errorText } from '@/core/api'
import { confirm } from '@/core/confirm'
import { Badge, Button, Card, Loading, Notice, Screen, Txt, useColors } from '@/core/ui'
import { radius, space } from '@/core/theme'
import { CA_LABEL, KIND_LABEL, closeQuiz, deleteQuiz, isManual, kindOf, publishQuiz, quizState, setResults, updateQuiz, useMyQuizzes, useQuiz, useQuizAction, useQuizResults, withoutQuestion } from '@/features/teach/api'
import { QuestionView } from '@/features/teach/ui'

import { tr } from '@/core/i18n'
type IconName = React.ComponentProps<typeof Ionicons>['name']

/** One test, exam or quiz: its questions, adding more (write / AI / past questions / Word), publishing it and releasing results. */
export default function QuizScreen() {
  const { id, topic } = useLocalSearchParams<{ id: string; topic?: string }>()
  const c = useColors()
  const q = useQuiz(id)
  const summary = useMyQuizzes().data?.exams.find((x) => x.id === id)
  const remove = useQuizAction((qid: string) => updateQuiz(id, withoutQuestion(q.data!, qid)))
  const publish = useQuizAction(() => publishQuiz(id))
  const results = useQuizAction((on: boolean) => setResults(id, on))
  const close = useQuizAction(() => closeQuiz(id))
  const del = useQuizAction(() => deleteQuiz(id))
  const calc = useQuizAction((on: boolean) => updateQuiz(id, { allowCalculator: on }))
  const scores = useQuizResults(id, !!q.data && q.data.status !== 'DRAFT')

  if (q.isLoading) return <Loading />
  if (q.isError || !q.data)
    return (
      <Screen edges={['bottom']}>
        <Notice tone="danger" text={errorText(q.error, "Couldn't load this")} />
        <Button title={tr('Try again')} variant="outline" onPress={() => void q.refetch()} />
      </Screen>
    )

  const quiz = q.data
  const st = quizState(quiz)
  const draft = quiz.status === 'DRAFT'
  const questions = quiz.sections.flatMap((s) => s.questions)
  const subject = summary?.subject.name ?? ''
  const className = summary?.class.name ?? ''
  const live = quiz.status === 'PUBLISHED' && quiz.isVerified
  const kind = kindOf(quiz.type ?? summary?.type)
  const counts = kind !== 'QUIZ'
  const noun = tr(KIND_LABEL[kind]).toLowerCase()
  const waiting = quiz.status === 'PUBLISHED' && !quiz.isVerified && quiz.reviewStatus !== 'REJECTED'

  const run = async (fn: () => Promise<unknown>, done?: string) => {
    try {
      await fn()
      if (done) Alert.alert(done)
    } catch (e) {
      Alert.alert(tr('Something went wrong'), errorText(e))
    }
  }

  const addWays: { icon: IconName; title: string; text: string; go: () => void }[] = [
    {
      icon: 'sparkles-outline',
      title: 'Generate with AI',
      text: 'Pick a topic from the curriculum',
      go: () => router.push({ pathname: '/quizzes/[id]/ai', params: { id, subject, className, topic: topic ?? '' } }),
    },
    {
      icon: 'school-outline',
      title: 'WAEC / JAMB past questions',
      text: 'Choose from the question bank',
      go: () => router.push({ pathname: '/past-questions', params: { examId: id, subject } }),
    },
    { icon: 'create-outline', title: 'Write a question', text: 'Objective or theory, with equations, diagrams and pictures', go: () => router.push({ pathname: '/quizzes/[id]/write', params: { id } }) },
    { icon: 'document-text-outline', title: 'Upload from Word', text: 'Questions, answers, equations and pictures from a .docx', go: () => router.push({ pathname: '/quizzes/[id]/word', params: { id } }) },
  ]

  return (
    <Screen edges={['bottom']} refreshing={q.isRefetching} onRefresh={() => void q.refetch()}>
      <Stack.Screen options={{ title: quiz.title }} />
      <Card>
        <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: space(2) }}>
          <View style={{ flex: 1 }}>
            <Txt variant="title">{quiz.title}</Txt>
            {subject ? (
              <Txt tone="muted">
                {subject} · {className}
              </Txt>
            ) : null}
          </View>
          <Badge label={st.label} tone={st.tone} />
        </View>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space(4), marginTop: space(1) }}>
          <Info label={tr('Type')} value={kind === 'TEST' && quiz.caSlot ? `${tr(KIND_LABEL[kind])} · ${tr(CA_LABEL[quiz.caSlot] ?? quiz.caSlot)}` : tr(KIND_LABEL[kind])} />
          <Info label={tr('Questions')} value={String(questions.length)} />
          <Info label={tr('Marks')} value={String(Number(quiz.totalScore))} />
          <Info label={tr('Time')} value={quiz.allocatedTime ? `${quiz.allocatedTime} min` : 'None'} />
          <Info label={tr('Passcode')} value={quiz.passcode ?? '—'} />
          {!draft ? <Info label={tr('Calculator')} value={quiz.allowCalculator ? tr('Allowed') : tr('Not allowed')} /> : null}
        </View>
        {draft ? (
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: space(3), marginTop: space(1) }}>
            <Ionicons name="calculator-outline" size={22} color={c.primary} />
            <View style={{ flex: 1 }}>
              <Txt weight="medium">{tr('Allow a scientific calculator')}</Txt>
              <Txt variant="small" tone="muted">
                {tr('Online and at the Exam Centre (offline). You can change this until you publish.')}
              </Txt>
            </View>
            <Switch
              value={!!quiz.allowCalculator}
              disabled={calc.isPending}
              onValueChange={(on) => calc.mutate(on, { onError: (e) => Alert.alert(tr('Couldn\'t save it'), errorText(e)) })}
            />
          </View>
        ) : null}
        {waiting ? <Notice tone="warning" text={tr('Waiting for the exam officer to approve it. Students can sit it once it’s approved.')} /> : null}
        {quiz.reviewStatus === 'REJECTED' && quiz.reviewComment ? <Notice tone="danger" text={tr('Returned by the exam officer: {{reviewComment}}', { reviewComment: quiz.reviewComment })} /> : null}
      </Card>

      {draft ? (
        <>
          <Txt variant="title">{tr('Add questions')}</Txt>
          {addWays.map((w) => (
            <Card key={w.title} onPress={w.go}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: space(3) }}>
                <View style={{ width: 40, height: 40, borderRadius: radius.md, backgroundColor: c.primarySoft, alignItems: 'center', justifyContent: 'center' }}>
                  <Ionicons name={w.icon} size={20} color={c.primary} />
                </View>
                <View style={{ flex: 1 }}>
                  <Txt weight="semibold">{tr(w.title)}</Txt>
                  <Txt variant="small" tone="muted">
                    {tr(w.text)}
                  </Txt>
                </View>
                <Ionicons name="chevron-forward" size={18} color={c.muted} />
              </View>
            </Card>
          ))}
          <Button
            title={counts ? tr('Send for approval') : tr('Publish to students')}
            disabled={!questions.length}
            loading={publish.isPending}
            icon={<Ionicons name="send" size={16} color={c.white} />}
            onPress={() =>
              void (counts
                ? confirm(tr('Send to the exam officer?'), tr('The exam officer checks it first. Once approved, students in the class can sit it with the passcode. You can’t edit it while it’s waiting.'), tr('Send'), false)
                : confirm(tr('Publish to students?'), tr('Students in the class can practise with it straight away, using the passcode. You can’t edit it once it’s live.'), tr('Publish'), false)
              ).then((ok) => ok && void run(() => publish.mutateAsync(), counts ? tr('Sent for approval') : tr('Published to students')))
            }
          />
        </>
      ) : null}

      {!draft ? (
        <Card onPress={() => router.push({ pathname: '/quizzes/[id]/results', params: { id } })}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: space(3) }}>
            <View style={{ width: 40, height: 40, borderRadius: radius.md, backgroundColor: c.primarySoft, alignItems: 'center', justifyContent: 'center' }}>
              <Ionicons name="podium-outline" size={20} color={c.primary} />
            </View>
            <View style={{ flex: 1 }}>
              <Txt weight="semibold">{tr('Students’ scores')}</Txt>
              <Txt variant="small" tone="muted">
                {scores.data
                  ? `${scores.data.stats.taken} of ${scores.data.stats.classSize} taken${scores.data.stats.averagePercent != null ? ` · average ${scores.data.stats.averagePercent}%` : ''}`
                  : 'See who took it and how they did'}
              </Txt>
            </View>
            <Ionicons name="chevron-forward" size={18} color={c.muted} />
          </View>
        </Card>
      ) : null}

      {!draft && counts ? (
        <Card onPress={() => router.push({ pathname: '/quizzes/[id]/sitting', params: { id } })}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: space(3) }}>
            <View style={{ width: 40, height: 40, borderRadius: radius.md, backgroundColor: c.primarySoft, alignItems: 'center', justifyContent: 'center' }}>
              <Ionicons name="people-outline" size={20} color={c.primary} />
            </View>
            <View style={{ flex: 1 }}>
              <Txt weight="semibold">{tr('Who sat it')}</Txt>
              <Txt variant="small" tone="muted">
                {tr('Wrote, writing or absent. Allow a make-up or a retake.')}
              </Txt>
            </View>
            <Ionicons name="chevron-forward" size={18} color={c.muted} />
          </View>
        </Card>
      ) : null}

      {live ? (
        <Card>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: space(3) }}>
            <Ionicons name={quiz.publishResults ? 'eye' : 'eye-off-outline'} size={22} color={quiz.publishResults ? c.success : c.muted} />
            <View style={{ flex: 1 }}>
              <Txt weight="semibold">{quiz.publishResults ? 'Results released' : 'Results hidden'}</Txt>
              <Txt variant="small" tone="muted">
                {quiz.publishResults ? 'Students see their score, answers and solutions, and can replay it for practice.' : 'Students see their score and the solutions once you release them.'}
              </Txt>
            </View>
          </View>
          <Button
            title={quiz.publishResults ? tr('Hide results') : tr('Release results')}
            variant={quiz.publishResults ? 'outline' : 'primary'}
            loading={results.isPending}
            onPress={() => void run(() => results.mutateAsync(!quiz.publishResults))}
          />
          <Button
            title={tr('Close {{noun}}', { noun })}
            variant="ghost"
            loading={close.isPending}
            onPress={() => void confirm(tr('Close this {{noun}}?', { noun }), tr('Students who haven’t taken it can’t start it any more.'), tr('Close')).then((ok) => ok && void run(() => close.mutateAsync()))}
          />
        </Card>
      ) : null}

      <Txt variant="title">{tr('Questions ({{length}})', { length: questions.length })}</Txt>
      {!questions.length ? <Txt tone="muted">{tr('No questions yet. Add some above.')}</Txt> : null}
      {questions.map((x, i) => {
        const opts = x.options.map((o) => o.text)
        const right = x.options.find((o) => o.isCorrect)?.text
        return (
          <Card key={x.id}>
            <QuestionView
              n={i + 1}
              meta={isManual(x.questionType) ? tr('Theory · {{n}} marks', { n: Number(x.allocatedScore) }) : undefined}
              text={x.text}
              options={opts}
              answer={right}
              explanation={x.explanation}
              images={(x.attachments ?? []).filter((a) => (a.mimeType ?? 'image/').startsWith('image/')).map((a) => a.fileUrl)}
              optionImages={x.options.map((o) => o.imageUrl)}
            />
            {draft ? (
              <Pressable
                onPress={() =>
                  void confirm(tr('Remove this question?'), x.text.slice(0, 120), tr('Remove')).then((ok) => ok && void run(() => remove.mutateAsync(x.id)))
                }
                style={{ flexDirection: 'row', alignItems: 'center', gap: 4, alignSelf: 'flex-end' }}
                accessibilityRole="button"
              >
                <Ionicons name="trash-outline" size={16} color={c.danger} />
                <Txt variant="small" tone="danger">
                  {tr('Remove')}
                </Txt>
              </Pressable>
            ) : null}
          </Card>
        )
      })}

      {draft ? (
        <Button
          title={tr('Delete {{noun}}', { noun })}
          variant="ghost"
          loading={del.isPending}
          onPress={() =>
            void confirm(tr('Delete this {{noun}}?', { noun }), tr('This can’t be undone.'), tr('Delete')).then(
              (ok) =>
                ok &&
                void run(async () => {
                  await del.mutateAsync()
                  router.back()
                }),
            )
          }
        />
      ) : null}
    </Screen>
  )
}

function Info({ label, value }: { label: string; value: string }) {
  return (
    <View>
      <Txt variant="small" tone="muted">
        {label}
      </Txt>
      <Txt weight="semibold">{value}</Txt>
    </View>
  )
}
