import { useState } from 'react'
import { Linking, View } from 'react-native'
import { Stack, useLocalSearchParams } from 'expo-router'
import { Ionicons } from '@expo/vector-icons'
import { errorText } from '@/core/api'
import { Badge, Button, Card, Loading, Notice, Screen, Txt, useColors } from '@/core/ui'
import { space } from '@/core/theme'
import { useClassAnalysis, type Group, type Tally } from '@/features/attendance-calendar'
import { Chips } from '@/features/teach/ui'

import { tr } from '@/core/i18n'
const GROUP_LABEL: Record<Group, string> = { week: 'Weekly', month: 'Monthly', term: 'Whole term' }
const fmt = (p: number | null | undefined) => (p == null ? '—' : `${p}%`)
const day = (k: string) => new Date(`${k}T00:00:00Z`).toLocaleDateString(undefined, { day: 'numeric', month: 'short', timeZone: 'UTC' })
type Sort = 'name' | 'low'

/** A form class's attendance by week, month or term: boys, girls and the whole class, then each student. */
export default function AttendanceAnalysisScreen() {
  const { classId, name } = useLocalSearchParams<{ classId: string; name?: string }>()
  const c = useColors()
  const [group, setGroup] = useState<Group>('week')
  const [sort, setSort] = useState<Sort>('low')
  const q = useClassAnalysis(classId, group)
  const tone = (p: number | null | undefined) => (p == null ? c.muted : p >= 90 ? c.success : p >= 75 ? c.warning : c.danger)

  if (q.isLoading) return <Loading />
  if (q.isError || !q.data)
    return (
      <Screen edges={['bottom']}>
        <Notice tone="danger" text={errorText(q.error, "Couldn't load the analysis")} />
        <Button title={tr('Try again')} variant="outline" onPress={() => void q.refetch()} />
      </Screen>
    )
  const a = q.data
  const opened = (a.total?.daysOpen ?? 0) * a.sessionsPerDay
  const students = [...a.students].sort((x, y) => (sort === 'name' ? x.fullname.localeCompare(y.fullname) : (x.percent ?? 101) - (y.percent ?? 101)))
  const holidays = a.closed.filter((x) => x.reason !== 'Outside term')

  return (
    <Screen edges={['bottom']} refreshing={q.isRefetching} onRefresh={() => void q.refetch()}>
      <Stack.Screen options={{ title: name ?? a.class.name }} />
      <Txt tone="muted">
        {[a.term ? `${a.term.name}${a.term.session ? ` ${a.term.session}` : ''}` : null, `${day(a.from)} – ${day(a.to)}`].filter(Boolean).join(' · ')}
      </Txt>

      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space(2) }}>
        <Stat label={tr('Boys')} value={fmt(a.total?.boys.percent)} hint={tr('{{n}} on roll', { n: a.roll.boys })} color={tone(a.total?.boys.percent)} />
        <Stat label={tr('Girls')} value={fmt(a.total?.girls.percent)} hint={tr('{{n}} on roll', { n: a.roll.girls })} color={tone(a.total?.girls.percent)} />
        <Stat label={tr('Whole class')} value={fmt(a.total?.all.percent)} hint={tr('{{n}} on roll', { n: a.roll.total })} color={tone(a.total?.all.percent)} />
        <Stat
          label={tr('Times opened')}
          value={String(opened)}
          hint={a.total?.registersMissing ? tr('{{n}} not taken', { n: a.total.registersMissing }) : a.sessionsPerDay === 2 ? tr('Morning and afternoon') : tr('School days')}
          color={c.text}
        />
      </View>
      {a.termEnded && a.term ? (
        <Notice tone="warning" text={tr('{{term}} has ended, and the next term isn’t set up in Schola yet. Registers can’t be taken until the school adds the new session and its terms.', { term: a.term.name })} />
      ) : null}
      {a.total?.registersMissing ? <Notice tone="warning" text={tr('{{n}} register(s) not taken on school days. They aren’t counted against students.', { n: a.total.registersMissing })} /> : null}
      {holidays.length ? (
        <Txt variant="small" tone="muted">
          {tr('Closed (not counted): {{list}}', { list: [...new Set(holidays.map((h) => h.reason))].join(', ') })}
        </Txt>
      ) : null}

      <Chips options={['week', 'month', 'term'] as Group[]} value={group} onChange={setGroup} label={(g) => tr(GROUP_LABEL[g])} wrap />
      {!a.buckets.length ? <Txt tone="muted">{tr('No school days in this range yet.')}</Txt> : null}
      {a.buckets.map((b) => (
        <Card key={b.key}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: space(2) }}>
            <View style={{ flex: 1 }}>
              <Txt weight="semibold">{tr(b.label.replace(/\d+/g, '{{n}}'), { n: b.label.match(/\d+/)?.[0] })}</Txt>
              <Txt variant="small" tone="muted">
                {day(b.from)} – {day(b.to)} · {tr('{{n}} days open', { n: b.daysOpen })}
              </Txt>
            </View>
            <Txt variant="title" style={{ color: tone(b.all.percent) }}>
              {fmt(b.all.percent)}
            </Txt>
          </View>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space(4) }}>
            <Mini label={tr('Boys')} t={b.boys} color={tone(b.boys.percent)} />
            <Mini label={tr('Girls')} t={b.girls} color={tone(b.girls.percent)} />
            <View>
              <Txt variant="small" tone="muted">
                {tr('Registers')}
              </Txt>
              <Txt weight="semibold" style={{ color: b.registersMissing ? c.warning : c.text }}>
                {b.registersTaken}/{b.timesOpened}
              </Txt>
            </View>
            {b.averageAttendance != null ? (
              <View>
                <Txt variant="small" tone="muted">
                  {tr('Average present')}
                </Txt>
                <Txt weight="semibold">{b.averageAttendance}</Txt>
              </View>
            ) : null}
          </View>
        </Card>
      ))}

      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: space(2) }}>
        <Txt variant="title">{tr('Students ({{n}})', { n: a.students.length })}</Txt>
        <Chips options={['low', 'name'] as Sort[]} value={sort} onChange={setSort} label={(s) => (s === 'low' ? tr('Lowest first') : tr('A–Z'))} />
      </View>
      {students.map((s) => {
        const low = a.alertBelowPercent != null && s.percent != null && s.percent < a.alertBelowPercent
        return (
          <Card key={s.id} style={low ? { borderColor: c.danger, borderWidth: 1 } : undefined}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: space(3) }}>
              <View style={{ flex: 1, gap: 2 }}>
                <Txt weight="semibold" numberOfLines={1}>
                  {s.fullname}
                </Txt>
                <Txt variant="small" tone="muted">
                  {[
                    tr('Present {{p}}/{{m}}', { p: s.present, m: s.marks }),
                    s.late ? tr('Late {{n}}', { n: s.late }) : null,
                    s.absent ? tr('Absent {{n}}', { n: s.absent }) : null,
                    s.excused ? tr('Excused {{n}}', { n: s.excused }) : null,
                  ]
                    .filter(Boolean)
                    .join(' · ')}
                </Txt>
                {s.absentStreak >= 2 ? <Badge label={tr('Absent {{n}} days running', { n: s.absentStreak })} tone="danger" /> : null}
              </View>
              <Txt variant="title" style={{ color: tone(s.percent) }}>
                {fmt(s.percent)}
              </Txt>
            </View>
          </Card>
        )
      })}
      <Txt variant="small" tone="muted">
        {tr('Late counts as present. Excused counts as absent. Weekends, holidays and registers not taken are left out.')}
      </Txt>
      <Button
        title={tr('Print the register (web)')}
        variant="ghost"
        icon={<Ionicons name="print-outline" size={16} color={c.primary} />}
        onPress={() => void Linking.openURL('https://staff.schola.com.ng/dashboard/attendance')}
      />
    </Screen>
  )
}

function Stat({ label, value, hint, color }: { label: string; value: string; hint: string; color: string }) {
  return (
    <Card style={{ flexBasis: '47%', flexGrow: 1 }}>
      <Txt variant="small" tone="muted">
        {label}
      </Txt>
      <Txt variant="display" style={{ color }}>
        {value}
      </Txt>
      <Txt variant="small" tone="muted">
        {hint}
      </Txt>
    </Card>
  )
}

function Mini({ label, t, color }: { label: string; t: Tally; color: string }) {
  return (
    <View>
      <Txt variant="small" tone="muted">
        {label}
      </Txt>
      <Txt weight="semibold" style={{ color }}>
        {fmt(t.percent)}
      </Txt>
    </View>
  )
}
