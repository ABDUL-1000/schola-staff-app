import { Pressable, View } from 'react-native'
import { router } from 'expo-router'
import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Ionicons } from '@expo/vector-icons'
import { api, errorText, get, post } from '@/core/api'
import { useAuth } from '@/core/auth'
import { useUnreadCount } from '@/core/notifications'
import { useOfflineQueue } from '@/core/offline-queue'
import { Badge, Button, Card, Notice, Screen, Txt, useColors } from '@/core/ui'
import { radius, space } from '@/core/theme'
import { useTeaching } from '@/features/grading/api'
import { useIsTertiary, useMyCourses } from '@/features/tertiary/api'
import { ClockInStopped, LocationProblem, confirmItsYou, getClockInPosition, openLocationSettings, takeClockInSelfie } from '@/features/clock-in'
import type { ClockInRule } from '@/features/clock-in'
import { ClockMomentSheet, worked } from '@/features/clock-moment'
import type { ClockMoment } from '@/features/clock-moment'
import { confirm } from '@/core/confirm'
import { Logo, MyAvatar } from '@/features/menu'

interface Today {
  hasCheckedIn: boolean
  hasCheckedOut: boolean
  record: { checkinTime: string | null; checkoutTime: string | null; status: string; lateMinutes: number } | null
  policy: { workdayStartTime: string; workdayClosingTime: string }
  /** Missing on older servers: then there's no location rule. */
  clockIn?: ClockInRule
  /** Is this phone approved for clocking in (missing on older servers). */
  device?: { status: 'APPROVED' | 'PENDING' | 'REJECTED' | 'REVOKED' | 'NEW' | 'UNREGISTERED' | 'MISSING'; label: string | null }
  selfieRequired?: boolean
}
type ClockRecord = { checkinTime: string | null; checkoutTime: string | null; lateMinutes: number }

/** The server's reason code on a refused clock-in, e.g. DEVICE_PENDING. */
const refusalCode = (e: unknown) => (e as { data?: { data?: { code?: string } } } | null)?.data?.data?.code
interface Period {
  id: string
  label: string
  startTime: string
  endTime: string
  periodType: string
}
interface Timetable {
  periods: Period[]
  timetable: Record<string, ({ subject: { name: string } | null; class: { name: string } | null } | null)[]>
}

const DAYS = ['SUNDAY', 'MONDAY', 'TUESDAY', 'WEDNESDAY', 'THURSDAY', 'FRIDAY', 'SATURDAY']
const time = (iso: string | null) => (iso ? new Date(iso).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : '')

