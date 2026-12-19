import { useMemo, useState } from 'react'
import { Alert, Pressable, View } from 'react-native'
import { router } from 'expo-router'
import { Ionicons } from '@expo/vector-icons'
import { useQueryClient } from '@tanstack/react-query'
import { errorText } from '@/core/api'
import { SelectField } from '@/core/picker'
import { Badge, Button, Card, Empty, Notice, Screen, Txt, useColors } from '@/core/ui'
import { space } from '@/core/theme'
import { useTeaching } from '@/features/grading/api'
import { SCHEME_SOURCE, classLevelOf, generateScheme, useCurriculumSubjects, useLevels, useScheme } from '@/features/teach/api'
import { Chips } from '@/features/teach/ui'

import { tr } from '@/core/i18n'
/** The scheme of work (NERDC-based) week by week, with a shortcut to set a quiz on any topic. */
export default function CurriculumScreen() {
  const c = useColors()
  const qc = useQueryClient()
  const teaching = useTeaching()
  const levels = useLevels()
  const mine = teaching.subjects[0]
  // Until the teacher picks, show their own first class and subject.
  const [pickedLevel, setClassLevel] = useState('')
  const [pickedSubject, setSubject] = useState('')
  const [term, setTerm] = useState(1)
  const [open, setOpen] = useState<number | null>(null)
  const [drafting, setDrafting] = useState(false)

  const classLevel = pickedLevel || classLevelOf(mine?.className) || (levels.data?.[0]?.classLevel ?? '')
  const subjects = useCurriculumSubjects(classLevel)
  const subjectOptions = useMemo(() => (subjects.data ?? []).map((s) => ({ value: s.subject, label: s.subject, hint: s.termsWithScheme.length ? `Terms ${s.termsWithScheme.join(', ')}` : 'No scheme yet' })), [subjects.data])
  const subject = useMemo(() => {
    if (subjectOptions.some((o) => o.value === pickedSubject)) return pickedSubject
    const want = mine?.subjectName.toLowerCase()
    return (subjectOptions.find((o) => o.value.toLowerCase() === want) ?? subjectOptions[0])?.value ?? ''
  }, [subjectOptions, pickedSubject, mine])
  const scheme = useScheme({ classLevel, subject, term })
  const s = scheme.data

  const draft = async () => {
    setDrafting(true)
    try {
      await generateScheme({ classLevel, subject, term })
      await qc.invalidateQueries({ queryKey: ['curriculum'] })
    } catch (e) {
      Alert.alert(tr('Couldn\'t draft the scheme'), errorText(e))
    } finally {
      setDrafting(false)
    }
  }

  return (
    <Screen edges={['bottom']} refreshing={scheme.isRefetching} onRefresh={() => void scheme.refetch()}>
      <Card>
        <SelectField label={tr('Class level')} value={classLevel} options={(levels.data ?? []).map((l) => ({ value: l.classLevel, label: l.classLevel }))} onChange={setClassLevel} />
        <SelectField label={tr('Subject')} value={subject} options={subjectOptions} onChange={setSubject} searchable={subjectOptions.length > 8} />
        <Chips options={[1, 2, 3]} value={term} onChange={setTerm} label={(t) => `${['First', 'Second', 'Third'][t - 1]} term`} />
      </Card>

      {scheme.isLoading ? (
        <Txt tone="muted">{tr('Loading…')}</Txt>
      ) : scheme.isError ? (
        <Notice tone="danger" text={errorText(scheme.error, "Couldn't load the scheme")} />
      ) : !s ? (
        <>
          <Empty icon={<Ionicons name="library-outline" size={36} color={c.muted} />} title={tr('No scheme of work yet')} text={tr('There’s no {{subject}} scheme for {{classLevel}}, term {{term}}. AI can draft one from the NERDC curriculum.', { subject: subject, classLevel: classLevel, term: term })} />
          <Button title={drafting ? tr('Drafting…') : tr('Draft with AI')} loading={drafting} icon={<Ionicons name="sparkles" size={16} color={c.white} />} onPress={() => void draft()} />
        </>
      ) : (
        <>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: space(2) }}>
            <Badge label={SCHEME_SOURCE[s.source].label} tone={SCHEME_SOURCE[s.source].tone} />
            <Txt variant="small" tone="muted">
              {tr('{{length}} weeks', { length: s.weeks.length })}
            </Txt>
          </View>
          {s.source === 'AI_GENERATED' ? <Notice text={tr('Drafted by AI. Check it against your copy of the curriculum.')} /> : null}
          {s.weeks.map((w) => {
            const isOpen = open === w.weekNumber
            return (
              <Card key={w.weekNumber}>
                <Pressable onPress={() => setOpen(isOpen ? null : w.weekNumber)} accessibilityRole="button" style={{ flexDirection: 'row', alignItems: 'center', gap: space(3) }}>
                  <View style={{ width: 40, height: 40, borderRadius: 12, backgroundColor: c.primarySoft, alignItems: 'center', justifyContent: 'center' }}>
                    <Txt variant="small" weight="semibold" style={{ color: c.primary }}>
                      W{w.weekNumber}
                    </Txt>
                  </View>
                  <View style={{ flex: 1 }}>
                    <Txt weight="semibold">{w.topic}</Txt>
                    {w.subTopic ? (
                      <Txt variant="small" tone="muted" numberOfLines={isOpen ? undefined : 1}>
                        {w.subTopic}
                      </Txt>
                    ) : null}
                  </View>
                  <Ionicons name={isOpen ? 'chevron-up' : 'chevron-down'} size={18} color={c.muted} />
                </Pressable>
                {isOpen ? (
                  <View style={{ gap: space(2) }}>
                    {w.learningObjectives.length ? (
                      <>
                        <Txt variant="small" weight="semibold">
                          {tr('By the end, students should be able to:')}
                        </Txt>
                        {w.learningObjectives.map((o) => (
                          <Txt key={o} variant="small" tone="muted">
                            • {o}
                          </Txt>
                        ))}
                      </>
                    ) : null}
                    {w.suggestedActivities.length ? (
                      <>
                        <Txt variant="small" weight="semibold">
                          {tr('Activities')}
                        </Txt>
                        {w.suggestedActivities.map((a) => (
                          <Txt key={a} variant="small" tone="muted">
                            • {a}
                          </Txt>
                        ))}
                      </>
                    ) : null}
                    <Button
                      title={tr('Set a quiz on this topic')}
                      variant="outline"
                      icon={<Ionicons name="game-controller-outline" size={16} color={c.text} />}
                      onPress={() => router.push({ pathname: '/quizzes/new', params: { topic: w.topic, subject } })}
                    />
                  </View>
                ) : null}
              </Card>
            )
          })}
        </>
      )}
    </Screen>
  )
}
