import { useState } from 'react'
import { Alert, Linking, View } from 'react-native'
import { Stack, router, useLocalSearchParams } from 'expo-router'
import * as DocumentPicker from 'expo-document-picker'
import { Ionicons } from '@expo/vector-icons'
import { errorText } from '@/core/api'
import { confirm } from '@/core/confirm'
import { Badge, Button, Card, Field, Loading, Notice, Screen, Txt, useColors } from '@/core/ui'
import { space } from '@/core/theme'
import {
  PAPER_STATE,
  PAPER_TYPE_LABEL,
  canEditPaper,
  commentOnPaper,
  deletePaper,
  marksTotal,
  questionCount,
  submitPaper,
  updatePaper,
  usePaper,
  usePaperAction,
  withdrawPaper,
  type PaperSection,
} from '@/features/papers/api'
import { PaperView, ReviewThread } from '@/features/papers/ui'
import { readWordFile } from '@/features/teach/api'

import { tr } from '@/core/i18n'

/** One question paper: its sections and questions, editing, Word upload, sending to the exam officer and the review trail. */
export default function PaperScreen() {
  const { id } = useLocalSearchParams<{ id: string }>()
  const c = useColors()
  const q = usePaper(id)
  const [note, setNote] = useState('')
  const [wordBusy, setWordBusy] = useState(false)
  const saveSections = usePaperAction((sections: PaperSection[]) => updatePaper(id, { sections }))
  const submit = usePaperAction(() => submitPaper(id, note.trim() || undefined))
  const withdraw = usePaperAction(() => withdrawPaper(id))
  const del = usePaperAction(() => deletePaper(id))
  const comment = usePaperAction((text: string) => commentOnPaper(id, text))

  if (q.isLoading) return <Loading />
  if (q.isError || !q.data)
    return (
      <Screen edges={['bottom']}>
        <Notice tone="danger" text={errorText(q.error, "Couldn't load this paper")} />
        <Button title={tr('Try again')} variant="outline" onPress={() => void q.refetch()} />
      </Screen>
    )

  const paper = q.data
  const sections = paper.sections ?? []
  const editable = canEditPaper(paper)
  const st = PAPER_STATE[paper.status]
  const n = questionCount(sections)
  const sum = marksTotal(sections)

  const run = async (fn: () => Promise<unknown>, done?: string) => {
    try {
      await fn()
      if (done) Alert.alert(done)
    } catch (e) {
      Alert.alert(tr('Something went wrong'), errorText(e))
    }
  }

  const addSection = () => {
    const letter = String.fromCharCode(65 + sections.length)
    void run(() => saveSections.mutateAsync([...sections, { title: `Section ${letter}`, questions: [] }]))
  }

  const fromWord = async () => {
    const res = await DocumentPicker.getDocumentAsync({
      type: ['application/vnd.openxmlformats-officedocument.wordprocessingml.document', 'application/msword'],
      copyToCacheDirectory: true,
    })
    if (res.canceled || !res.assets[0]) return
    const a = res.assets[0]
    setWordBusy(true)
    try {
      const r = await readWordFile({ uri: a.uri, name: a.name, mimeType: a.mimeType })
      const found: PaperSection[] = r.sections
        .map((s) => ({
          title: s.title,
          instructions: s.instructions ?? undefined,
          questions: s.questions.map((x) => ({ text: x.text, options: x.options.length ? x.options : undefined, answer: x.answer || undefined, marks: x.marks ?? undefined, images: x.images.length ? x.images : undefined })),
        }))
        .filter((s) => s.questions.length)
      const count = questionCount(found)
      if (!count) return Alert.alert(tr('No questions found'), tr('Use the template: SECTION, then 1. question, A. options, ANSWER.'))
      // Drop the empty starter sections so the Word file's own sections take their place.
      const kept = sections.filter((s) => s.questions.length)
      await saveSections.mutateAsync([...kept, ...found])
      Alert.alert(tr('Added {{n}} questions', { n: count }), r.warnings.length ? r.warnings.slice(0, 3).join('\n') : undefined)
    } catch (e) {
      Alert.alert(tr('Couldn\'t read the Word file'), errorText(e))
    } finally {
      setWordBusy(false)
    }
  }

  return (
    <Screen edges={['bottom']} refreshing={q.isRefetching} onRefresh={() => void q.refetch()}>
      <Stack.Screen options={{ title: paper.title }} />
      <Card>
        <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: space(2) }}>
          <View style={{ flex: 1 }}>
            <Txt variant="title">{paper.title}</Txt>
            <Txt tone="muted">{[tr(PAPER_TYPE_LABEL[paper.type] ?? paper.type), paper.subject?.name, paper.class?.name].filter(Boolean).join(' · ')}</Txt>
          </View>
          <Badge label={tr(st.label)} tone={st.tone} />
        </View>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space(4), marginTop: space(1) }}>
          <Info label={tr('Questions')} value={String(n)} />
          <Info label={tr('Marks')} value={paper.totalMarks != null ? `${sum} / ${Number(paper.totalMarks)}` : String(sum)} />
          <Info label={tr('Time')} value={paper.durationMinutes ? tr('{{m}} min', { m: paper.durationMinutes }) : tr('Not set')} />
        </View>
        {paper.instructions ? <Txt variant="small" tone="muted">{paper.instructions}</Txt> : null}
        {paper.status === 'REJECTED' && paper.reviewComment ? <Notice tone="danger" text={tr('Returned by the exam officer: {{comment}}', { comment: paper.reviewComment })} /> : null}
        {paper.status === 'SUBMITTED' ? <Notice tone="warning" text={tr('Waiting for the exam officer. Withdraw it if you need to make changes.')} /> : null}
        {paper.status === 'APPROVED' ? <Notice tone="success" text={tr('Approved. Print it from the web portal.')} /> : null}
        {editable ? <Button title={tr('Edit details')} variant="ghost" onPress={() => router.push({ pathname: '/papers/new', params: { id } })} /> : null}
      </Card>

      {paper.attachmentUrl ? (
        <Card onPress={() => void Linking.openURL(paper.attachmentUrl!)}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: space(3) }}>
            <Ionicons name="attach-outline" size={20} color={c.primary} />
            <Txt tone="primary" style={{ flex: 1 }} numberOfLines={1}>
              {paper.attachmentName || tr('Attached paper')}
            </Txt>
          </View>
        </Card>
      ) : null}

      {editable ? (
        <View style={{ flexDirection: 'row', gap: space(2) }}>
          <Button title={tr('Upload from Word')} variant="outline" style={{ flex: 1 }} loading={wordBusy} icon={<Ionicons name="document-text-outline" size={16} color={c.text} />} onPress={() => void fromWord()} />
          <Button title={tr('Add section')} variant="outline" style={{ flex: 1 }} icon={<Ionicons name="add" size={16} color={c.text} />} onPress={addSection} />
        </View>
      ) : null}

      {!sections.length ? <Txt tone="muted">{tr('No sections yet. Add one to start writing questions.')}</Txt> : null}
      <PaperView
        sections={sections}
        onEdit={editable ? (si, qi) => router.push({ pathname: '/papers/[id]/question', params: { id, si: String(si), qi: String(qi) } }) : undefined}
        onAdd={editable ? (si) => router.push({ pathname: '/papers/[id]/question', params: { id, si: String(si) } }) : undefined}
        onEditSection={editable ? (si) => router.push({ pathname: '/papers/[id]/section', params: { id, si: String(si) } }) : undefined}
      />

      {editable ? (
        <Card>
          <Txt weight="semibold">{tr('Send to the exam officer')}</Txt>
          <Field label={tr('Note (optional)')} value={note} onChangeText={setNote} maxLength={1000} placeholder={tr('Anything the exam officer should know')} />
          <Button
            title={paper.status === 'REJECTED' ? tr('Send again for approval') : tr('Send for approval')}
            disabled={!n && !paper.attachmentUrl}
            loading={submit.isPending}
            icon={<Ionicons name="send" size={16} color={c.white} />}
            onPress={() =>
              void confirm(tr('Send for approval?'), tr('You can’t edit the paper while the exam officer reviews it, unless you withdraw it.'), tr('Send'), false).then(
                (ok) =>
                  ok &&
                  void run(async () => {
                    await submit.mutateAsync()
                    setNote('')
                  }, tr('Sent for approval')),
              )
            }
          />
        </Card>
      ) : null}
      {paper.status === 'SUBMITTED' ? (
        <Button title={tr('Withdraw to make changes')} variant="outline" loading={withdraw.isPending} onPress={() => void run(() => withdraw.mutateAsync())} />
      ) : null}

      <ReviewThread items={paper.comments ?? []} onSend={(t) => comment.mutateAsync(t)} placeholder={tr('Reply to the exam officer')} />

      {paper.status !== 'APPROVED' ? (
        <Button
          title={tr('Delete paper')}
          variant="ghost"
          loading={del.isPending}
          onPress={() =>
            void confirm(tr('Delete this paper?'), tr('This can’t be undone.'), tr('Delete')).then(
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
