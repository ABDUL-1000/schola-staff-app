import { useMemo, useState } from 'react'
import { FlatList, Pressable, View } from 'react-native'
import { Stack, router, useLocalSearchParams } from 'expo-router'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useNetInfo } from '@react-native-community/netinfo'
import { APIError, api, errorText } from '@/core/api'
import { dayKey, loadRegister } from '@/features/register'
import type { Status } from '@/features/register'
import { enqueue } from '@/core/offline-queue'
import { useAuth } from '@/core/auth'
import { timeProof } from '@/features/offline-clock'
import { closedReason, useAttendanceCalendar } from '@/features/attendance-calendar'
import { Button, Notice, Txt, useColors, useBottomSpace } from '@/core/ui'
import { fonts, radius, size, space } from '@/core/theme'

import { tr } from '@/core/i18n'
const STATUSES: { key: Status; short: string }[] = [
  { key: 'PRESENT', short: 'P' },
  { key: 'ABSENT', short: 'A' },
  { key: 'LATE', short: 'L' },
  { key: 'EXCUSED', short: 'E' },
]

/** Take one class's register. Works offline: the class list is cached, saves are queued. */
export default function RegisterScreen() {
  const { classId, name } = useLocalSearchParams<{ classId: string; name?: string }>()
  const c = useColors()
  // Room for the phone's buttons under the last thing (none while the keyboard is up).
  const bottomSpace = useBottomSpace(space(4))
  const qc = useQueryClient()
  const { session } = useAuth()
  const net = useNetInfo()
  const offline = net.isConnected === false
  // Attendance can be marked for today or yesterday (it locks after 48 hours).
  const [days] = useState(() => {
    const t = new Date()
    const y = new Date(t.getTime() - 86_400_000)
    return [
      { key: dayKey(t), label: 'Today' },
      { key: dayKey(y), label: 'Yesterday' },
    ]
  })
  const [date, setDate] = useState(days[0].key)
  // Schools that mark twice a day have a morning and an afternoon register.
  const cal = useAttendanceCalendar()
  const twice = cal.data?.sessionsPerDay === 2
  const [periodPick, setPeriod] = useState(1)
  const period = twice ? periodPick : 1
  // No register on weekends or holidays (known offline too, from the download).
  const closed = closedReason(cal.data, date)
  const register = useQuery({
    queryKey: ['register', classId, date, period],
    // Offline: the class list kept on this phone (also saved by the download at sign-in).
    queryFn: () => loadRegister(classId, date, period),
    enabled: !closed,
  })

  // Marks: what's saved for the day (everyone present by default), plus the teacher's changes.
  const [edits, setEdits] = useState<Record<string, Status>>({})
  const saved = useMemo(() => Object.fromEntries((register.data?.rows ?? []).map((r) => [r.student.id, r.attendance?.status ?? 'PRESENT'])) as Record<string, Status>, [register.data])
  const marks = useMemo(() => ({ ...saved, ...edits }), [saved, edits])

  const [saving, setSaving] = useState(false)
  const [message, setMessage] = useState<{ tone: 'success' | 'danger' | 'warning'; text: string } | null>(null)
  const rows = register.data?.rows ?? []
  const counts = STATUSES.map((s) => ({ ...s, n: Object.values(marks).filter((m) => m === s.key).length }))
  const dayLabel = `${days.find((d) => d.key === date)?.label ?? date}${twice ? (period === 1 ? ', morning' : ', afternoon') : ''}`

  const save = async () => {
    const body = { date, period, attendanceData: rows.map((r) => ({ studentId: r.student.id, status: marks[r.student.id] ?? 'PRESENT' })) }
    const url = `/staff/attendance/class/${classId}/bulk`
    const queueIt = async () => {
      // Proof of when it was taken, so it isn't locked if it can only be sent days later.
      const proof = await timeProof(session?.user.id ?? '')
      await enqueue({ key: `register:${classId}:${date}:${period}`, label: `${name ?? 'Class'} register (${dayLabel})`, method: 'post', url, body: { ...body, ...proof } })
      setMessage({ tone: 'warning', text: "You're offline. The register is saved on this phone and will be sent when you're back online." })
    }
    setSaving(true)
    setMessage(null)
    try {
      if (offline) await queueIt()
      else {
        await api.post(url, body)
        void qc.invalidateQueries({ queryKey: ['register', classId] })
        setMessage({ tone: 'success', text: 'Register saved.' })
        setTimeout(() => router.back(), 700)
      }
    } catch (e) {
      if ((e as APIError).statusCode === 0) await queueIt()
      else setMessage({ tone: 'danger', text: errorText(e) })
    } finally {
      setSaving(false)
    }
  }

  return (
    <View style={{ flex: 1, backgroundColor: c.appBg }}>
      <Stack.Screen options={{ title: name ?? 'Register' }} />
      <View style={{ padding: space(4), gap: space(3) }}>
        <View style={{ flexDirection: 'row', gap: space(2) }}>
          {days.map((d) => (
            <Pressable key={d.key} onPress={() => {
                setDate(d.key)
                setEdits({})
              }} style={{ paddingHorizontal: space(4), paddingVertical: space(2), borderRadius: radius.pill, backgroundColor: date === d.key ? c.primary : c.card }}>
              <Txt weight="medium" style={{ color: date === d.key ? c.white : c.text }}>
                {tr(d.label)}
              </Txt>
            </Pressable>
          ))}
        </View>
        {twice ? (
          <View style={{ flexDirection: 'row', gap: space(2) }}>
            {[1, 2].map((p) => (
              <Pressable
                key={p}
                onPress={() => {
                  setPeriod(p)
                  setEdits({})
                }}
                accessibilityRole="button"
                accessibilityState={{ selected: period === p }}
                style={{ paddingHorizontal: space(4), paddingVertical: space(2), borderRadius: radius.pill, borderWidth: 1, borderColor: period === p ? c.primary : c.border, backgroundColor: period === p ? c.primarySoft : c.card }}
              >
                <Txt weight="medium" style={{ color: period === p ? c.primary : c.text }}>
                  {p === 1 ? tr('Morning') : tr('Afternoon')}
                </Txt>
              </Pressable>
            ))}
          </View>
        ) : null}
        {closed ? <Notice tone="primary" text={tr('School is closed on this day ({{reason}}). There’s no register to take.', { reason: tr(closed) })} /> : null}
        {offline && <Notice text={tr('You\'re offline. Changes will be saved on this phone and sent later.')} />}
        {register.data?.cached && <Notice tone="primary" text={tr('Showing the class list saved on this phone. Earlier marks for this day aren\'t shown.')} />}
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
          <Txt variant="small" tone="muted">
            {counts.map((s) => `${s.n} ${s.key.toLowerCase()}`).join(' · ')}
          </Txt>
          <Pressable onPress={() => setEdits(Object.fromEntries(rows.map((r) => [r.student.id, 'PRESENT' as Status])))}>
            <Txt tone="primary" weight="medium">
              {tr('All present')}
            </Txt>
          </Pressable>
        </View>
      </View>

      {closed ? (
        <View style={{ flex: 1 }} />
      ) : register.isLoading ? (
        <Txt tone="muted" style={{ textAlign: 'center', marginTop: space(10) }}>
          {tr('Loading the class…')}
        </Txt>
      ) : register.isError ? (
        <View style={{ paddingHorizontal: space(4) }}>
          <Notice tone="danger" text={errorText(register.error)} />
        </View>
      ) : (
        <FlatList
          data={rows}
          keyExtractor={(r) => r.student.id}
          contentContainerStyle={{ paddingHorizontal: space(4), paddingBottom: space(4), gap: space(2) }}
          renderItem={({ item }) => {
            const m = marks[item.student.id] ?? 'PRESENT'
            return (
              <View style={{ backgroundColor: c.card, borderRadius: radius.md, padding: space(3), flexDirection: 'row', alignItems: 'center', gap: space(2) }}>
                <View style={{ flex: 1 }}>
                  <Txt weight="medium" numberOfLines={1}>
                    {item.student.fullname}
                  </Txt>
                  {item.student.regNumber ? (
                    <Txt variant="small" tone="muted">
                      {item.student.regNumber}
                    </Txt>
                  ) : null}
                </View>
                {STATUSES.map((s) => {
                  const on = m === s.key
                  const tone = s.key === 'PRESENT' ? c.success : s.key === 'ABSENT' ? c.danger : s.key === 'LATE' ? c.warning : c.primary
                  return (
                    <Pressable
                      key={s.key}
                      accessibilityLabel={`${item.student.fullname}: ${s.key.toLowerCase()}`}
                      onPress={() => setEdits((all) => ({ ...all, [item.student.id]: s.key }))}
                      style={{ width: 36, height: 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center', backgroundColor: on ? tone : 'transparent', borderWidth: 1, borderColor: on ? tone : c.border }}
                    >
                      <Txt style={{ color: on ? c.white : c.muted, fontFamily: fonts.semibold, fontSize: size.body }}>{s.short}</Txt>
                    </Pressable>
                  )
                })}
              </View>
            )
          }}
        />
      )}

      <View style={{ padding: space(4), paddingBottom: bottomSpace, gap: space(2), backgroundColor: c.card, borderTopWidth: 1, borderTopColor: c.border }}>
        {message && <Notice tone={message.tone} text={message.text} />}
        <Button title={offline ? tr('Save on this phone') : tr('Save register')} onPress={() => void save()} loading={saving} disabled={!rows.length || !!closed} />
      </View>
    </View>
  )
}
