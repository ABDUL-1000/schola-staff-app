import { useState } from 'react'
import { Alert, Image, Pressable, View } from 'react-native'
import { router, useLocalSearchParams } from 'expo-router'
import * as ImagePicker from 'expo-image-picker'
import { Ionicons } from '@expo/vector-icons'
import { errorText } from '@/core/api'
import { Button, Card, Screen, Txt, useColors } from '@/core/ui'
import { radius, space } from '@/core/theme'
import { addQuestions, uploadPicture, useQuizAction } from '@/features/teach/api'
import { Chips } from '@/features/teach/ui'
import { MathInput } from '@/features/math/math-input'
import { DiagramSheet } from '@/features/diagram/diagram-sheet'

import { tr } from '@/core/i18n'
const MAX_PICTURES = 6

type Kind = 'OBJECTIVE' | 'THEORY'
const KIND_LABEL: Record<Kind, string> = { OBJECTIVE: 'Objective', THEORY: 'Theory' }

/** Type one question. Objective: 2–5 options, tap the right one. Theory: students write the answer; you mark it. Equations, diagrams and pictures can go in. */
export default function WriteQuestionScreen() {
  const { id } = useLocalSearchParams<{ id: string }>()
  const c = useColors()
  const [kind, setKind] = useState<Kind>('OBJECTIVE')
  const [text, setText] = useState('')
  const [options, setOptions] = useState(['', '', '', ''])
  const [right, setRight] = useState(-1)
  const [explanation, setExplanation] = useState('')
  const [marks, setMarks] = useState(1)
  const [images, setImages] = useState<string[]>([])
  const [diagram, setDiagram] = useState(false)
  const [photoBusy, setPhotoBusy] = useState(false)
  const save = useQuizAction((another: boolean) =>
    addQuestions(id, [
      kind === 'THEORY'
        ? {
            type: 'THEORY',
            text: text.trim(),
            options: [],
            // The marking guide is kept as the explanation: you see it while marking; students see it once results are out.
            answer: explanation.trim(),
            explanation: explanation.trim() || undefined,
            marks,
            images: images.length ? images : undefined,
          }
        : {
            type: 'OBJECTIVE',
            text: text.trim(),
            options: options.map((o) => o.trim()).filter(Boolean),
            answer: options[right].trim(),
            explanation: explanation.trim() || undefined,
            marks,
            images: images.length ? images : undefined,
          },
    ]).then(() => another),
  )

  const reset = () => {
    setText('')
    setOptions(['', '', '', ''])
    setRight(-1)
    setExplanation('')
    setImages([])
  }

  const addPhoto = async () => {
    if (images.length >= MAX_PICTURES) return Alert.alert(tr('Enough pictures'), tr('A question can have up to {{MAX_PICTURES}} pictures.', { MAX_PICTURES: MAX_PICTURES }))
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

  const submit = async (another: boolean) => {
    const filled = options.map((o) => o.trim())
    if (!text.trim()) return Alert.alert(tr('Type the question'))
    if (kind === 'THEORY') {
      try {
        await save.mutateAsync(another)
        if (another) {
          reset()
          Alert.alert(tr('Question added'), tr('Write the next one.'))
        } else router.back()
      } catch (e) {
        Alert.alert(tr('Couldn\'t add the question'), errorText(e))
      }
      return
    }
    if (filled.filter(Boolean).length < 2) return Alert.alert(tr('Add at least two options'))
    if (right < 0 || !filled[right]) return Alert.alert(tr('Tap the correct option'), tr('Tap the circle next to the right answer.'))
    if (new Set(filled.filter(Boolean).map((o) => o.toLowerCase())).size !== filled.filter(Boolean).length) return Alert.alert(tr('Two options are the same'))
    try {
      await save.mutateAsync(another)
      if (another) {
        reset()
        Alert.alert(tr('Question added'), tr('Write the next one.'))
      } else router.back()
    } catch (e) {
      Alert.alert(tr('Couldn\'t add the question'), errorText(e))
    }
  }

  return (
    <Screen edges={['bottom']}>
      <Card>
        <Chips
          options={['OBJECTIVE', 'THEORY'] as Kind[]}
          value={kind}
          onChange={(k) => {
            setKind(k)
            setMarks(k === 'THEORY' ? 5 : 1)
          }}
          label={(k) => tr(KIND_LABEL[k])}
          wrap
        />
        <Txt variant="small" tone="muted">
          {kind === 'THEORY' ? tr('Students type their answer. You mark it after they submit.') : tr('Students pick one option. It is marked for you.')}
        </Txt>
      </Card>
      <Card>
        <MathInput
          label={tr('Question')}
          value={text}
          onChangeText={setText}
          multiline
          maxLength={4000}
          placeholder={tr('e.g. What is 3/4 + 1/8?')}
          extras={[
            { icon: 'shapes-outline', label: 'Diagram', onPress: () => (images.length >= MAX_PICTURES ? Alert.alert(tr('Enough pictures'), tr('A question can have up to {{MAX_PICTURES}} pictures.', { MAX_PICTURES: MAX_PICTURES })) : setDiagram(true)) },
            { icon: 'image-outline', label: 'Picture', onPress: () => void addPhoto(), busy: photoBusy },
          ]}
        />
        {images.length ? (
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space(2) }}>
            {images.map((src, i) => (
              <View key={src}>
                <Image source={{ uri: src }} resizeMode="contain" style={{ width: 130, height: 92, borderRadius: radius.md, borderWidth: 1, borderColor: c.border, backgroundColor: '#fff' }} />
                <Pressable
                  onPress={() => setImages((p) => p.filter((_, j) => j !== i))}
                  hitSlop={8}
                  accessibilityLabel={tr('Remove picture')}
                  style={{ position: 'absolute', top: -8, right: -8, backgroundColor: c.card, borderRadius: 12 }}
                >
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
      ) : null}
      <Card>
        <MathInput
          label={kind === 'THEORY' ? tr('Marking guide (optional, students see it after results)') : tr('Explanation (optional, students see it after)')}
          value={explanation}
          onChangeText={setExplanation}
          multiline
          maxLength={4000}
        />
        <Txt variant="small" weight="medium" tone="muted">
          {tr('Marks')}
        </Txt>
        <Chips options={kind === 'THEORY' ? [2, 3, 4, 5, 6, 8, 10, 15, 20] : [1, 2, 3, 5]} value={marks} onChange={setMarks} />
      </Card>
      <Button title={tr('Save and write another')} variant="outline" loading={save.isPending && save.variables === true} onPress={() => void submit(true)} />
      <Button title={tr('Save')} loading={save.isPending && save.variables === false} onPress={() => void submit(false)} />
      <DiagramSheet open={diagram} onClose={() => setDiagram(false)} onAdd={(url) => setImages((p) => [...p, url].slice(0, MAX_PICTURES))} />
    </Screen>
  )
}
