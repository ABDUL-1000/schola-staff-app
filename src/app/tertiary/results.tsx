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
      ? await confirm('Hide results from students?', 'Students will stop seeing this semester’s results until you release them again.', 'Hide results')
      : await confirm(
          `Release ${sem.name} results?`,
          `${approved} of ${total} courses are approved. Students will see their approved results, GPA and CGPA. Courses approved later show up as they’re approved.`,
          'Release',
          false,
        )
    if (!ok) return
    try {
      await release.mutateAsync({ id: sem.id, released: !sem.resultsReleased })
      Alert.alert(sem.resultsReleased ? 'Results hidden' : 'Results released', sem.resultsReleased ? 'Students no longer see them.' : 'Students can now see their results.')
    } catch (e) {
      Alert.alert('Something went wrong', errorText(e))
    }
  }

  return (
    <Screen edges={['bottom']} refreshing={q.isRefetching} onRefresh={() => void q.refetch()}>
      <Card>
        <SelectField label="Semester" value={semesterId} options={semesters.options} onChange={setSemesterId} />
      </Card>

      {d?.semester ? (
        <Card style={{ flexDirection: 'row', alignItems: 'center', gap: space(3) }}>
          <Ionicons name={d.semester.resultsReleased ? 'eye' : 'eye-off-outline'} size={22} color={d.semester.resultsReleased ? c.success : c.muted} />
          <View style={{ flex: 1 }}>
            <Txt weight="semibold">{d.semester.resultsReleased ? 'Released to students' : 'Not released yet'}</Txt>
            <Txt variant="small" tone="muted">
              {approved} of {total} courses approved
            </Txt>
          </View>
          <Button title={d.semester.resultsReleased ? 'Hide' : 'Release'} variant={d.semester.resultsReleased ? 'outline' : 'primary'} loading={release.isPending} onPress={() => void toggleRelease()} />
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
          <TextInput value={search} onChangeText={setSearch} placeholder="Course code or title" placeholderTextColor={c.muted} autoCorrect={false} style={{ flex: 1, minHeight: 46, color: c.text, fontFamily: fonts.regular, fontSize: 16 }} />
        </View>
      ) : null}

      {q.isLoading ? (
        <Txt tone="muted">Loading…</Txt>
      ) : q.isError ? (
        <>
          <Notice tone="danger" text={errorText(q.error, "Couldn't load the score sheets")} />
          <Button title="Try again" variant="outline" onPress={() => void q.refetch()} />
        </>
      ) : !d?.semester ? (
        <Empty title="No current semester" text="The school sets it under Academic setup → Semesters." />
      ) : !sheets.length ? (
        <Empty icon={<Ionicons name="ribbon-outline" size={36} color={c.muted} />} title={status === 'SUBMITTED' && total ? 'Nothing waiting' : 'Nothing here'} text={total ? undefined : 'No courses have students or lecturers this semester yet.'} />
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
                    {x.students} students · {x.lecturers.join(', ') || 'No lecturer allocated'}
                  </Txt>
                  {x.status === 'SUBMITTED' && x.submittedBy ? (
                    <Txt variant="small" tone="warning">
                      Submitted by {x.submittedBy}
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
