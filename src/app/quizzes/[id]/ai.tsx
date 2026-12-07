import { useState } from 'react'
import { Alert, Pressable, View } from 'react-native'
import { router, useLocalSearchParams } from 'expo-router'
import { Ionicons } from '@expo/vector-icons'
import { errorText } from '@/core/api'
import { Button, Card, Field, Notice, Screen, Txt, useColors } from '@/core/ui'
import { space } from '@/core/theme'
import { addQuestions, classLevelOf, generateQuestions, useAiStatus, useQuizAction, useScheme } from '@/features/teach/api'
import type { GenQuestion } from '@/features/teach/api'
import { Chips, QuestionView } from '@/features/teach/ui'

const LEVELS = ['easy', 'medium', 'hard'] as const

/** AI writes objective questions on a curriculum topic; the teacher keeps the ones they like. */
export default function AiQuestionsScreen() {
  const p = useLocalSearchParams<{ id: string; subject?: string; className?: string; topic?: string }>()
  const c = useColors()
  const classLevel = classLevelOf(p.className) || 'SSS 1'
  const subject = p.subject ?? ''
  const [term, setTerm] = useState(1)
  const scheme = useScheme({ classLevel, subject, term })
  const topics = [...new Set((scheme.data?.weeks ?? []).map((w) => w.topic).filter(Boolean))]
  const [topic, setTopic] = useState(p.topic ?? '')
  const [difficulty, setDifficulty] = useState<(typeof LEVELS)[number]>('medium')
  const [count, setCount] = useState(10)
  const style = classLevel.startsWith('JSS') ? 'BECE' : classLevel.startsWith('SSS') ? 'WAEC' : undefined
  const [examStyle, setExamStyle] = useState<string>(style ?? 'None')
  const ai = useAiStatus()
  const [busy, setBusy] = useState(false)
  const [result, setResult] = useState<{ questions: GenQuestion[]; cached: boolean; canGenerateMore: boolean } | null>(null)
  const [keep, setKeep] = useState<Set<number>>(new Set())
  const save = useQuizAction((qs: GenQuestion[]) => addQuestions(p.id, qs.map((q) => ({ ...q, type: 'OBJECTIVE' as const })), topic ? `Objective: ${topic}` : undefined))

  const run = async (fresh = false) => {
    if (!topic.trim()) return Alert.alert('Choose a topic', 'Tap one from the curriculum or type your own.')
    setBusy(true)
    try {
      const r = await generateQuestions({ classLevel, subject, topic: topic.trim(), difficulty, count, examStyle: examStyle === 'None' ? undefined : examStyle, fresh })
      const qs = r.data.questions.filter((q) => q.type === 'OBJECTIVE' && q.answer)
      setResult({ questions: qs, cached: r.cached, canGenerateMore: r.canGenerateMore })
      setKeep(new Set(qs.map((_, i) => i)))
      void ai.refetch()
    } catch (e) {
      Alert.alert("Couldn't generate questions", errorText(e))
    } finally {
      setBusy(false)
    }
  }

  const add = async () => {
    const chosen = result?.questions.filter((_, i) => keep.has(i)) ?? []
    if (!chosen.length) return Alert.alert('Tick the questions to add')
    try {
      await save.mutateAsync(chosen)
      Alert.alert(`${chosen.length} question${chosen.length === 1 ? '' : 's'} added`, undefined, [{ text: 'OK', onPress: () => router.back() }])
    } catch (e) {
      Alert.alert("Couldn't add them", errorText(e))
    }
  }

  return (
    <Screen edges={['bottom']}>
      {ai.data && !ai.data.configured ? <Notice tone="danger" text="AI isn’t set up for your school yet." /> : null}
      <Card>
        <Txt tone="muted">
          {subject} · {classLevel}
          {ai.data ? ` · ${ai.data.remainingToday} AI requests left today` : ''}
        </Txt>
        <Txt variant="small" weight="medium" tone="muted">
          Curriculum term
        </Txt>
        <Chips options={[1, 2, 3]} value={term} onChange={setTerm} label={(t) => `Term ${t}`} />
        {topics.length ? (
          <>
            <Txt variant="small" weight="medium" tone="muted">
              Topics in the scheme of work
            </Txt>
            <Chips options={topics} value={topic} onChange={setTopic} wrap />
          </>
        ) : scheme.isFetched ? (
          <Txt variant="small" tone="muted">
            No scheme of work for this term yet. Type a topic below.
          </Txt>
        ) : null}
        <Field label="Topic" value={topic} onChangeText={setTopic} placeholder="e.g. Simple interest" />
      </Card>
      <Card>
        <Txt variant="small" weight="medium" tone="muted">
          Difficulty
        </Txt>
        <Chips options={[...LEVELS]} value={difficulty} onChange={setDifficulty} label={(v) => v[0].toUpperCase() + v.slice(1)} />
        <Txt variant="small" weight="medium" tone="muted">
          How many
        </Txt>
        <Chips options={[5, 10, 15, 20]} value={count} onChange={setCount} />
        <Txt variant="small" weight="medium" tone="muted">
          Style
        </Txt>
        <Chips options={['None', 'WAEC', 'NECO', 'BECE', 'JAMB']} value={examStyle} onChange={setExamStyle} label={(v) => (v === 'None' ? 'Classroom' : v)} />
      </Card>
      <Button title={busy ? 'Writing questions…' : 'Generate questions'} loading={busy} icon={<Ionicons name="sparkles" size={16} color={c.white} />} onPress={() => void run()} />

      {result ? (
        <>
          <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
            <Txt variant="title">
              {keep.size} of {result.questions.length} ticked
            </Txt>
            {result.canGenerateMore ? <Button title="Different set" variant="ghost" onPress={() => void run(true)} /> : null}
          </View>
          {result.cached ? <Txt variant="small" tone="muted">From the saved library (didn’t use an AI request).</Txt> : null}
          <Txt variant="small" tone="muted">
            Check each one: AI can make mistakes. Untick any you don’t want.
          </Txt>
          {result.questions.map((q, i) => {
            const on = keep.has(i)
            return (
              <Pressable
                key={`${i}-${q.text}`}
                onPress={() =>
                  setKeep((s) => {
                    const n = new Set(s)
                    if (n.has(i)) n.delete(i)
                    else n.add(i)
                    return n
                  })
                }
                accessibilityRole="checkbox"
                accessibilityState={{ checked: on }}
              >
                <Card style={{ borderWidth: 1, borderColor: on ? c.primary : c.border, opacity: on ? 1 : 0.6 }}>
                  <View style={{ flexDirection: 'row', gap: space(2) }}>
                    <Ionicons name={on ? 'checkbox' : 'square-outline'} size={22} color={on ? c.primary : c.muted} />
                    <View style={{ flex: 1 }}>
                      <QuestionView n={i + 1} text={q.text} options={q.options} answer={q.answer} explanation={q.explanation} />
                    </View>
                  </View>
                </Card>
              </Pressable>
            )
          })}
          <Button title={`Add ${keep.size} to the quiz`} disabled={!keep.size} loading={save.isPending} onPress={() => void add()} />
        </>
      ) : null}
    </Screen>
  )
}
