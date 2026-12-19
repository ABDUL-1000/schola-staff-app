import { useState } from 'react'
import { Alert, Pressable, View } from 'react-native'
import { router, useLocalSearchParams } from 'expo-router'
import * as DocumentPicker from 'expo-document-picker'
import * as Linking from 'expo-linking'
import { Ionicons } from '@expo/vector-icons'
import { errorText } from '@/core/api'
import { Badge, Button, Card, Notice, Screen, Txt, useColors } from '@/core/ui'
import { radius, space } from '@/core/theme'
import { addQuestions, readWordFile, useQuizAction } from '@/features/teach/api'
import type { WordQuestions } from '@/features/teach/api'
import { QuestionView } from '@/features/teach/ui'

import { tr } from '@/core/i18n'
const TEMPLATE = 'https://staff.schola.com.ng/templates/schola-cbt-questions-template.docx'

type Item = WordQuestions['sections'][number]['questions'][number] & { section: string; key: string }

/**
 * Questions from a Word file laid out like the template (the same one the web uses):
 * SECTION, then "1. question", "A. option" lines and "ANSWER: B". Equations and
 * pictures come in too. Quizzes take objective questions only.
 */
export default function WordImportScreen() {
  const { id } = useLocalSearchParams<{ id: string }>()
  const c = useColors()
  const [busy, setBusy] = useState(false)
  const [file, setFile] = useState('')
  const [read, setRead] = useState<WordQuestions | null>(null)
  const [items, setItems] = useState<Item[]>([])
  const [skip, setSkip] = useState<Set<string>>(new Set())
  const save = useQuizAction(async (list: Item[]) => {
    // One section per Word section, in order.
    const bySection = new Map<string, Item[]>()
    for (const q of list) bySection.set(q.section, [...(bySection.get(q.section) ?? []), q])
    for (const [title, qs] of bySection) {
      await addQuestions(
        id,
        qs.map((q) => ({ type: 'OBJECTIVE' as const, text: q.text, options: q.options, answer: q.answer, marks: q.marks ?? 1, images: q.images.length ? q.images : undefined })),
        title,
      )
    }
  })

  const objective = (r: WordQuestions) =>
    r.sections.flatMap((s, si) => s.questions.filter((q) => q.options.length >= 2).map((q, qi) => ({ ...q, section: s.title, key: `${si}-${qi}` })))
  const theory = read ? read.sections.reduce((a, s) => a + s.questions.filter((q) => q.options.length < 2).length, 0) : 0
  const chosen = items.filter((q) => !skip.has(q.key))
  const unanswered = chosen.filter((q) => !q.answer)

  const pick = async () => {
    const res = await DocumentPicker.getDocumentAsync({
      type: ['application/vnd.openxmlformats-officedocument.wordprocessingml.document', 'application/msword'],
      copyToCacheDirectory: true,
    })
    if (res.canceled || !res.assets[0]) return
    const a = res.assets[0]
    if (!/\.docx$/i.test(a.name)) return Alert.alert(tr('Choose a .docx file'), tr('Old .doc files: open them in Word and "Save as" .docx first.'))
    setBusy(true)
    try {
      const r = await readWordFile({ uri: a.uri, name: a.name, mimeType: a.mimeType })
      const list = objective(r)
      if (!list.length) {
        Alert.alert(tr('No objective questions found'), tr('Use the template: SECTION, then 1. question, A. options, ANSWER.'))
        return
      }
      setFile(a.name)
      setRead(r)
      setItems(list)
      setSkip(new Set())
    } catch (e) {
      Alert.alert(tr('Couldn\'t read that Word file'), errorText(e))
    } finally {
      setBusy(false)
    }
  }

  const add = async () => {
    if (!chosen.length) return Alert.alert(tr('Nothing to add'), tr('Tick at least one question.'))
    if (unanswered.length) return Alert.alert(tr('Pick the right answers'), tr('{{length}} question{{value}} no correct option. Tap the right option under each one, or untick them.', { length: unanswered.length, value: unanswered.length === 1 ? tr('has') : tr('s have') }))
    try {
      await save.mutateAsync(chosen)
      Alert.alert(tr('Questions added'), tr('{{length}} question{{value}} added to the quiz.', { length: chosen.length, value: chosen.length === 1 ? '' : 's' }))
      router.back()
    } catch (e) {
      Alert.alert(tr('Couldn\'t add the questions'), errorText(e))
    }
  }

  return (
    <Screen edges={['bottom']}>
      <Card>
        <Txt weight="semibold">{tr('Upload questions from Word')}</Txt>
        <Txt variant="small" tone="muted">
          {'Lay the file out like the template: "SECTION: Objective", then "1. Question", "A. Option" lines and "ANSWER: B". Equations and pictures come in too.'}
        </Txt>
        <Pressable
          onPress={() => void pick()}
          disabled={busy}
          accessibilityRole="button"
          style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: space(3), padding: space(3.5), borderRadius: radius.lg, borderWidth: 1.5, borderColor: c.primary, backgroundColor: pressed ? c.primarySoft : c.card, opacity: busy ? 0.6 : 1 })}
        >
          <View style={{ width: 42, height: 42, borderRadius: radius.md, backgroundColor: c.primary, alignItems: 'center', justifyContent: 'center' }}>
            <Ionicons name={busy ? 'hourglass-outline' : 'document-text-outline'} size={22} color={c.white} />
          </View>
          <View style={{ flex: 1 }}>
            <Txt weight="semibold">{busy ? 'Reading the Word file…' : file ? 'Choose another file' : 'Choose a Word file'}</Txt>
            <Txt variant="small" tone="muted" numberOfLines={1}>
              {file || '.docx from your phone, Google Drive, WhatsApp…'}
            </Txt>
          </View>
          <Ionicons name="cloud-upload-outline" size={22} color={c.primary} />
        </Pressable>
        <Pressable onPress={() => void Linking.openURL(TEMPLATE)} style={{ flexDirection: 'row', alignItems: 'center', gap: 6, alignSelf: 'flex-start' }} accessibilityRole="link">
          <Ionicons name="download-outline" size={16} color={c.primary} />
          <Txt variant="small" weight="semibold" style={{ color: c.primary }}>
            {tr('Download the Word template')}
          </Txt>
        </Pressable>
      </Card>

      {read ? (
        <>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space(2) }}>
            <Badge label={tr('{{length}} objective', { length: items.length })} />
            {read.equations ? <Badge label={tr('{{equations}} equation{{value}}', { equations: read.equations, value: read.equations === 1 ? '' : 's' })} tone="success" /> : null}
            {theory ? <Badge label={tr('{{theory}} theory left out', { theory: theory })} tone="muted" /> : null}
          </View>
          {theory ? <Notice tone="primary" text={tr('Quizzes take objective questions only, so theory questions were left out. Put them on a question paper on the web.')} /> : null}
          {read.skippedPictures ? <Notice text={tr('{{skippedPictures}} picture{{value}} couldn\'t be brought in (e.g. Word drawings). Add them with the Picture or Diagram button instead.', { skippedPictures: read.skippedPictures, value: read.skippedPictures === 1 ? '' : 's' })} /> : null}
          {read.warnings.slice(0, 5).map((w) => (
            <Notice key={w} text={w} />
          ))}

          {items.map((q, i) => {
            const off = skip.has(q.key)
            return (
              <Card key={q.key} style={off ? { opacity: 0.5 } : undefined}>
                <Pressable
                  onPress={() =>
                    setSkip((s) => {
                      const n = new Set(s)
                      if (n.has(q.key)) n.delete(q.key)
                      else n.add(q.key)
                      return n
                    })
                  }
                  style={{ flexDirection: 'row', alignItems: 'center', gap: space(2), alignSelf: 'flex-start' }}
                  accessibilityRole="checkbox"
                  accessibilityState={{ checked: !off }}
                >
                  <Ionicons name={off ? 'square-outline' : 'checkbox'} size={22} color={off ? c.muted : c.primary} />
                  <Txt variant="small" tone="muted">
                    {tr('{{section}} · {{value}} mark{{value2}}', { section: q.section, value: q.marks ?? 1, value2: (q.marks ?? 1) === 1 ? '' : 's' })}
                  </Txt>
                </Pressable>
                <QuestionView n={i + 1} text={q.text} options={q.options} answer={q.answer || undefined} images={q.images} />
                {!q.answer && !off ? (
                  <View style={{ gap: space(1.5) }}>
                    <Txt variant="small" tone="warning">
                      {tr('No correct answer in the file. Tap the right one:')}
                    </Txt>
                    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space(2) }}>
                      {q.options.map((o, oi) => (
                        <Pressable
                          key={oi}
                          onPress={() => setItems((all) => all.map((x) => (x.key === q.key ? { ...x, answer: o } : x)))}
                          style={{ paddingHorizontal: space(3), height: 34, justifyContent: 'center', borderRadius: radius.pill, borderWidth: 1, borderColor: c.border }}
                        >
                          <Txt variant="small">{String.fromCharCode(65 + oi)}</Txt>
                        </Pressable>
                      ))}
                    </View>
                  </View>
                ) : null}
              </Card>
            )
          })}
          <Button title={tr('Add {{length}} question{{value}} to the quiz', { length: chosen.length, value: chosen.length === 1 ? '' : 's' })} loading={save.isPending} disabled={!chosen.length} onPress={() => void add()} />
        </>
      ) : null}
    </Screen>
  )
}
