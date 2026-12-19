import { useMemo, useState } from 'react'
import { Alert, Image, Pressable, TextInput, View } from 'react-native'
import { router, useLocalSearchParams } from 'expo-router'
import { Ionicons } from '@expo/vector-icons'
import { errorText } from '@/core/api'
import { SelectField } from '@/core/picker'
import { Button, Card, Empty, Notice, Screen, Txt, useColors } from '@/core/ui'
import { fonts, radius, space } from '@/core/theme'
import { EXAM_LABEL, addQuestions, fromPast, usePastFacets, usePastQuestions, usePastTopics, useQuizAction } from '@/features/teach/api'
import type { PastQuestion } from '@/features/teach/api'
import { Chips, QuestionView } from '@/features/teach/ui'

import { tr } from '@/core/i18n'
/**
 * WAEC / NECO / BECE / JAMB / Post-UTME past questions with answers and solutions.
 * Opened from a quiz (?examId=), questions can be ticked and added to it.
 */
export default function PastQuestionsScreen() {
  const params = useLocalSearchParams<{ examId?: string; subject?: string }>()
  const picking = !!params.examId
  const c = useColors()
  const facets = usePastFacets()
  const bodies = useMemo(() => [...new Set((facets.data?.subjects ?? []).map((s) => s.examBody))], [facets.data])
  const [body, setBody] = useState('')
  const subjects = useMemo(
    () =>
      [...new Map((facets.data?.subjects ?? []).filter((s) => !body || s.examBody === body).map((s) => [s.subject, s])).values()]
        .map((s) => ({ value: s.subject, label: s.subject }))
        .sort((a, b) => a.label.localeCompare(b.label)),
    [facets.data, body],
  )
  const [pickedSubject, setSubject] = useState('')
  // Until one is picked, start on the quiz's subject when it's in the bank.
  const subject = useMemo(() => {
    if (subjects.some((s) => s.value === pickedSubject)) return pickedSubject
    const want = params.subject?.toLowerCase()
    const match = want ? subjects.find((s) => s.value.toLowerCase() === want || s.value.toLowerCase().includes(want) || want.includes(s.value.toLowerCase())) : undefined
    return (match ?? subjects[0])?.value ?? ''
  }, [subjects, pickedSubject, params.subject])
  const topics = usePastTopics(body, subject).data?.topics ?? []
  const [topic, setTopic] = useState('')
  const [search, setSearch] = useState('')
  const [q, setQ] = useState('')
  const [page, setPage] = useState(1)
  const list = usePastQuestions({ examBody: body, subject, topic, q, year: '', page })
  const [picked, setPicked] = useState<Map<string, PastQuestion>>(new Map())
  const [open, setOpen] = useState<Set<string>>(new Set())
  const add = useQuizAction((qs: PastQuestion[]) => addQuestions(params.examId!, qs.map(fromPast).filter((x) => !!x), 'Past questions'))

  const toggle = (x: PastQuestion) =>
    setPicked((m) => {
      const n = new Map(m)
      if (n.has(x.id)) n.delete(x.id)
      else n.set(x.id, x)
      return n
    })

  const addPicked = async () => {
    try {
      await add.mutateAsync([...picked.values()])
      Alert.alert(tr('{{size}} question{{value}} added', { size: picked.size, value: picked.size === 1 ? '' : 's' }), undefined, [{ text: 'OK', onPress: () => router.back() }])
    } catch (e) {
      Alert.alert(tr('Couldn\'t add them'), errorText(e))
    }
  }

  if (facets.isFetched && !facets.data?.total) {
    return (
      <Screen edges={['bottom']}>
        <Empty icon={<Ionicons name="school-outline" size={36} color={c.muted} />} title={tr('The question bank is empty')} text={tr('Past questions show here once they’re loaded into Schola.')} />
      </Screen>
    )
  }

  const rows = list.data?.questions ?? []
  const pg = list.data?.pagination
  return (
    <Screen edges={['bottom']} refreshing={list.isRefetching} onRefresh={() => void list.refetch()}>
      {picking ? <Notice tone="primary" text={tr('Tick questions to add them to your quiz.')} /> : null}
      <Chips options={['', ...bodies]} value={body} onChange={(v) => { setBody(v); setTopic(''); setPage(1) }} label={(v) => (v ? EXAM_LABEL[v] ?? v : 'All exams')} />
      <Card>
        <SelectField label={tr('Subject')} value={subject} options={subjects} onChange={(v) => { setSubject(v); setTopic(''); setPage(1) }} searchable={subjects.length > 8} />
        {topics.length > 1 ? (
          <>
            <Txt variant="small" weight="medium" tone="muted">
              {tr('Topic')}
            </Txt>
            <Chips options={['', ...topics.map((t) => t.topic)]} value={topic} onChange={(v) => { setTopic(v); setPage(1) }} label={(v) => (v ? v : 'All topics')} />
          </>
        ) : null}
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: space(2), borderRadius: radius.md, borderWidth: 1, borderColor: c.border, paddingHorizontal: space(3) }}>
          <Ionicons name="search" size={18} color={c.muted} />
          <TextInput
            value={search}
            onChangeText={setSearch}
            onSubmitEditing={() => { setQ(search.trim()); setPage(1) }}
            returnKeyType="search"
            placeholder={tr('Search question text')}
            placeholderTextColor={c.muted}
            style={{ flex: 1, minHeight: 44, color: c.text, fontFamily: fonts.regular, fontSize: 16 }}
          />
          {q ? (
            <Pressable onPress={() => { setSearch(''); setQ(''); setPage(1) }} hitSlop={8}>
              <Ionicons name="close-circle" size={18} color={c.muted} />
            </Pressable>
          ) : null}
        </View>
      </Card>

      {list.isLoading ? (
        <Txt tone="muted">{tr('Loading…')}</Txt>
      ) : list.isError ? (
        <Notice tone="danger" text={errorText(list.error, "Couldn't load questions")} />
      ) : !rows.length ? (
        <Empty title={tr('No questions match')} text={tr('Try another exam, topic or search.')} />
      ) : (
        <>
          <Txt variant="small" tone="muted">
            {tr('{{value}} question{{value2}}', { value: pg?.totalDocs ?? rows.length, value2: pg?.totalDocs === 1 ? '' : 's' })}
          </Txt>
          {rows.map((x, i) => {
            const keys = Object.keys(x.options).sort()
            const opts = keys.map((k) => x.options[k])
            const answer = x.correctAnswer ? x.options[x.correctAnswer] : undefined
            const shown = picking || open.has(x.id)
            const on = picked.has(x.id)
            const usable = !!fromPast(x)
            return (
              <Card key={x.id} style={picking && on ? { borderWidth: 1, borderColor: c.primary } : undefined}>
                <View style={{ flexDirection: 'row', gap: space(2) }}>
                  {picking ? (
                    <Pressable onPress={() => usable && toggle(x)} disabled={!usable} accessibilityRole="checkbox" accessibilityState={{ checked: on, disabled: !usable }} hitSlop={8}>
                      <Ionicons name={on ? 'checkbox' : 'square-outline'} size={24} color={on ? c.primary : c.muted} />
                    </Pressable>
                  ) : null}
                  <View style={{ flex: 1, gap: space(2) }}>
                    <QuestionView
                      n={(page - 1) * 20 + i + 1}
                      meta={[EXAM_LABEL[x.examBody] ?? x.examBody, x.examYear, x.topic].filter(Boolean).join(' · ')}
                      text={x.questionText}
                      options={opts}
                      answer={shown ? answer : undefined}
                      explanation={shown ? x.solution : null}
                    />
                    {x.imageUrl ? <Image source={{ uri: x.imageUrl }} style={{ width: '100%', height: 180, borderRadius: radius.md }} resizeMode="contain" /> : null}
                    {!picking ? (
                      <Pressable
                        onPress={() =>
                          setOpen((s) => {
                            const n = new Set(s)
                            if (n.has(x.id)) n.delete(x.id)
                            else n.add(x.id)
                            return n
                          })
                        }
                        accessibilityRole="button"
                      >
                        <Txt variant="small" weight="semibold" style={{ color: c.primary }}>
                          {shown ? 'Hide answer' : 'Show answer'}
                        </Txt>
                      </Pressable>
                    ) : !usable ? (
                      <Txt variant="small" tone="muted">
                        {tr('No answer key, can’t be added.')}
                      </Txt>
                    ) : null}
                  </View>
                </View>
              </Card>
            )
          })}
          <View style={{ flexDirection: 'row', gap: space(2) }}>
            <Button title={tr('Previous')} variant="outline" disabled={page <= 1} onPress={() => setPage((p) => p - 1)} style={{ flex: 1 }} />
            <Button title={tr('Next')} variant="outline" disabled={!pg?.hasNextPage} onPress={() => setPage((p) => p + 1)} style={{ flex: 1 }} />
          </View>
        </>
      )}

      {picking ? <Button title={picked.size ? tr('Add {{size}} to the quiz', { size: picked.size }) : tr('Tick questions to add')} disabled={!picked.size} loading={add.isPending} onPress={() => void addPicked()} /> : null}
    </Screen>
  )
}
