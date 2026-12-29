import { useRef, useState } from 'react'
import { Alert, Image, Pressable, View } from 'react-native'
import { Stack, router, useLocalSearchParams } from 'expo-router'
import * as ImagePicker from 'expo-image-picker'
import { Ionicons } from '@expo/vector-icons'
import { errorText } from '@/core/api'
import { confirm } from '@/core/confirm'
import { Button, Card, Field, Loading, Notice, Screen, Txt, useColors } from '@/core/ui'
import { radius, space } from '@/core/theme'
import { updatePaper, usePaper, usePaperAction, type PaperQuestion, type PaperSection, type QuestionPaper } from '@/features/papers/api'
import { uploadPicture } from '@/features/teach/api'
import { Chips } from '@/features/teach/ui'
import { MathInput } from '@/features/math/math-input'
import { DiagramSheet } from '@/features/diagram/diagram-sheet'
import { QuestionDiagrams } from '@/features/diagram-blocks/diagram-view'
import { answerKeyOf, textOfParts } from '@/features/diagram-blocks'
import type { QuestionPart } from '@/features/diagram-blocks'

import { tr } from '@/core/i18n'
const MAX_PICTURES = 6
type Kind = 'OBJECTIVE' | 'THEORY'
const KIND_LABEL: Record<Kind, string> = { OBJECTIVE: 'Objective', THEORY: 'Theory' }

/** Write or change one question on a paper (?si= section, ?qi= question; no qi adds a new one). */
export default function PaperQuestionScreen() {
  const { id, si, qi } = useLocalSearchParams<{ id: string; si: string; qi?: string }>()
  const q = usePaper(id)
  if (q.isLoading) return <Loading />
  const section = q.data?.sections?.[Number(si)]
  if (!q.data || !section)
    return (
      <Screen edges={['bottom']}>
        <Notice tone="danger" text={errorText(q.error, "Couldn't find this section")} />
      </Screen>
    )
  const index = qi != null && qi !== '' ? Number(qi) : null
  return <QuestionForm paper={q.data} si={Number(si)} qi={index} start={index != null ? section.questions[index] : undefined} sectionTitle={section.title} />
}

