import { useState } from 'react'
import { Alert } from 'react-native'
import { router, useLocalSearchParams } from 'expo-router'
import { errorText } from '@/core/api'
import { confirm } from '@/core/confirm'
import { Button, Card, Field, Loading, Notice, Screen } from '@/core/ui'
import { space } from '@/core/theme'
import { updatePaper, usePaper, usePaperAction, type PaperSection, type QuestionPaper } from '@/features/papers/api'

import { tr } from '@/core/i18n'

/** Rename a section, change its instructions, or remove it. */
export default function SectionScreen() {
  const { id, si } = useLocalSearchParams<{ id: string; si: string }>()
  const q = usePaper(id)
  if (q.isLoading) return <Loading />
  const section = q.data?.sections?.[Number(si)]
  if (!q.data || !section)
    return (
      <Screen edges={['bottom']}>
        <Notice tone="danger" text={errorText(q.error, "Couldn't find this section")} />
      </Screen>
    )
  return <SectionForm paper={q.data} index={Number(si)} section={section} />
}

function SectionForm({ paper, index, section }: { paper: QuestionPaper; index: number; section: PaperSection }) {
  const [title, setTitle] = useState(section.title)
  const [instructions, setInstructions] = useState(section.instructions ?? '')
  const save = usePaperAction((sections: PaperSection[]) => updatePaper(paper.id, { sections }))

  const store = async (sections: PaperSection[]) => {
    try {
      await save.mutateAsync(sections)
      router.back()
    } catch (e) {
      Alert.alert(tr('Couldn\'t save'), errorText(e))
    }
  }

  const remove = async () => {
    const n = section.questions.length
    const ok = await confirm(tr('Remove this section?'), n ? tr('Its {{n}} questions will be removed too.', { n }) : tr('It has no questions.'), tr('Remove'))
    if (ok) await store(paper.sections.filter((_, i) => i !== index))
  }

  return (
    <Screen edges={['bottom']}>
      <Card>
        <Field label={tr('Section title')} value={title} onChangeText={setTitle} maxLength={160} placeholder={tr('e.g. Section B: Theory')} />
        <Field label={tr('Instructions (optional)')} value={instructions} onChangeText={setInstructions} maxLength={1000} multiline placeholder={tr('e.g. Answer any three questions')} style={{ minHeight: 70, textAlignVertical: 'top', paddingTop: space(3) }} />
      </Card>
      <Button
        title={tr('Save')}
        loading={save.isPending}
        onPress={() => void store(paper.sections.map((s, i) => (i === index ? { ...s, title: title.trim() || s.title, instructions: instructions.trim() || undefined } : s)))}
      />
      <Button title={tr('Remove section')} variant="ghost" onPress={() => void remove()} />
    </Screen>
  )
}
