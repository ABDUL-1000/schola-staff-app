import { useState } from 'react'
import { View } from 'react-native'
import { router } from 'expo-router'
import { Ionicons } from '@expo/vector-icons'
import { errorText } from '@/core/api'
import { SelectField } from '@/core/picker'
import { Badge, Button, Card, Empty, Notice, Screen, Txt, useColors } from '@/core/ui'
import { space } from '@/core/theme'
import { SHEET_STATUS, useMyCourses, useRegistrations, useSemesters, useSheetsBoard, useTertiaryStatus } from './api'

import { tr } from '@/core/i18n'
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
        <Txt variant="display">{tr('Courses')}</Txt>
        <Txt tone="muted">{tr('Enter CA and exam scores for the courses you teach.')}</Txt>
      </View>

      <Card>
        <SelectField label={tr('Semester')} value={semesterId} options={semesters.options} onChange={setSemesterId} />
      </Card>

      {status?.adviser || status?.examOfficer ? (
        <Shortcut
          icon="people-outline"
          title={tr('Course advising')}
          text={
            advising.data?.counts.SUBMITTED
              ? tr('{{SUBMITTED}} registration{{value}} waiting for you', { SUBMITTED: advising.data.counts.SUBMITTED, value: advising.data.counts.SUBMITTED === 1 ? '' : 's' })
              : tr('Check and approve students’ course registrations')
          }
          count={advising.data?.counts.SUBMITTED ?? 0}
          onPress={() => router.push({ pathname: '/tertiary/advising', params: { semesterId } })}
        />
      ) : null}
      {status?.examOfficer ? (
        <Shortcut
          icon="ribbon-outline"
          title={tr('Results approval')}
          text={
            board.data?.counts.SUBMITTED
              ? tr('{{SUBMITTED}} course{{value}} waiting for approval', { SUBMITTED: board.data.counts.SUBMITTED, value: board.data.counts.SUBMITTED === 1 ? '' : 's' })
              : board.data?.semester?.resultsReleased
                ? tr('Results are released to students')
                : tr('Approve scores and release results')
          }
          count={board.data?.counts.SUBMITTED ?? 0}
          onPress={() => router.push({ pathname: '/tertiary/results', params: { semesterId } })}
        />
      ) : null}

      <Txt variant="title" style={{ marginTop: space(2) }}>
        {tr('My courses{{value}}', { value: semester ? ` · ${semester.name}` : '' })}
      </Txt>
      {courses.isLoading ? (
        <Txt tone="muted">{tr('Loading…')}</Txt>
      ) : courses.isError ? (
        <>
          <Notice tone="danger" text={errorText(courses.error, "Couldn't load your courses")} />
          <Button title={tr('Try again')} variant="outline" onPress={() => void courses.refetch()} />
        </>
      ) : !courses.data?.courses.length ? (
        <Empty
          icon={<Ionicons name="book-outline" size={36} color={c.muted} />}
          title={semester ? tr('No courses this semester') : tr('No current semester')}
          text={semester ? tr('You aren’t allocated to any course in {{name}}.', { name: semester.name }) : tr('Your school hasn’t set a current semester yet.')}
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
                    {tr('{{students}} student{{value}} · {{creditUnits}} units{{value2}}', { students: co.students, value: co.students === 1 ? '' : 's', creditUnits: co.creditUnits, value2: co.isCoordinator ? tr('· Coordinator') : '' })}
                  </Txt>
                </View>
                <View style={{ alignItems: 'flex-end', gap: 4 }}>
                  <Badge label={st.label} tone={st.tone} />
                  <Ionicons name="chevron-forward" size={18} color={c.muted} />
                </View>
              </View>
              {co.status === 'DRAFT' && co.returnNote ? <Notice text={tr('Returned: {{returnNote}}', { returnNote: co.returnNote })} /> : null}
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
