import { useMemo, useState } from 'react'
import { Alert, View } from 'react-native'
import { router, useLocalSearchParams } from 'expo-router'
import { Ionicons } from '@expo/vector-icons'
import { errorText } from '@/core/api'
import { SelectField } from '@/core/picker'
import { Button, Card, Empty, Field, Screen, Txt, useColors } from '@/core/ui'
import { space } from '@/core/theme'
import { useTeaching } from '@/features/grading/api'
import { createQuiz, makePasscode, useQuizAction } from '@/features/teach/api'
import { Chips } from '@/features/teach/ui'

import { tr } from '@/core/i18n'
const MINUTES = [5, 10, 15, 20, 30, 45, 60]

/** Create a quiz for one of the teacher's classes; questions are added next. */
export default function NewQuizScreen() {
  const c = useColors()
  const params = useLocalSearchParams<{ topic?: string; subject?: string }>()
  const teaching = useTeaching()
  const pairs = teaching.subjects
  const options = useMemo(() => pairs.map((p) => ({ value: `${p.classId}:${p.subjectId}`, label: `${p.subjectName} · ${p.className}` })), [pairs])
  const preset = params.subject ? pairs.find((p) => p.subjectName.toLowerCase() === params.subject!.toLowerCase()) : undefined
  const [pair, setPair] = useState(preset ? `${preset.classId}:${preset.subjectId}` : '')
  const picked = pairs.find((p) => `${p.classId}:${p.subjectId}` === pair)
  const [title, setTitle] = useState(params.topic ? `${params.topic} quiz` : '')
  const [minutes, setMinutes] = useState(15)
  const [passcode, setPasscode] = useState(makePasscode)
  const [instructions, setInstructions] = useState('')
  const create = useQuizAction(createQuiz)

  const submit = async () => {
    if (!picked) return Alert.alert(tr('Choose the class'), tr('Pick the subject and class this quiz is for.'))
    const t = title.trim() || `${picked.subjectName} quiz`
    if (passcode.trim().length < 2) return Alert.alert(tr('Add a passcode'), tr('Students type it to start the quiz.'))
    try {
      const r = await create.mutateAsync({
        classId: picked.classId,
        subjectId: picked.subjectId,
        title: t,
        passcode: passcode.trim(),
        allocatedTime: minutes,
        instructions: instructions.trim() || undefined,
      })
      router.replace({ pathname: '/quizzes/[id]', params: { id: r.exam.id, topic: params.topic ?? '' } })
    } catch (e) {
      Alert.alert(tr('Couldn\'t create the quiz'), errorText(e))
    }
  }

  if (!teaching.isLoading && !pairs.length) {
    return (
      <Screen edges={['bottom']}>
        <Empty icon={<Ionicons name="book-outline" size={36} color={c.muted} />} title={tr('No subjects yet')} text={tr('You can set quizzes once the school assigns you a subject in a class.')} />
      </Screen>
    )
  }

  return (
    <Screen edges={['bottom']}>
      <Card>
        <SelectField label={tr('Subject and class')} value={pair} options={options} onChange={setPair} placeholder={tr('Choose')} searchable={options.length > 8} />
        <Field label={tr('Title')} value={title} onChangeText={setTitle} placeholder={picked ? tr('{{subjectName}} quiz', { subjectName: picked.subjectName }) : tr('e.g. Fractions quiz')} maxLength={255} />
      </Card>
      <Card>
        <Txt variant="small" weight="medium" tone="muted">
          {tr('Time allowed (minutes)')}
        </Txt>
        <Chips options={MINUTES} value={minutes} onChange={setMinutes} />
        <View style={{ flexDirection: 'row', alignItems: 'flex-end', gap: space(2) }}>
          <View style={{ flex: 1 }}>
            <Field label={tr('Passcode')} value={passcode} onChangeText={(v) => setPasscode(v.toUpperCase())} autoCapitalize="characters" autoCorrect={false} maxLength={20} />
          </View>
          <Button title={tr('New code')} variant="outline" onPress={() => setPasscode(makePasscode())} />
        </View>
        <Txt variant="small" tone="muted">
          {tr('Students type this to start. Give it to them in class when you’re ready.')}
        </Txt>
        <Field label={tr('Instructions (optional)')} value={instructions} onChangeText={setInstructions} placeholder={tr('e.g. Answer all questions')} multiline style={{ minHeight: 80, textAlignVertical: 'top', paddingTop: space(3) }} />
      </Card>
      <Button title={tr('Create quiz and add questions')} loading={create.isPending} onPress={() => void submit()} />
    </Screen>
  )
}
