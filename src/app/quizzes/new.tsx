import { useMemo, useState } from 'react'
import { Alert, Switch, View } from 'react-native'
import { router, useLocalSearchParams } from 'expo-router'
import { Ionicons } from '@expo/vector-icons'
import { errorText } from '@/core/api'
import { SelectField } from '@/core/picker'
import { Button, Card, Empty, Field, Notice, Screen, Txt, useColors } from '@/core/ui'
import { space } from '@/core/theme'
import { useTeaching } from '@/features/grading/api'
import { CA_LABEL, SLOT_CODE, KIND_LABEL, createQuiz, makePasscode, useAssessmentLayout, useMyQuizzes, useQuizAction, type ExamKind } from '@/features/teach/api'
import { Chips } from '@/features/teach/ui'

import { tr } from '@/core/i18n'
const MINUTES: Record<ExamKind, number[]> = { QUIZ: [5, 10, 15, 20, 30, 45, 60], TEST: [15, 20, 30, 40, 45, 60], FINAL: [30, 45, 60, 90, 120, 150, 180] }
const DEFAULT_MINUTES: Record<ExamKind, number> = { QUIZ: 15, TEST: 30, FINAL: 60 }
const KINDS: ExamKind[] = ['TEST', 'FINAL', 'QUIZ']
const KIND_HINT: Record<ExamKind, string> = {
  TEST: 'Counts as a CA score. The exam officer approves it before students can sit it.',
  FINAL: 'The end-of-term exam. The exam officer approves it before students can sit it.',
  QUIZ: 'Practice only. Students can take it straight away in the Practice Arena.',
}
const SLOTS = ['CA1', 'CA2', 'CA3']

