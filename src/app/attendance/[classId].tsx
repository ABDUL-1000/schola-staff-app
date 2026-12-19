import { useMemo, useState } from 'react'
import { FlatList, Pressable, View } from 'react-native'
import { Stack, router, useLocalSearchParams } from 'expo-router'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import AsyncStorage from '@react-native-async-storage/async-storage'
import { useNetInfo } from '@react-native-community/netinfo'
import { APIError, api, errorText, get } from '@/core/api'
import { enqueue } from '@/core/offline-queue'
import { Button, Notice, Txt, useColors } from '@/core/ui'
import { fonts, radius, size, space } from '@/core/theme'

import { tr } from '@/core/i18n'
type Status = 'PRESENT' | 'ABSENT' | 'LATE' | 'EXCUSED'
interface Row {
  student: { id: string; fullname: string; regNumber: string | null }
  attendance: { status: Status } | null
}

const STATUSES: { key: Status; short: string }[] = [
  { key: 'PRESENT', short: 'P' },
  { key: 'ABSENT', short: 'A' },
  { key: 'LATE', short: 'L' },
  { key: 'EXCUSED', short: 'E' },
]
/** yyyy-mm-dd in the phone's time zone. */
const dayKey = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`

/** Take one class's register. Works offline: the class list is cached, saves are queued. */
export default function RegisterScreen() {
  const { classId, name } = useLocalSearchParams<{ classId: string; name?: string }>()
  const c = useColors()
  const qc = useQueryClient()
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
  const cacheKey = `schola.register.${classId}`

  const register = useQuery({
    queryKey: ['register', classId, date],
    queryFn: async () => {
      try {
        const rows = await get<Row[]>(`/staff/attendance/class/${classId}/records`, { date })
        await AsyncStorage.setItem(cacheKey, JSON.stringify(rows.map((r) => ({ student: r.student, attendance: null }))))
        return { rows, cached: false }
      } catch (e) {
        // Offline: use the last class list saved on this phone.
        if ((e as APIError).statusCode === 0) {
          const raw = await AsyncStorage.getItem(cacheKey)
          if (raw) return { rows: JSON.parse(raw) as Row[], cached: true }
        }
        throw e
      }
    },
  })

  // Marks: what's saved for the day (everyone present by default), plus the teacher's changes.
  const [edits, setEdits] = useState<Record<string, Status>>({})
  const saved = useMemo(() => Object.fromEntries((register.data?.rows ?? []).map((r) => [r.student.id, r.attendance?.status ?? 'PRESENT'])) as Record<string, Status>, [register.data])
  const marks = useMemo(() => ({ ...saved, ...edits }), [saved, edits])

  const [saving, setSaving] = useState(false)
  const [message, setMessage] = useState<{ tone: 'success' | 'danger' | 'warning'; text: string } | null>(null)
  const rows = register.data?.rows ?? []
  const counts = STATUSES.map((s) => ({ ...s, n: Object.values(marks).filter((m) => m === s.key).length }))
  const dayLabel = days.find((d) => d.key === date)?.label ?? date

  const save = async () => {
    const body = { date, attendanceData: rows.map((r) => ({ studentId: r.student.id, status: marks[r.student.id] ?? 'PRESENT' })) }
    const url = `/staff/attendance/class/${classId}/bulk`
    const queueIt = async () => {
      await enqueue({ key: `register:${classId}:${date}`, label: `${name ?? 'Class'} register (${dayLabel})`, method: 'post', url, body })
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
                {d.label}
              </Txt>
            </Pressable>
          ))}
        </View>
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

      {register.isLoading ? (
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

      <View style={{ padding: space(4), gap: space(2), backgroundColor: c.card, borderTopWidth: 1, borderTopColor: c.border }}>
        {message && <Notice tone={message.tone} text={message.text} />}
        <Button title={offline ? tr('Save on this phone') : tr('Save register')} onPress={() => void save()} loading={saving} disabled={!rows.length} />
      </View>
    </View>
  )
}