function QuestionForm({ paper, si, qi, start, sectionTitle }: { paper: QuestionPaper; si: number; qi: number | null; start?: PaperQuestion; sectionTitle: string }) {
  const c = useColors()
  const guessTheory = !start ? /theory|essay|section b/i.test(sectionTitle) : !(start.options?.length)
  const [kind, setKind] = useState<Kind>(guessTheory ? 'THEORY' : 'OBJECTIVE')
  // A question with diagram blocks: the box edits its first text part and the diagrams are kept.
  const parts = start?.parts?.some((p) => p.kind === 'diagram') ? start.parts : undefined
  const firstText = parts?.find((p) => p.kind === 'text')
  const [text, setText] = useState(parts ? (firstText?.kind === 'text' ? firstText.text : '') : (start?.text ?? ''))
  const [options, setOptions] = useState<string[]>(start?.options?.length ? start.options : ['', '', '', ''])
  const [right, setRight] = useState(start?.options?.length && start.answer ? start.options.indexOf(start.answer) : -1)
  const [guide, setGuide] = useState(start && !start.options?.length ? (start.answer ?? '') : '')
  const [marks, setMarks] = useState(start?.marks != null ? String(start.marks) : guessTheory ? '5' : '1')
  const [images, setImages] = useState<string[]>(start?.images ?? [])
  const [diagram, setDiagram] = useState(false)
  const [photoBusy, setPhotoBusy] = useState(false)
  const save = usePaperAction((sections: PaperSection[]) => updatePaper(paper.id, { sections }))
  // What the server last saved, so "save and write another" never works from an old copy.
  const latest = useRef(paper.sections)

  const store = async (fn: (qs: PaperQuestion[]) => PaperQuestion[], another = false) => {
    try {
      const r = await save.mutateAsync(latest.current.map((s, i) => (i === si ? { ...s, questions: fn(s.questions) } : s)))
      latest.current = r.paper.sections
      if (another) {
        setText('')
        setOptions(['', '', '', ''])
        setRight(-1)
        setGuide('')
        setImages([])
        Alert.alert(tr('Question added'), tr('Write the next one.'))
      } else router.back()
    } catch (e) {
      Alert.alert(tr('Couldn\'t save'), errorText(e))
    }
  }

  /** Puts the edited text back into the question's parts, keeping its diagrams. */
  const withParts = (q: PaperQuestion): PaperQuestion => {
    if (!parts || !start) return q
    let placed = false
    const next: QuestionPart[] = parts.flatMap((p) => {
      if (p.kind !== 'text' || placed) return [p]
      placed = true
      return text.trim() ? [{ kind: 'text', text: text.trim() }] : []
    })
    if (!placed && text.trim()) next.unshift({ kind: 'text', text: text.trim() })
    return { ...q, text: textOfParts(next), parts: next, answerMode: start.answerMode, answerKey: answerKeyOf(next) }
  }

  const build = (): PaperQuestion | null => {
    if (!text.trim() && !parts) {
      Alert.alert(tr('Type the question'))
      return null
    }
    const m = marks.trim() ? Number(marks) : undefined
    if (m !== undefined && !(m >= 0)) {
      Alert.alert(tr('Check the marks'))
      return null
    }
    if (kind === 'THEORY') return withParts({ text: text.trim(), marks: m, answer: guide.trim() || undefined, images: images.length ? images : undefined })
    const filled = options.map((o) => o.trim())
    if (filled.filter(Boolean).length < 2) {
      Alert.alert(tr('Add at least two options'))
      return null
    }
    if (right < 0 || !filled[right]) {
      Alert.alert(tr('Tap the correct option'), tr('Tap the circle next to the right answer.'))
      return null
    }
    return withParts({ text: text.trim(), marks: m, options: filled.filter(Boolean), answer: filled[right], images: images.length ? images : undefined })
  }

  const submit = (another: boolean) => {
    const item = build()
    if (!item) return
    void store((qs) => (qi != null ? qs.map((x, i) => (i === qi ? item : x)) : [...qs, item]), another)
  }

  const addPhoto = async () => {
    if (images.length >= MAX_PICTURES) return Alert.alert(tr('Enough pictures'), tr('A question can have up to {{MAX_PICTURES}} pictures.', { MAX_PICTURES }))
    const perm = await ImagePicker.requestMediaLibraryPermissionsAsync()
    if (!perm.granted) return Alert.alert(tr('Allow photo access'), tr('To add a picture, allow Schola Staff to use your photos in Settings.'))
    const res = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], quality: 0.8 })
    if (res.canceled || !res.assets[0]) return
    const asset = res.assets[0]
    if (asset.fileSize && asset.fileSize > 8 * 1024 * 1024) return Alert.alert(tr('Picture too big'), tr('Choose a picture under 8MB.'))
    setPhotoBusy(true)
    try {
      const url = await uploadPicture(asset)
      setImages((p) => [...p, url])
    } catch (e) {
      Alert.alert(tr('Couldn\'t add the picture'), errorText(e))
    } finally {
      setPhotoBusy(false)
    }
  }

  return (
    <Screen edges={['bottom']}>
      <Stack.Screen options={{ title: qi != null ? tr('Edit question') : tr('New question') }} />
      <Card>
        <Txt variant="small" tone="muted">
          {sectionTitle}
        </Txt>
        <Chips options={['OBJECTIVE', 'THEORY'] as Kind[]} value={kind} onChange={setKind} label={(k) => tr(KIND_LABEL[k])} wrap />
      </Card>
      <Card>
        <MathInput
          label={tr('Question')}
          value={text}
          onChangeText={setText}
          multiline
          maxLength={4000}
          extras={[
            { icon: 'shapes-outline', label: 'Diagram', onPress: () => (images.length >= MAX_PICTURES ? Alert.alert(tr('Enough pictures')) : setDiagram(true)) },
            { icon: 'image-outline', label: 'Picture', onPress: () => void addPhoto(), busy: photoBusy },
          ]}
        />
        {parts ? (
          <>
            <QuestionDiagrams q={{ parts, answerMode: start?.answerMode }} />
            <Txt variant="small" tone="muted">
              {tr('This question has diagram blocks (tracing, picture sums, matching…). They are kept when you save. To change them, open the paper on the staff website.')}
            </Txt>
          </>
        ) : null}
        {images.length ? (
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space(2) }}>
            {images.map((src, i) => (
              <View key={src}>
                <Image source={{ uri: src }} resizeMode="contain" style={{ width: 130, height: 92, borderRadius: radius.md, borderWidth: 1, borderColor: c.border, backgroundColor: '#fff' }} />
                <Pressable onPress={() => setImages((p) => p.filter((_, j) => j !== i))} hitSlop={8} accessibilityLabel={tr('Remove picture')} style={{ position: 'absolute', top: -8, right: -8, backgroundColor: c.card, borderRadius: 12 }}>
                  <Ionicons name="close-circle" size={24} color={c.danger} />
                </Pressable>
              </View>
            ))}
          </View>
        ) : null}
      </Card>
      {kind === 'OBJECTIVE' ? (
        <Card>
          <Txt variant="small" weight="medium" tone="muted">
            {tr('Options (tap the circle for the right answer)')}
          </Txt>
          {options.map((o, i) => (
            <View key={i} style={{ flexDirection: 'row', alignItems: 'center', gap: space(2) }}>
              <Pressable onPress={() => setRight(i)} accessibilityRole="radio" accessibilityState={{ checked: right === i }} hitSlop={8}>
                <Ionicons name={right === i ? 'checkmark-circle' : 'ellipse-outline'} size={26} color={right === i ? c.success : c.muted} />
              </Pressable>
              <View style={{ flex: 1 }}>
                <MathInput compact label={tr('Option {{fromCharCode}}', { fromCharCode: String.fromCharCode(65 + i) })} value={o} onChangeText={(v) => setOptions((p) => p.map((x, j) => (j === i ? v : x)))} maxLength={500} />
              </View>
              {options.length > 2 ? (
                <Pressable
                  onPress={() => {
                    setOptions((p) => p.filter((_, j) => j !== i))
                    setRight((r) => (r === i ? -1 : r > i ? r - 1 : r))
                  }}
                  hitSlop={8}
                  accessibilityLabel={tr('Remove option')}
                >
                  <Ionicons name="close-circle-outline" size={22} color={c.muted} />
                </Pressable>
              ) : null}
            </View>
          ))}
          {options.length < 5 ? <Button title={tr('Add option')} variant="ghost" onPress={() => setOptions((p) => [...p, ''])} /> : null}
        </Card>
      ) : (
        <Card>
          <MathInput label={tr('Marking guide (optional)')} value={guide} onChangeText={setGuide} multiline maxLength={4000} />
        </Card>
      )}
      <Card>
        <Field label={tr('Marks')} value={marks} onChangeText={(v) => setMarks(v.replace(/[^0-9.]/g, ''))} keyboardType="decimal-pad" maxLength={5} />
      </Card>
      {qi == null ? <Button title={tr('Save and write another')} variant="outline" loading={save.isPending} onPress={() => submit(true)} /> : null}
      <Button title={tr('Save')} loading={save.isPending} onPress={() => submit(false)} />
      {qi != null ? (
        <Button
          title={tr('Remove question')}
          variant="ghost"
          onPress={() => void confirm(tr('Remove this question?'), text.slice(0, 120), tr('Remove')).then((ok) => ok && void store((qs) => qs.filter((_, i) => i !== qi)))}
        />
      ) : null}
      <DiagramSheet open={diagram} onClose={() => setDiagram(false)} onAdd={(url) => setImages((p) => [...p, url].slice(0, MAX_PICTURES))} />
    </Screen>
  )
}