/** Create a CBT test, exam or quiz for one of the teacher's classes; questions are added next. */
export default function NewQuizScreen() {
  const c = useColors()
  const params = useLocalSearchParams<{ topic?: string; subject?: string; type?: string }>()
  const teaching = useTeaching()
  const pairs = teaching.subjects
  const options = useMemo(() => pairs.map((p) => ({ value: `${p.classId}:${p.subjectId}`, label: `${p.subjectName} · ${p.className}` })), [pairs])
  const preset = params.subject ? pairs.find((p) => p.subjectName.toLowerCase() === params.subject!.toLowerCase()) : undefined
  const [pair, setPair] = useState(preset ? `${preset.classId}:${preset.subjectId}` : '')
  const picked = pairs.find((p) => `${p.classId}:${p.subjectId}` === pair)
  const [kind, setKind] = useState<ExamKind>(params.type === 'TEST' || params.type === 'FINAL' ? params.type : params.topic ? 'QUIZ' : 'TEST')
  const [slot, setSlot] = useState('CA1')
  const [title, setTitle] = useState(params.topic ? `${params.topic} quiz` : '')
  const [minutes, setMinutes] = useState(DEFAULT_MINUTES[kind])
  const [passcode, setPasscode] = useState(makePasscode)
  const [instructions, setInstructions] = useState('')
  const [calculator, setCalculator] = useState(false)
  const create = useQuizAction(createQuiz)
  const layout = useAssessmentLayout(kind === 'TEST' ? picked?.classId : undefined, kind === 'TEST' ? picked?.subjectId : undefined)
  const mine = useMyQuizzes().data?.exams ?? []

  // The school's own CA columns (name and marks); fall back to CA1–CA3.
  const caColumns = (layout.data?.columns ?? []).filter((col) => SLOT_CODE[col.slot])
  const slots = caColumns.length ? caColumns.map((col) => SLOT_CODE[col.slot]) : SLOTS
  const chosen = slots.includes(slot) ? slot : slots[0]
  const colFor = (s: string) => caColumns.find((x) => SLOT_CODE[x.slot] === s)
  const slotLabel = (s: string) => {
    const col = colFor(s)
    return col ? `${col.name} (${tr('{{n}} marks', { n: col.maxScore })})` : tr(CA_LABEL[s] ?? s)
  }
  // How this test's score will count, from the school's setup for the CA.
  const chosenCol = colFor(chosen)
  const countsAs = !chosenCol
    ? ''
    : chosenCol.mode === 'MANUAL' && chosenCol.explicit
      ? tr('Your school scores {{name}} by hand, so this test\'s score won\'t go into the score sheet.', { name: chosenCol.name })
      : chosenCol.mode === 'HYBRID'
        ? tr('This test fills the CBT part of {{name}} ({{cbt}} of {{max}} marks). You type the written part ({{essay}}) on the score sheet.', { name: chosenCol.name, cbt: chosenCol.cbtMax ?? 0, max: chosenCol.maxScore, essay: chosenCol.essayMax ?? 0 })
        : tr('This test\'s score fills {{name}} ({{max}} marks) as soon as it is marked.', { name: chosenCol.name, max: chosenCol.maxScore })
  const slotTaken = !!picked && kind === 'TEST' && mine.some((x) => x.type === 'TEST' && x.caSlot === chosen && x.status !== 'ARCHIVED' && x.subject.name === picked.subjectName && x.class.name === picked.className)
  const defaultTitle = picked ? `${picked.subjectName} ${kind === 'TEST' ? tr(CA_LABEL[chosen] ?? chosen) + ' ' + tr('test') : kind === 'FINAL' ? tr('exam') : tr('quiz')}` : ''

  const pickKind = (k: ExamKind) => {
    setKind(k)
    setMinutes(DEFAULT_MINUTES[k])
  }

  const submit = async () => {
    if (!picked) return Alert.alert(tr('Choose the class'), tr('Pick the subject and class this is for.'))
    if (passcode.trim().length < 2) return Alert.alert(tr('Add a passcode'), tr('Students type it to start.'))
    try {
      const r = await create.mutateAsync({
        classId: picked.classId,
        subjectId: picked.subjectId,
        title: title.trim() || defaultTitle,
        passcode: passcode.trim(),
        allocatedTime: minutes,
        instructions: instructions.trim() || undefined,
        type: kind,
        caSlot: kind === 'TEST' ? chosen : undefined,
        allowCalculator: calculator,
      })
      router.replace({ pathname: '/quizzes/[id]', params: { id: r.exam.id, topic: params.topic ?? '' } })
    } catch (e) {
      Alert.alert(tr('Couldn\'t create it'), errorText(e))
    }
  }

  if (!teaching.isLoading && !pairs.length) {
    return (
      <Screen edges={['bottom']}>
        <Empty icon={<Ionicons name="book-outline" size={36} color={c.muted} />} title={tr('No subjects yet')} text={tr('You can set CBT once the school assigns you a subject in a class.')} />
      </Screen>
    )
  }

  return (
    <Screen edges={['bottom']}>
      <Card>
        <Txt variant="small" weight="medium" tone="muted">
          {tr('What are you setting?')}
        </Txt>
        <Chips options={KINDS} value={kind} onChange={pickKind} label={(k) => tr(KIND_LABEL[k])} wrap />
        <Txt variant="small" tone="muted">
          {tr(KIND_HINT[kind])}
        </Txt>
      </Card>
      <Card>
        <SelectField label={tr('Subject and class')} value={pair} options={options} onChange={setPair} placeholder={tr('Choose')} searchable={options.length > 8} />
        {kind === 'TEST' ? (
          <>
            <Txt variant="small" weight="medium" tone="muted">
              {tr('Which CA is it for?')}
            </Txt>
            <Chips options={slots} value={chosen} onChange={setSlot} label={slotLabel} wrap />
            {slotTaken ? <Notice tone="warning" text={tr('You already have a test for this CA in this class. Only one test is allowed per CA.')} /> : null}
            {countsAs ? <Txt variant="small" tone="muted">{countsAs}</Txt> : null}
          </>
        ) : null}
        <Field label={tr('Title')} value={title} onChangeText={setTitle} placeholder={defaultTitle || tr('e.g. Fractions quiz')} maxLength={255} />
      </Card>
      <Card>
        <Txt variant="small" weight="medium" tone="muted">
          {tr('Time allowed (minutes)')}
        </Txt>
        <Chips options={MINUTES[kind]} value={minutes} onChange={setMinutes} />
        <View style={{ flexDirection: 'row', alignItems: 'flex-end', gap: space(2) }}>
          <View style={{ flex: 1 }}>
            <Field label={tr('Passcode')} value={passcode} onChangeText={(v) => setPasscode(v.toUpperCase())} autoCapitalize="characters" autoCorrect={false} maxLength={20} />
          </View>
          <Button title={tr('New code')} variant="outline" onPress={() => setPasscode(makePasscode())} />
        </View>
        <Txt variant="small" tone="muted">
          {tr('Students type this to start. Give it to them in class when you’re ready.')}
        </Txt>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: space(3) }}>
          <Ionicons name="calculator-outline" size={22} color={c.primary} />
          <View style={{ flex: 1 }}>
            <Txt weight="medium">{tr('Allow a scientific calculator')}</Txt>
            <Txt variant="small" tone="muted">
              {tr('Students get a calculator button while they write: online and at the Exam Centre (offline).')}
            </Txt>
          </View>
          <Switch value={calculator} onValueChange={setCalculator} />
        </View>
        <Field label={tr('Instructions (optional)')} value={instructions} onChangeText={setInstructions} placeholder={tr('e.g. Answer all questions')} multiline style={{ minHeight: 80, textAlignVertical: 'top', paddingTop: space(3) }} />
      </Card>
      <Button title={tr('Create and add questions')} loading={create.isPending} onPress={() => void submit()} />
    </Screen>
  )
}
