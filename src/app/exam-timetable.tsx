import { useState } from 'react'
import { Pressable, View } from 'react-native'
import { Ionicons } from '@expo/vector-icons'
import { useQuery } from '@tanstack/react-query'
import { errorText, get } from '@/core/api'
import { Card, Empty, Loading, Notice, Screen, Txt, useColors } from '@/core/ui'
import { radius, space } from '@/core/theme'

import { tr } from '@/core/i18n'

interface Row {
  id: string
  timetable: string
  date: string
  startTime: string
  endTime: string
  className: string
  subject: string
  title: string
  room: string | null
}

const localKey = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
const dayLabel = (d: string) => new Date(`${d}T12:00:00`).toLocaleDateString(undefined, { weekday: 'long', day: 'numeric', month: 'short' })

/** Published exam timetables: where I invigilate, and my classes' papers. */
export default function MyExamTimetableScreen() {
  const c = useColors()
  const [tab, setTab] = useState<'duties' | 'classes'>('duties')
  const q = useQuery({ queryKey: ['my-exam-timetable'], queryFn: () => get<{ duties: Row[]; myClasses: Row[] }>('/staff/exam-timetable') })
  const rows = (tab === 'duties' ? q.data?.duties : q.data?.myClasses) ?? []
  const days = new Map<string, Row[]>()
  for (const r of rows) days.set(r.date, [...(days.get(r.date) ?? []), r])
  const today = localKey()

  const seg = (k: 'duties' | 'classes', label: string) => (
    <Pressable
      key={k}
      onPress={() => setTab(k)}
      accessibilityRole="tab"
      accessibilityState={{ selected: tab === k }}
      style={{ flex: 1, paddingVertical: space(2), borderRadius: radius.sm, backgroundColor: tab === k ? c.primary : 'transparent', alignItems: 'center' }}
    >
      <Txt variant="small" weight="semibold" style={{ color: tab === k ? c.white : c.text }}>
        {label}
      </Txt>
    </Pressable>
  )

  return (
    <Screen edges={['bottom']} refreshing={q.isRefetching} onRefresh={() => void q.refetch()}>
      <View style={{ flexDirection: 'row', padding: space(1), borderRadius: radius.md, borderWidth: 1, borderColor: c.border, backgroundColor: c.card }}>
        {seg('duties', tr('My invigilation ({{n}})', { n: q.data?.duties.length ?? 0 }))}
        {seg('classes', tr('My classes ({{n}})', { n: q.data?.myClasses.length ?? 0 }))}
      </View>
      {q.error ? <Notice tone="danger" text={errorText(q.error, "Couldn't load the exam timetable")} /> : null}
      {q.isLoading ? (
        <Loading />
      ) : !rows.length ? (
        <Empty
          title={tab === 'duties' ? tr('No invigilation duties') : tr('No papers for your classes')}
          text={tr('Nothing published yet. You are told when the exam timetable is out.')}
          icon={<Ionicons name="calendar-outline" size={28} color={c.muted} />}
        />
      ) : (
        [...days.entries()].map(([day, list]) => (
          <Card key={day} style={{ gap: space(2), opacity: day < today ? 0.6 : 1 }}>
            <Txt weight="semibold" tone={day === today ? 'primary' : 'default'}>
              {day === today ? `${dayLabel(day)} · ${tr('Today')}` : dayLabel(day)}
            </Txt>
            {list.map((r) => (
              <View key={r.id} style={{ flexDirection: 'row', gap: space(3), paddingTop: space(1.5), borderTopWidth: 1, borderTopColor: c.border }}>
                <View style={{ width: 92 }}>
                  <Txt variant="small" tone="muted">{`${r.startTime}–${r.endTime}`}</Txt>
                </View>
                <View style={{ flex: 1 }}>
                  <Txt weight="medium">{`${r.subject} · ${r.className}`}</Txt>
                  <Txt variant="small" tone="muted">
                    {[r.room ? tr('Room: {{room}}', { room: r.room }) : null, r.timetable].filter(Boolean).join(' · ')}
                  </Txt>
                </View>
              </View>
            ))}
          </Card>
        ))
      )}
    </Screen>
  )
}
