import { useMemo, useState } from 'react'
import { Alert, Image, Linking, Pressable, View } from 'react-native'
import { Stack, router, useLocalSearchParams } from 'expo-router'
import { Ionicons } from '@expo/vector-icons'
import { useQueryClient } from '@tanstack/react-query'
import { errorText } from '@/core/api'
import { Badge, Button, Card, Field, Loading, Notice, Screen, Txt, useBottomSpace, useColors } from '@/core/ui'
import { radius, space } from '@/core/theme'
import { gradeAttempt, isManual, useMarkingAttempt, type MarkingQuestion } from '@/features/teach/api'
import { MathText } from '@/features/math/math-text'

import { tr } from '@/core/i18n'
const num = (v: unknown) => Number(v ?? 0) || 0
const fmt = (n: number) => String(Math.round(n * 100) / 100)
const isImage = (f: { fileUrl: string; mimeType?: string | null }) => (f.mimeType ? f.mimeType.startsWith('image/') : /\.(png|jpe?g|gif|webp)$/i.test(f.fileUrl))

/** Mark one student's written (theory) answers: a score and an optional remark per question. */
export default function MarkAnswersScreen() {
  const { attemptId } = useLocalSearchParams<{ id: string; attemptId: string }>()
  const c = useColors()
  const qc = useQueryClient()
  const bottom = useBottomSpace(space(4))
  const a = useMarkingAttempt(attemptId)
  const [scores, setScores] = useState<Record<string, string>>({})
  const [remarks, setRemarks] = useState<Record<string, string>>({})
  const [saving, setSaving] = useState(false)

  const questions = useMemo(() => {
    const out: MarkingQuestion[] = []
    for (const s of [...(a.data?.exam.sections ?? [])].sort((x, y) => x.orderIndex - y.orderIndex))
      for (const q of [...s.questions].sort((x, y) => x.orderIndex - y.orderIndex)) if (isManual(q.questionType)) out.push(q)
    return out
  }, [a.data])

  if (a.isLoading) return <Loading />
  if (a.isError || !a.data)
    return (
      <Screen edges={['bottom']}>
        <Notice tone="danger" text={errorText(a.error, "Couldn't load the answers")} />
        <Button title={tr('Try again')} variant="outline" onPress={() => void a.refetch()} />
      </Screen>
    )

  const attempt = a.data
  const answerOf = (qid: string) => attempt.answers.find((x) => x.questionId === qid)
  const scoreText = (q: MarkingQuestion) => scores[q.id] ?? (answerOf(q.id)?.manualScore != null ? fmt(num(answerOf(q.id)!.manualScore)) : '')
  const remarkText = (q: MarkingQuestion) => remarks[q.id] ?? answerOf(q.id)?.teacherRemark ?? ''
  const theoryTotal = questions.reduce((sum, q) => sum + (Number(scoreText(q)) || 0), 0)
  const theoryMax = questions.reduce((sum, q) => sum + num(q.allocatedScore), 0)
  const objective = num(attempt.objectiveScore)

  const save = async () => {
    const grades: { answerId: string; score: number; remark?: string }[] = []
    for (const [i, q] of questions.entries()) {
      const raw = scoreText(q).trim()
      const max = num(q.allocatedScore)
      if (raw === '') return Alert.alert(tr('Give every question a mark'), tr('Question {{n}} has no mark. Type 0 if the answer earns nothing.', { n: i + 1 }))
      const score = Number(raw)
      if (!Number.isFinite(score) || score < 0 || score > max) return Alert.alert(tr('Check the mark'), tr('Question {{n}} is out of {{max}}.', { n: i + 1, max: fmt(max) }))
      grades.push({ answerId: answerOf(q.id)?.id ?? q.id, score, remark: remarkText(q).trim() || undefined })
    }
    setSaving(true)
    try {
      await gradeAttempt(attemptId, grades)
      await qc.invalidateQueries({ queryKey: ['quiz'] })
      Alert.alert(tr('Marks saved'))
      router.back()
    } catch (e) {
      Alert.alert(tr('Couldn\'t save the marks'), errorText(e))
    } finally {
      setSaving(false)
    }
  }

  return (
    <View style={{ flex: 1, backgroundColor: c.appBg }}>
      <Stack.Screen options={{ title: attempt.student.fullname }} />
      <Screen edges={[]}>
        <Card>
          <Txt variant="title">{attempt.student.fullname}</Txt>
          <Txt tone="muted">{[attempt.student.regNumber, attempt.exam.title].filter(Boolean).join(' · ')}</Txt>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space(4), marginTop: space(2) }}>
            <Stat label={tr('Objective')} value={fmt(objective)} />
            <Stat label={tr('Theory')} value={`${fmt(theoryTotal)} / ${fmt(theoryMax)}`} />
            <Stat label={tr('Total')} value={`${fmt(objective + theoryTotal)} / ${fmt(num(attempt.exam.totalScore))}`} />
          </View>
        </Card>

        {!questions.length ? <Notice tone="primary" text={tr('There are no written answers to mark here.')} /> : null}
        {questions.map((q, i) => {
          const ans = answerOf(q.id)
          const max = num(q.allocatedScore)
          const pictures = (q.attachments ?? []).filter(isImage)
          const files = ans?.files ?? []
          return (
            <Card key={q.id}>
              <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: space(2) }}>
                <View style={{ flex: 1 }}>
                  <MathText text={`${i + 1}. ${q.text}`} />
                </View>
                <Badge label={tr('{{n}} marks', { n: fmt(max) })} tone="muted" />
              </View>
              {pictures.map((p) => (
                <Image key={p.fileUrl} source={{ uri: p.fileUrl }} resizeMode="contain" style={{ width: '100%', height: 170, borderRadius: radius.md, backgroundColor: '#fff' }} />
              ))}
              {q.explanation ? (
                <View style={{ backgroundColor: c.primarySoft, borderRadius: radius.md, padding: space(3), gap: 2 }}>
                  <Txt variant="small" weight="semibold" tone="primary">
                    {tr('Marking guide')}
                  </Txt>
                  <MathText text={q.explanation} size={13} />
                </View>
              ) : null}
              <View style={{ borderWidth: 1, borderColor: c.border, borderRadius: radius.md, padding: space(3), gap: space(2) }}>
                <Txt variant="small" weight="semibold" tone="muted">
                  {tr('Student’s answer')}
                </Txt>
                {ans?.answerText?.trim() ? <MathText text={ans.answerText} /> : !files.length ? <Txt tone="muted">{tr('No answer written')}</Txt> : null}
                {files.map((f) =>
                  isImage(f) ? (
                    <Image key={f.fileUrl} source={{ uri: f.fileUrl }} resizeMode="contain" style={{ width: '100%', height: 220, borderRadius: radius.md, backgroundColor: '#fff' }} />
                  ) : (
                    <Pressable key={f.fileUrl} onPress={() => void Linking.openURL(f.fileUrl)} style={{ flexDirection: 'row', alignItems: 'center', gap: space(2) }} accessibilityRole="link">
                      <Ionicons name="document-attach-outline" size={18} color={c.primary} />
                      <Txt tone="primary" numberOfLines={1} style={{ flex: 1 }}>
                        {f.fileName || tr('Open file')}
                      </Txt>
                    </Pressable>
                  ),
                )}
              </View>
              <View style={{ flexDirection: 'row', gap: space(2), alignItems: 'flex-end' }}>
                <View style={{ width: 110 }}>
                  <Field
                    label={tr('Mark (out of {{max}})', { max: fmt(max) })}
                    value={scoreText(q)}
                    onChangeText={(v) => setScores((p) => ({ ...p, [q.id]: v.replace(/[^0-9.]/g, '') }))}
                    keyboardType="decimal-pad"
                    maxLength={6}
                  />
                </View>
                <Button title="0" variant="outline" onPress={() => setScores((p) => ({ ...p, [q.id]: '0' }))} />
                <Button title={tr('Full')} variant="outline" onPress={() => setScores((p) => ({ ...p, [q.id]: fmt(max) }))} />
              </View>
              <Field label={tr('Remark (optional)')} value={remarkText(q)} onChangeText={(v) => setRemarks((p) => ({ ...p, [q.id]: v }))} maxLength={500} />
            </Card>
          )
        })}
      </Screen>
      {questions.length ? (
        <View style={{ padding: space(4), paddingBottom: bottom, borderTopWidth: 1, borderTopColor: c.border, backgroundColor: c.card }}>
          <Button title={tr('Save marks')} loading={saving} onPress={() => void save()} />
        </View>
      ) : null}
    </View>
  )
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <View>
      <Txt variant="small" tone="muted">
        {label}
      </Txt>
      <Txt weight="semibold">{value}</Txt>
    </View>
  )
}
