import { useMemo, useState } from 'react'
import { Alert } from 'react-native'
import { Stack, router, useLocalSearchParams } from 'expo-router'
import { Ionicons } from '@expo/vector-icons'
import { errorText } from '@/core/api'
import { SelectField } from '@/core/picker'
import { Button, Card, Empty, Field, Loading, Screen, Txt, useColors } from '@/core/ui'
import { space } from '@/core/theme'
import { useTeaching } from '@/features/grading/api'
import { PAPER_TYPES, PAPER_TYPE_LABEL, createPaper, updatePaper, usePaper, usePaperAction, type PaperType, type QuestionPaper } from '@/features/papers/api'
import { Chips } from '@/features/teach/ui'

import { tr } from '@/core/i18n'
const DURATIONS = [0, 30, 45, 60, 90, 120, 150, 180]

/** Start a question paper, or (with ?id=) change its title, type, time and instructions. */
export default function PaperDetailsScreen() {
  const { id } = useLocalSearchParams<{ id?: string }>()
  const paper = usePaper(id ?? '')
  if (id && paper.isLoading) return <Loading />
  return <DetailsForm key={paper.data?.id ?? 'new'} paper={id ? paper.data : undefined} />
}

function DetailsForm({ paper }: { paper?: QuestionPaper }) {
  const c = useColors()
  const teaching = useTeaching()
  const pairs = teaching.subjects
  const options = useMemo(() => pairs.map((p) => ({ value: `${p.classId}:${p.subjectId}`, label: `${p.subjectName} · ${p.className}` })), [pairs])
  const [pair, setPair] = useState(paper ? `${paper.classId}:${paper.subjectId}` : '')
  const picked = pairs.find((p) => `${p.classId}:${p.subjectId}` === pair)
  const [type, setType] = useState<PaperType>(paper?.type ?? 'EXAM')
  const [title, setTitle] = useState(paper?.title ?? '')
  const [minutes, setMinutes] = useState(paper?.durationMinutes ?? 0)
  const [total, setTotal] = useState(paper?.totalMarks != null ? String(Number(paper.totalMarks)) : '')
  const [instructions, setInstructions] = useState(paper?.instructions ?? '')
  const save = usePaperAction(async () => {
    const body = {
      classId: picked?.classId,
      subjectId: picked?.subjectId,
      type,
      title: title.trim() || `${picked?.subjectName ?? ''} ${tr(PAPER_TYPE_LABEL[type]).toLowerCase()}`.trim(),
      durationMinutes: minutes || null,
      totalMarks: total.trim() ? Number(total) : null,
      instructions: instructions.trim() || undefined,
    }
    if (paper) return (await updatePaper(paper.id, body)).paper
    return (
      await createPaper({
        ...body,
        sections: [
          { title: 'Section A: Objective', instructions: 'Choose the correct option.', questions: [] },
          { title: 'Section B: Theory', instructions: 'Answer all questions.', questions: [] },
        ],
      })
    ).paper
  })

  const submit = async () => {
    if (!picked) return Alert.alert(tr('Choose the class'), tr('Pick the subject and class this paper is for.'))
    if (total.trim() && !(Number(total) > 0)) return Alert.alert(tr('Check the total marks'))
    try {
      const p = await save.mutateAsync()
      if (paper) router.back()
      else router.replace({ pathname: '/papers/[id]', params: { id: p.id } })
    } catch (e) {
      Alert.alert(tr('Couldn\'t save'), errorText(e))
    }
  }

  if (!teaching.isLoading && !pairs.length)
    return (
      <Screen edges={['bottom']}>
        <Empty icon={<Ionicons name="book-outline" size={36} color={c.muted} />} title={tr('No subjects yet')} text={tr('You can set papers once the school assigns you a subject in a class.')} />
      </Screen>
    )

  return (
    <Screen edges={['bottom']}>
      {paper ? <Stack.Screen options={{ title: tr('Paper details') }} /> : null}
      <Card>
        <Txt variant="small" weight="medium" tone="muted">
          {tr('Type')}
        </Txt>
        <Chips options={PAPER_TYPES} value={type} onChange={setType} label={(t) => tr(PAPER_TYPE_LABEL[t])} wrap />
        <SelectField label={tr('Subject and class')} value={pair} options={options} onChange={setPair} placeholder={tr('Choose')} searchable={options.length > 8} />
        <Field label={tr('Title')} value={title} onChangeText={setTitle} placeholder={picked ? `${picked.subjectName} ${tr(PAPER_TYPE_LABEL[type]).toLowerCase()}` : tr('e.g. Mathematics first term exam')} maxLength={255} />
      </Card>
      <Card>
        <Txt variant="small" weight="medium" tone="muted">
          {tr('Time allowed')}
        </Txt>
        <Chips options={DURATIONS} value={minutes} onChange={setMinutes} label={(m) => (m ? tr('{{m}} min', { m }) : tr('Not set'))} />
        <Field label={tr('Total marks (optional)')} value={total} onChangeText={(v) => setTotal(v.replace(/[^0-9.]/g, ''))} keyboardType="decimal-pad" maxLength={6} />
        <Field label={tr('Instructions (optional)')} value={instructions} onChangeText={setInstructions} placeholder={tr('e.g. Answer all questions in Section A and any three in Section B')} multiline style={{ minHeight: 80, textAlignVertical: 'top', paddingTop: space(3) }} />
      </Card>
      <Button title={paper ? tr('Save') : tr('Create and add questions')} loading={save.isPending} onPress={() => void submit()} />
    </Screen>
  )
}
