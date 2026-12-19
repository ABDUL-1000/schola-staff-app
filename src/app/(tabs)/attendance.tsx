import { useState } from 'react'
import { Pressable, View } from 'react-native'
import { router } from 'expo-router'
import { useQuery } from '@tanstack/react-query'
import { Ionicons } from '@expo/vector-icons'
import { errorText } from '@/core/api'
import { getCached } from '@/core/offline-cache'
import { dismissFailed, useOfflineQueue } from '@/core/offline-queue'
import { SYNC_WITHIN_MS, provenAt } from '@/features/offline-clock'
import { Button, Card, Empty, Loading, Notice, Screen, Txt, useColors } from '@/core/ui'
import { space } from '@/core/theme'
import { isSchoolAdmin, useProfile } from '@/features/profile/api'

import { tr } from '@/core/i18n'
interface FormClass {
  id: string
  name: string
  _count?: { students: number }
  formMaster?: string | null
  /** You're this class's form teacher. */
  isMine?: boolean
}

const when = (at: number) => new Date(at).toLocaleString([], { weekday: 'short', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })

/**
 * When a register saved offline stops being accepted: 7 days after it was taken when it
 * carries proof of when (see offline-clock timeProof), else 48 hours after its day began.
 */
function registerDeadline(body: { date: string; anchorT?: unknown; anchorElapsed?: unknown; eventElapsed?: unknown }) {
  const taken = provenAt(body)
  if (taken !== null) return taken + SYNC_WITHIN_MS
  const [y, m, d] = body.date.split('-').map(Number)
  return new Date(y, m - 1, d).getTime() + 48 * 3_600_000
}

/** Classes you can take the register for: your form classes, and every class for school admins. */
export default function AttendanceScreen() {
  const c = useColors()
  const queue = useOfflineQueue()
  const [openedAt] = useState(Date.now)
  // The first register that would be locked if it isn't sent in time.
  const nextDeadline = queue.pending
    .filter((p) => p.key.startsWith('register:'))
    .map((p) => ({ label: p.label, at: registerDeadline(p.body as Parameters<typeof registerDeadline>[0]) }))
    .sort((a, b) => a.at - b.at)[0]
  const classes = useQuery({ queryKey: ['form-classes'], queryFn: () => getCached<FormClass[]>('/staff/form-class') })
  const profile = useProfile()
  const admin = isSchoolAdmin(profile.data)
  // Exam officers also get every class from this list, but only form teachers (and admins) take registers.
  const all = classes.data ?? []
  const mine = all.filter((cl) => cl.isMine !== false)
  const others = admin ? all.filter((cl) => cl.isMine === false) : []

  return (
    <Screen refreshing={classes.isRefetching} onRefresh={() => void classes.refetch()}>
      <Txt variant="display">{tr('Attendance')}</Txt>
      <Txt tone="muted">{"Take the register, even without internet. It syncs when you're back online."}</Txt>

      {queue.pending.length > 0 && <Notice text={tr('{{length}} waiting to sync{{value}}.', { length: queue.pending.length, value: queue.syncing ? tr('(sending now…)') : '' })} />}
      {nextDeadline ? <Notice tone={nextDeadline.at - openedAt < 12 * 3_600_000 ? 'danger' : 'warning'} text={tr('Connect to the internet before {{when}} so the {{label}} is accepted. After that it is locked.', { when: when(nextDeadline.at), label: nextDeadline.label })} /> : null}
      {queue.failed.map((f) => (
        <Card key={f.id} style={{ borderLeftWidth: 4, borderLeftColor: c.danger }}>
          <Txt weight="medium">{f.label}</Txt>
          <Txt variant="small" tone="danger">
            {tr('Not saved:')}{' '}{f.error}
          </Txt>
          <Button title={tr('Dismiss')} variant="ghost" onPress={() => void dismissFailed(f.id)} />
        </Card>
      ))}

      {classes.isLoading || profile.isLoading ? (
        <Loading />
      ) : classes.isError ? (
        <Notice tone="danger" text={errorText(classes.error)} />
      ) : !mine.length && !others.length ? (
        <Empty title={tr('No form class')} text={tr('You can take the register for classes where you\'re the form teacher.')} />
      ) : (
        <>
          {others.length ? <Heading text={mine.length ? tr('Your classes') : tr('You are not form teacher of any class')} /> : null}
          {mine.map((cl) => (
            <ClassRow key={cl.id} cl={cl} />
          ))}
          {others.length ? (
            <>
              <Heading text={tr('Other classes (admin)')} />
              {others.map((cl) => (
                <ClassRow key={cl.id} cl={cl} />
              ))}
            </>
          ) : null}
        </>
      )}
    </Screen>
  )
}

function Heading({ text }: { text: string }) {
  return (
    <Txt variant="small" weight="semibold" tone="muted" style={{ marginTop: space(1), textTransform: 'uppercase', letterSpacing: 0.5 }}>
      {text}
    </Txt>
  )
}

function ClassRow({ cl }: { cl: FormClass }) {
  const c = useColors()
  return (
    <Card onPress={() => router.push({ pathname: '/attendance/[classId]', params: { classId: cl.id, name: cl.name } })}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: space(3) }}>
        <View style={{ width: 40, height: 40, borderRadius: 20, backgroundColor: c.primarySoft, alignItems: 'center', justifyContent: 'center' }}>
          <Ionicons name="people-outline" size={20} color={c.primary} />
        </View>
        <View style={{ flex: 1 }}>
          <Txt variant="subtitle" weight="semibold">
            {cl.name}
          </Txt>
          <Txt variant="small" tone="muted">
            {tr('{{value}} students{{value2}}', { value: cl._count?.students ?? 0, value2: cl.isMine === false && cl.formMaster ? ` · ${cl.formMaster}` : '' })}
          </Txt>
        </View>
        <Pressable
          onPress={() => router.push({ pathname: '/attendance/analysis/[classId]', params: { classId: cl.id, name: cl.name } })}
          hitSlop={8}
          accessibilityRole="button"
          accessibilityLabel={tr('Attendance analysis')}
          style={{ flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: space(2), paddingVertical: space(1), borderRadius: 999, backgroundColor: c.primarySoft }}
        >
          <Ionicons name="stats-chart-outline" size={14} color={c.primary} />
          <Txt variant="small" tone="primary" weight="semibold">
            {tr('Analysis')}
          </Txt>
        </Pressable>
        <Ionicons name="chevron-forward" size={18} color={c.muted} />
      </View>
    </Card>
  )
}
