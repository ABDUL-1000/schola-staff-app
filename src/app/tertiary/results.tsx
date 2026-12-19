import { useState } from 'react'
import { Alert, Pressable, ScrollView, TextInput, View } from 'react-native'
import { router, useLocalSearchParams } from 'expo-router'
import { Ionicons } from '@expo/vector-icons'
import { errorText } from '@/core/api'
import { confirm } from '@/core/confirm'
import { SelectField } from '@/core/picker'
import { Badge, Button, Card, Empty, Notice, Screen, Txt, useColors } from '@/core/ui'
import { fonts, radius, space } from '@/core/theme'
import { SHEET_STATUS, useSemesters, useSheetsBoard, useTertiaryAction } from '@/features/tertiary/api'
import type { SheetStatus } from '@/features/tertiary/api'

import { tr } from '@/core/i18n'
const FILTERS: SheetStatus[] = ['SUBMITTED', 'DRAFT', 'APPROVED']

/** Exam officer: every course's score sheet, approval, and releasing a semester's results. */
export default function ResultsApprovalScreen() {
  const c = useColors()
  const params = useLocalSearchParams<{ semesterId?: string }>()
  const [semesterId, setSemesterId] = useState(params.semesterId ?? '')
  const [status, setStatus] = useState<SheetStatus | ''>('SUBMITTED')
  const [search, setSearch] = useState('')
  const semesters = useSemesters()
  const q = useSheetsBoard(semesterId)
  const release = useTertiaryAction<{ id: string; released: boolean }>('post', (b) => `/semesters/${b.id}/release`)
  const d = q.data
  const total = d?.sheets.length ?? 0
  const approved = d?.counts.APPROVED ?? 0
  const s = search.trim().toLowerCase()
  const sheets = (d?.sheets ?? []).filter((x) => (!status || x.status === status) && (!s || `${x.code} ${x.title}`.toLowerCase().includes(s)))

  const toggleRelease = async () => {
    const sem = d?.semester
    if (!sem) return
    const ok = sem.resultsReleased
      ? await confirm(tr('Hide results from students?'), tr('Students will stop seeing this semester’s results until you release them again.'), tr('Hide results'))
      : await confirm(
          tr('Release {{name}} results?', { name: sem.name }),
          tr('{{approved}} of {{total}} courses are approved. Students will see their approved results, GPA and CGPA. Courses approved later show up as they’re approved.', { approved: approved, total: total }),
          tr('Release'),
          false,
        )
    if (!ok) return
    try {
      await release.mutateAsync({ id: sem.id, released: !sem.resultsReleased })
      Alert.alert(sem.resultsReleased ? tr('Results hidden') : tr('Results released'), sem.resultsReleased ? tr('Students no longer see them.') : tr('Students can now see their results.'))
    } catch (e) {
      Alert.alert(tr('Something went wrong'), errorText(e))
    }
  }

  return (
    <Screen edges={['bottom']} refreshing={q.isRefetching} onRefresh={() => void q.refetch()}>
      <Card>
        <SelectField label={tr('Semester')} value={semesterId} options={semesters.options} onChange={setSemesterId} />
      </Card>

      {d?.semester ? (
        <Card style={{ flexDirection: 'row', alignItems: 'center', gap: space(3) }}>
          <Ionicons name={d.semester.resultsReleased ? 'eye' : 'eye-off-outline'} size={22} color={d.semester.resultsReleased ? c.success : c.muted} />
          <View style={{ flex: 1 }}>
            <Txt weight="semibold">{d.semester.resultsReleased ? 'Released to students' : 'Not released yet'}</Txt>
            <Txt variant="small" tone="muted">
              {tr('{{approved}} of {{total}} courses approved', { approved: approved, total: total })}
            </Txt>
          </View>
          <Button title={d.semester.resultsReleased ? tr('Hide') : tr('Release')} variant={d.semester.resultsReleased ? 'outline' : 'primary'} loading={release.isPending} onPress={() => void toggleRelease()} />
        </Card>
      ) : null}

      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: space(2) }}>
        {FILTERS.map((f) => {
          const on = status === f
          return (
            <Pressable
              key={f}
              onPress={() => setStatus(on ? '' : f)}
              accessibilityRole="button"
              accessibilityState={{ selected: on }}
              style={{ paddingHorizontal: space(3), height: 34, borderRadius: radius.pill, borderWidth: 1, borderColor: on ? c.primary : c.border, backgroundColor: on ? c.primarySoft : c.card, justifyContent: 'center' }}
            >
              <Txt variant="small" weight={on ? 'semibold' : 'regular'} style={{ color: on ? c.primary : c.muted }}>
                {SHEET_STATUS[f].label} · {d?.counts[f] ?? 0}
              </Txt>
            </Pressable>
          )
        })}
      </ScrollView>

      {total > 6 ? (
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: space(2), backgroundColor: c.card, borderRadius: radius.md, borderWidth: 1, borderColor: c.border, paddingHorizontal: space(3) }}>
          <Ionicons name="search" size={18} color={c.muted} />
          <TextInput value={search} onChangeText={setSearch} placeholder={tr('Course code or title')} placeholderTextColor={c.muted} autoCorrect={false} style={{ flex: 1, minHeight: 46, color: c.text, fontFamily: fonts.regular, fontSize: 16 }} />
        </View>
      ) : null}

      {q.isLoading ? (
        <Txt tone="muted">{tr('Loading…')}</Txt>
      ) : q.isError ? (
        <>
          <Notice tone="danger" text={errorText(q.error, "Couldn't load the score sheets")} />
          <Button title={tr('Try again')} variant="outline" onPress={() => void q.refetch()} />
        </>
      ) : !d?.semester ? (
        <Empty title={tr('No current semester')} text={tr('The school sets it under Academic setup → Semesters.')} />
      ) : !sheets.length ? (
        <Empty icon={<Ionicons name="ribbon-outline" size={36} color={c.muted} />} title={status === 'SUBMITTED' && total ? tr('Nothing waiting') : tr('Nothing here')} text={total ? undefined : tr('No courses have students or lecturers this semester yet.')} />
      ) : (
        sheets.map((x) => {
          const st = SHEET_STATUS[x.status]
          return (
            <Card key={x.courseId} onPress={() => router.push({ pathname: '/tertiary/sheet/[courseId]', params: { courseId: x.courseId, semesterId: d.semester!.id, title: x.code } })}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: space(3) }}>
                <View style={{ flex: 1, gap: 2 }}>
                  <Txt weight="semibold">{x.code}</Txt>
                  <Txt variant="small" tone="muted" numberOfLines={1}>
                    {x.title}
                  </Txt>
                  <Txt variant="small" tone="muted" numberOfLines={1}>
                    {tr('{{students}} students · {{value}}', { students: x.students, value: x.lecturers.join(', ') || tr('No lecturer allocated') })}
                  </Txt>
                  {x.status === 'SUBMITTED' && x.submittedBy ? (
                    <Txt variant="small" tone="warning">
                      {tr('Submitted by {{submittedBy}}', { submittedBy: x.submittedBy })}
                    </Txt>
                  ) : null}
                </View>
                <View style={{ alignItems: 'flex-end', gap: 4 }}>
                  <Badge label={st.label} tone={st.tone} />
                  <Ionicons name="chevron-forward" size={18} color={c.muted} />
                </View>
              </View>
            </Card>
          )
        })
      )}
    </Screen>
  )
}
