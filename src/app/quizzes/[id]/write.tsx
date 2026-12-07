import { useState } from 'react'
import { Alert, Pressable, View } from 'react-native'
import { router, useLocalSearchParams } from 'expo-router'
import { Ionicons } from '@expo/vector-icons'
import { errorText } from '@/core/api'
import { Button, Card, Field, Screen, Txt, useColors } from '@/core/ui'
import { space } from '@/core/theme'
import { addQuestions, useQuizAction } from '@/features/teach/api'
import { Chips } from '@/features/teach/ui'

/** Type one objective question: 2–5 options, tap the right one. */
export default function WriteQuestionScreen() {
  const { id } = useLocalSearchParams<{ id: string }>()
  const c = useColors()
  const [text, setText] = useState('')
  const [options, setOptions] = useState(['', '', '', ''])
  const [right, setRight] = useState(-1)
  const [explanation, setExplanation] = useState('')
  const [marks, setMarks] = useState(1)
  const save = useQuizAction((another: boolean) =>
    addQuestions(id, [
      { type: 'OBJECTIVE', text: text.trim(), options: options.map((o) => o.trim()).filter(Boolean), answer: options[right].trim(), explanation: explanation.trim() || undefined, marks },
    ]).then(() => another),
  )

  const reset = () => {
    setText('')
    setOptions(['', '', '', ''])
    setRight(-1)
    setExplanation('')
  }

  const submit = async (another: boolean) => {
    const filled = options.map((o) => o.trim())
    if (!text.trim()) return Alert.alert('Type the question')
    if (filled.filter(Boolean).length < 2) return Alert.alert('Add at least two options')
    if (right < 0 || !filled[right]) return Alert.alert('Tap the correct option', 'Tap the circle next to the right answer.')
    if (new Set(filled.filter(Boolean).map((o) => o.toLowerCase())).size !== filled.filter(Boolean).length) return Alert.alert('Two options are the same')
    try {
      await save.mutateAsync(another)
      if (another) {
        reset()
        Alert.alert('Question added', 'Write the next one.')
      } else router.back()
    } catch (e) {
      Alert.alert("Couldn't add the question", errorText(e))
    }
  }

  return (
    <Screen edges={['bottom']}>
      <Card>
        <Field label="Question" value={text} onChangeText={setText} multiline placeholder="e.g. What is 3/4 + 1/8?" style={{ minHeight: 90, textAlignVertical: 'top', paddingTop: space(3) }} />
      </Card>
      <Card>
        <Txt variant="small" weight="medium" tone="muted">
          Options (tap the circle for the right answer)
        </Txt>
        {options.map((o, i) => (
          <View key={i} style={{ flexDirection: 'row', alignItems: 'center', gap: space(2) }}>
            <Pressable onPress={() => setRight(i)} accessibilityRole="radio" accessibilityState={{ checked: right === i }} hitSlop={8}>
              <Ionicons name={right === i ? 'checkmark-circle' : 'ellipse-outline'} size={26} color={right === i ? c.success : c.muted} />
            </Pressable>
            <View style={{ flex: 1 }}>
              <Field label={`Option ${String.fromCharCode(65 + i)}`} value={o} onChangeText={(v) => setOptions((p) => p.map((x, j) => (j === i ? v : x)))} maxLength={500} />
            </View>
            {options.length > 2 ? (
              <Pressable
                onPress={() => {
                  setOptions((p) => p.filter((_, j) => j !== i))
                  setRight((r) => (r === i ? -1 : r > i ? r - 1 : r))
                }}
                hitSlop={8}
                accessibilityLabel="Remove option"
              >
                <Ionicons name="close-circle-outline" size={22} color={c.muted} />
              </Pressable>
            ) : null}
          </View>
        ))}
        {options.length < 5 ? <Button title="Add option" variant="ghost" onPress={() => setOptions((p) => [...p, ''])} /> : null}
      </Card>
      <Card>
        <Field label="Explanation (optional, students see it after)" value={explanation} onChangeText={setExplanation} multiline style={{ minHeight: 70, textAlignVertical: 'top', paddingTop: space(3) }} />
        <Txt variant="small" weight="medium" tone="muted">
          Marks
        </Txt>
        <Chips options={[1, 2, 3, 5]} value={marks} onChange={setMarks} />
      </Card>
      <Button title="Save and write another" variant="outline" loading={save.isPending && save.variables === true} onPress={() => void submit(true)} />
      <Button title="Save" loading={save.isPending && save.variables === false} onPress={() => void submit(false)} />
    </Screen>
  )
}