export default function TodayScreen() {
  const { session } = useAuth()
  const c = useColors()
  const qc = useQueryClient()
  const unread = useUnreadCount().data ?? 0
  const queue = useOfflineQueue()
  const today = useQuery({ queryKey: ['attendance', 'today'], queryFn: () => get<Today>('/staff/attendance/today') })
  const timetable = useQuery({ queryKey: ['timetable'], queryFn: () => get<Timetable>('/staff/timetable') })
  const teaching = useTeaching()
  // Every class you teach a subject in or are form teacher of, counted once.
  const classCount = new Set([...teaching.subjects.map((x) => x.classId), ...teaching.formClasses.map((x) => x.classId)]).size
  // Tertiary institutions: courses this semester instead of classes.
  const tertiary = useIsTertiary()
  const courses = useMyCourses('', tertiary)
  const courseList = courses.data?.courses ?? []
  const work = tertiary
    ? {
        title: 'My courses',
        q: courses,
        stats: [
          [courseList.length, courseList.length === 1 ? 'Course' : 'Courses'],
          [courseList.reduce((t, x) => t + x.students, 0), 'Students'],
          [`${courseList.filter((x) => x.status === 'APPROVED').length}/${courseList.length}`, 'Approved'],
        ] as [number | string, string][],
      }
    : {
        title: 'My classes',
        q: teaching,
        stats: [
          [classCount, classCount === 1 ? 'Class' : 'Classes'],
          [teaching.subjects.length, teaching.subjects.length === 1 ? 'Subject' : 'Subjects'],
          [teaching.formClasses.length, 'Form class' + (teaching.formClasses.length === 1 ? '' : 'es')],
        ] as [number | string, string][],
      }
  const first = (session?.user.name ?? '').split(' ')[0]
  // The welcome / see-you-tomorrow card after clocking in or out.
  const [moment, setMoment] = useState<ClockMoment | null>(null)
  const check = useMutation({
    mutationFn: async (kind: 'check-in' | 'check-out') => {
      // Only the phone's owner: fingerprint/face or the phone's PIN (skipped if the phone has no lock).
      await confirmItsYou()
      const selfie = kind === 'check-in' && today.data?.selfieRequired ? await takeClockInSelfie() : undefined
      // Clocking in and out must happen at school when the school has set its location.
      const where = today.data?.clockIn?.locationRequired ? await getClockInPosition() : undefined
      if (!selfie) return post<ClockRecord>(`/staff/attendance/${kind}`, where)
      const form = new FormData()
      for (const [k, v] of Object.entries(where ?? {})) if (v !== null && v !== undefined) form.append(k, String(v))
      // React Native's FormData takes { uri, name, type } for a file.
      form.append('selfie', selfie as unknown as Blob)
      const r = await api.post(`/staff/attendance/${kind}`, form, { headers: { 'Content-Type': 'multipart/form-data' }, timeout: 60_000 })
      return r.data.data as ClockRecord
    },
    onError: (e) => {
      if (String(refusalCode(e) ?? '').startsWith('DEVICE_')) void qc.invalidateQueries({ queryKey: ['attendance', 'today'] })
    },
    onSuccess: (rec, kind) => {
      setMoment({ kind: kind === 'check-in' ? 'in' : 'out', firstName: first, checkinTime: rec.checkinTime, checkoutTime: rec.checkoutTime, lateMinutes: rec.lateMinutes })
      void qc.invalidateQueries({ queryKey: ['attendance', 'today'] })
    },
  })

  // A new phone needs the school's OK before it can clock in.
  const askApproval = useMutation({
    mutationFn: () => post<{ status: string; message: string }>('/staff/attendance/device-request'),
    onSuccess: () => {
      check.reset()
      void qc.invalidateQueries({ queryKey: ['attendance', 'today'] })
    },
  })
  const deviceState = today.data?.device?.status
  const phoneBlocked = deviceState === 'PENDING' || deviceState === 'REJECTED' || deviceState === 'REVOKED' || deviceState === 'UNREGISTERED'

  /** Clocking out can't be undone today, so check first if it's before closing time. */
  const clockOut = async () => {
    const closing = today.data?.policy.workdayClosingTime
    const [h, m] = (closing ?? '').split(':').map(Number)
    const now = new Date()
    const early = Number.isFinite(h) && now.getHours() * 60 + now.getMinutes() < h * 60 + (m || 0)
    if (early && !(await confirm('Clock out now?', `School closes at ${closing}. Once you clock out, you can't clock back in today.`, 'Clock out', false))) return
    check.mutate('check-out')
  }

  const day = DAYS[new Date().getDay()]
  const slots = timetable.data
    ? timetable.data.periods.map((p, i) => ({ period: p, entry: timetable.data.timetable[day]?.[i] ?? null })).filter((s) => s.entry)
    : []
  const hour = new Date().getHours()
  const greeting = hour < 12 ? 'Good morning' : hour < 17 ? 'Good afternoon' : 'Good evening'

  return (
    <Screen
      refreshing={today.isRefetching || timetable.isRefetching || teaching.isRefetching || courses.isRefetching}
      onRefresh={() => {
        void today.refetch()
        void timetable.refetch()
        void teaching.refetch()
        if (tertiary) void courses.refetch()
      }}
    >
      {/* Brand on the left; your photo opens My account (profile, settings, sign out). */}
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: space(1) }}>
        <Logo height={26} />
        <Pressable onPress={() => router.push('/me')} accessibilityRole="button" accessibilityLabel="My account" hitSlop={8} style={({ pressed }) => [{ borderRadius: radius.pill, borderWidth: 2, borderColor: c.primarySoft, padding: 2 }, pressed && { opacity: 0.7 }]}>
          <MyAvatar size={38} />
        </Pressable>
      </View>
      <Txt variant="display">
        {greeting}
        {first ? `, ${first}` : ''}
      </Txt>
      <Txt tone="muted">{new Date().toLocaleDateString([], { weekday: 'long', day: 'numeric', month: 'long' })}</Txt>

      {queue.pending.length > 0 && <Notice text={`${queue.pending.length} register${queue.pending.length === 1 ? '' : 's'} waiting to sync. They'll be sent when you're back online.`} />}
      {queue.failed.length > 0 && <Notice tone="danger" text={`${queue.failed.length} register${queue.failed.length === 1 ? '' : 's'} couldn't be saved. Open Attendance to see why.`} />}

      <Card>
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
          <Txt variant="title">My attendance</Txt>
          {today.data?.hasCheckedOut ? (
            <Badge tone="primary" label="Day complete" />
          ) : today.data?.record?.lateMinutes ? (
            <Badge tone="warning" label={`${today.data.record.lateMinutes} min late`} />
          ) : today.data?.hasCheckedIn ? (
            <Badge tone="success" label="Checked in" />
          ) : null}
        </View>
        {today.data ? (
          <>
            <Txt tone="muted">
              {today.data.hasCheckedIn
                ? `In at ${time(today.data.record?.checkinTime ?? null)}${today.data.hasCheckedOut ? `, out at ${time(today.data.record?.checkoutTime ?? null)} · ${worked(today.data.record?.checkinTime ?? null, today.data.record?.checkoutTime ?? null)} worked. See you tomorrow!` : ''}`
                : `School opens at ${today.data.policy.workdayStartTime}`}
            </Txt>
            {!today.data.hasCheckedOut && phoneBlocked ? (
              deviceState === 'PENDING' ? (
                <Notice tone="primary" text={`Waiting for your school to approve this phone${today.data.device?.label ? ` (${today.data.device.label})` : ''}. You can clock in once they do.`} />
              ) : (
                <>
                  <Notice
                    tone="warning"
                    text={
                      deviceState === 'REJECTED'
                        ? 'Your school declined this phone for clocking in. Use your usual phone, or ask again.'
                        : "This isn't your registered clock-in phone. If it's your new phone, ask your school to approve it."
                    }
                  />
                  <Button title="Ask school to approve this phone" variant="outline" loading={askApproval.isPending} onPress={() => askApproval.mutate()} />
                  {askApproval.error ? <Notice tone="danger" text={errorText(askApproval.error)} /> : null}
                </>
              )
            ) : null}
            {!today.data.hasCheckedOut && !phoneBlocked && (
              <Button
                title={today.data.hasCheckedIn ? 'Check out' : 'Check in'}
                variant={today.data.hasCheckedIn ? 'outline' : 'primary'}
                loading={check.isPending}
                onPress={() => (today.data.hasCheckedIn ? void clockOut() : check.mutate('check-in'))}
              />
            )}
            {!today.data.hasCheckedOut && today.data.clockIn?.locationRequired ? (
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: space(1.5) }}>
                <Ionicons name="location-outline" size={16} color={c.muted} />
                <Txt variant="small" tone="muted" style={{ flex: 1 }}>
                  Clock {today.data.hasCheckedIn ? 'out' : 'in'} at {today.data.clockIn.locations.map((l) => l.name).join(' or ')}. Your location is checked.
                </Txt>
              </View>
            ) : null}
            {check.error && !phoneBlocked ? (
              <>
                <Notice tone="danger" text={errorText(check.error)} />
                {(check.error instanceof LocationProblem || check.error instanceof ClockInStopped) && check.error.openSettings ? (
                  <Button title="Open settings" variant="outline" onPress={openLocationSettings} />
                ) : null}
              </>
            ) : null}
            {!today.data.hasCheckedIn && today.data.selfieRequired && !phoneBlocked ? (
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: space(1.5) }}>
                <Ionicons name="camera-outline" size={16} color={c.muted} />
                <Txt variant="small" tone="muted" style={{ flex: 1 }}>
                  Your school asks for a quick selfie when you clock in.
                </Txt>
              </View>
            ) : null}
          </>
        ) : (
          <Txt tone="muted">{today.isError ? errorText(today.error) : 'Loading…'}</Txt>
        )}
      </Card>

      <Card onPress={() => router.push('/grades')}>
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
          <Txt variant="title">{work.title}</Txt>
          <Ionicons name="chevron-forward" size={18} color={c.muted} />
        </View>
        {work.q.isLoading ? (
          <Txt tone="muted">Loading…</Txt>
        ) : work.q.isError ? (
          <Txt tone="danger">{errorText(work.q.error)}</Txt>
        ) : (
          <View style={{ flexDirection: 'row', gap: space(2) }}>
            {work.stats.map(([n, label]) => (
              <View key={label} style={{ flex: 1, alignItems: 'center', paddingVertical: space(2), borderRadius: radius.md, backgroundColor: c.primarySoft }}>
                <Txt variant="title" style={{ color: c.primary }}>
                  {n}
                </Txt>
                <Txt variant="small" tone="muted">
                  {label}
                </Txt>
              </View>
            ))}
          </View>
        )}
      </Card>

      <Card>
        <Txt variant="title">{"Today's classes"}</Txt>
        {timetable.isLoading ? (
          <Txt tone="muted">Loading…</Txt>
        ) : !slots.length ? (
          <Txt tone="muted">No classes on your timetable today.</Txt>
        ) : (
          slots.map(({ period, entry }) => (
            <View key={period.id} style={{ flexDirection: 'row', gap: space(3), paddingVertical: space(1.5), borderTopWidth: 1, borderTopColor: c.border }}>
              <Txt variant="small" tone="muted" style={{ width: 82 }}>
                {period.startTime}–{period.endTime}
              </Txt>
              <View style={{ flex: 1 }}>
                <Txt weight="medium">{entry?.subject?.name ?? period.label}</Txt>
                <Txt variant="small" tone="muted">
                  {entry?.class?.name ?? ''}
                </Txt>
              </View>
            </View>
          ))
        )}
      </Card>

      <Card onPress={() => router.push('/notifications')}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: space(3) }}>
          <Ionicons name="notifications-outline" size={22} color={c.primary} />
          <Txt weight="medium" style={{ flex: 1 }}>
            {unread ? `${unread} unread notification${unread === 1 ? '' : 's'}` : 'No new notifications'}
          </Txt>
          <Ionicons name="chevron-forward" size={18} color={c.muted} />
        </View>
      </Card>
      <ClockMomentSheet moment={moment} onClose={() => setMoment(null)} />
    </Screen>
  )
}
