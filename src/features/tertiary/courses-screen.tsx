import { useState } from 'react'
import { View } from 'react-native'
import { router } from 'expo-router'
import { Ionicons } from '@expo/vector-icons'
import { errorText } from '@/core/api'
import { SelectField } from '@/core/picker'
import { Badge, Button, Card, Empty, Notice, Screen, Txt, useColors } from '@/core/ui'
import { space } from '@/core/theme'
import { SHEET_STATUS, useMyCourses, useRegistrations, useSemesters, useSheetsBoard, useTertiaryStatus } from './api'

type IconName = React.ComponentProps<typeof Ionicons>['name']

/** Tertiary staff: the courses they teach this semester, plus advising and results approval if they do those. */
export function TertiaryCoursesScreen() {
  const c = useColors()
  const status = useTertiaryStatus().data
  const [semesterId, setSemesterId] = useState('')
  const semesters = useSemesters()
  const courses = useMyCourses(semesterId)
  const advising = useRegistrations({ semesterId, status: 'SUBMITTED', search: '' }, !!(status?.adviser || status?.examOfficer))
  const board = useSheetsBoard(semesterId, !!status?.examOfficer)
  const semester = courses.data?.semester

  return (
    <Screen
      refreshing={courses.isRefetching}
      onRefresh={() => {
        void courses.refetch()
        void semesters.refetch()
        if (status?.adviser || status?.examOfficer) void advising.refetch()
        if (status?.examOfficer) void board.refetch()
      }}
    >
      <View>
        <Txt variant="display">Courses</Txt>
        <Txt tone="muted">Enter CA and exam scores for the courses you teach.</Txt>
      </View>

      <Card>
        <SelectField label="Semester" value={semesterId} options={semesters.options} onChange={setSemesterId} />
      </Card>

      {status?.adviser || status?.examOfficer ? (
        <Shortcut
          icon="people-outline"
          title="Course advising"
          text={
            advising.data?.counts.SUBMITTED
              ? `${advising.data.counts.SUBMITTED} registration${advising.data.counts.SUBMITTED === 1 ? '' : 's'} waiting for you`
              : 'Check and approve students’ course registrations'
          }
          count={advising.data?.counts.SUBMITTED ?? 0}
          onPress={() => router.push({ pathname: '/tertiary/advising', params: { semesterId } })}
        />
      ) : null}
      {status?.examOfficer ? (
        <Shortcut
          icon="ribbon-outline"
          title="Results approval"
          text={
            board.data?.counts.SUBMITTED
              ? `${board.data.counts.SUBMITTED} course${board.data.counts.SUBMITTED === 1 ? '' : 's'} waiting for approval`
              : board.data?.semester?.resultsReleased
                ? 'Results are released to students'
                : 'Approve scores and release results'
          }
          count={board.data?.counts.SUBMITTED ?? 0}
          onPress={() => router.push({ pathname: '/tertiary/results', params: { semesterId } })}
        />
      ) : null}

      <Txt variant="title" style={{ marginTop: space(2) }}>
        My courses{semester ? ` · ${semester.name}` : ''}
      </Txt>
      {courses.isLoading ? (
        <Txt tone="muted">Loading…</Txt>
      ) : courses.isError ? (
        <>
          <Notice tone="danger" text={errorText(courses.error, "Couldn't load your courses")} />
          <Button title="Try again" variant="outline" onPress={() => void courses.refetch()} />
        </>
      ) : !courses.data?.courses.length ? (
        <Empty
          icon={<Ionicons name="book-outline" size={36} color={c.muted} />}
          title={semester ? 'No courses this semester' : 'No current semester'}
          text={semester ? `You aren’t allocated to any course in ${semester.name}.` : 'Your school hasn’t set a current semester yet.'}
        />
      ) : (
        courses.data.courses.map((co) => {
          const st = SHEET_STATUS[co.status]
          return (
            <Card
              key={co.courseId}
              onPress={() => router.push({ pathname: '/tertiary/sheet/[courseId]', params: { courseId: co.courseId, semesterId: semester!.id, title: co.code } })}
            >
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: space(3) }}>
                <View style={{ width: 44, height: 44, borderRadius: 12, backgroundColor: c.primarySoft, alignItems: 'center', justifyContent: 'center' }}>
                  <Ionicons name="book-outline" size={20} color={c.primary} />
                </View>
                <View style={{ flex: 1, gap: 2 }}>
                  <Txt weight="semibold">{co.code}</Txt>
                  <Txt variant="small" tone="muted" numberOfLines={1}>
                    {co.title}
                  </Txt>
                  <Txt variant="small" tone="muted">
                    {co.students} student{co.students === 1 ? '' : 's'} · {co.creditUnits} units{co.isCoordinator ? ' · Coordinator' : ''}
                  </Txt>
                </View>
                <View style={{ alignItems: 'flex-end', gap: 4 }}>
                  <Badge label={st.label} tone={st.tone} />
                  <Ionicons name="chevron-forward" size={18} color={c.muted} />
                </View>
              </View>
              {co.status === 'DRAFT' && co.returnNote ? <Notice text={`Returned: ${co.returnNote}`} /> : null}
            </Card>
          )
        })
      )}
    </Screen>
  )
}

function Shortcut({ icon, title, text, count, onPress }: { icon: IconName; title: string; text: string; count: number; onPress: () => void }) {
  const c = useColors()
  return (
    <Card onPress={onPress}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: space(3) }}>
        <Ionicons name={icon} size={22} color={c.primary} />
        <View style={{ flex: 1 }}>
          <Txt weight="semibold">{title}</Txt>
          <Txt variant="small" tone={count ? 'warning' : 'muted'}>
            {text}
          </Txt>
        </View>
        {count ? <Badge label={String(count)} tone="warning" /> : null}
        <Ionicons name="chevron-forward" size={18} color={c.muted} />
      </View>
    </Card>
  )
}
