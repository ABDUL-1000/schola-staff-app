import { View } from 'react-native'
import { Stack, router, useLocalSearchParams } from 'expo-router'
import { Ionicons } from '@expo/vector-icons'
import { errorText } from '@/core/api'
import { Badge, Button, Card, Empty, Loading, Notice, Screen, Txt, useColors } from '@/core/ui'
import { space } from '@/core/theme'
import { isLocked, num, ordinal, useReportSheets } from '@/features/results/api'

/** The form teacher's class results for a term: positions, averages and grades. */
export default function ClassResultsScreen() {
  const { classId, termId, title } = useLocalSearchParams<{ classId: string; termId: string; title?: string }>()
  const c = useColors()
  const sheets = useReportSheets(termId, classId)

  if (sheets.isLoading) return <Loading label="Loading results…" />
  const list = sheets.data ?? []
  const published = list.some((s) => s.status === 'PUBLISHED')
  const toRate = list.filter((s) => !s.affectiveDomain || !s.formTeacherRemark).length

  return (
    <Screen edges={['bottom']} refreshing={sheets.isRefetching} onRefresh={() => void sheets.refetch()}>
      <Stack.Screen options={{ title: title ? `${title} results` : 'Class results' }} />
      {sheets.isError ? (
        <>
          <Notice tone="danger" text={errorText(sheets.error, "Couldn't load the results")} />
          <Button title="Try again" variant="outline" onPress={() => void sheets.refetch()} />
        </>
      ) : list.length === 0 ? (
        <Empty
          icon={<Ionicons name="ribbon-outline" size={36} color={c.muted} />}
          title="No results yet"
          text="Results show here after the school compiles the report sheets on the broadsheet. Ask the school office if you expected them."
        />
      ) : (
        <>
          <Txt tone="muted">
            {list.length} student{list.length === 1 ? '' : 's'} · {published ? 'published' : 'not published yet'}
            {toRate ? ` · ${toRate} still need${toRate === 1 ? 's' : ''} your ratings or remark` : ''}
          </Txt>
          {list.map((s) => (
            <Card
              key={s.id}
              onPress={() => router.push({ pathname: '/results/[classId]/[studentId]', params: { classId, studentId: s.student.id, termId, sheetId: s.id, title: s.student.fullname } })}
            >
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: space(3) }}>
                <View style={{ width: 42, alignItems: 'center' }}>
                  <Txt variant="title" tone="primary">
                    {ordinal(s.classPosition)}
                  </Txt>
                </View>
                <View style={{ flex: 1, gap: 2 }}>
                  <Txt weight="semibold" numberOfLines={1}>
                    {s.student.fullname}
                  </Txt>
                  <Txt variant="small" tone="muted">
                    Total {num(s.totalScoreObtained) ?? '–'} · Average {num(s.overallPercentage) ?? '–'}%
                  </Txt>
                  {isLocked(s) ? (
                    <Txt variant="small" tone="muted">
                      Published and locked
                    </Txt>
                  ) : !s.affectiveDomain || !s.formTeacherRemark ? (
                    <Txt variant="small" tone="warning">
                      Add ratings and your remark
                    </Txt>
                  ) : null}
                </View>
                <Badge label={s.overallGrade || '–'} tone={s.overallGrade?.startsWith('A') ? 'success' : s.overallGrade?.startsWith('F') ? 'danger' : 'primary'} />
                <Ionicons name="chevron-forward" size={18} color={c.muted} />
              </View>
            </Card>
          ))}
        </>
      )}
    </Screen>
  )
}
