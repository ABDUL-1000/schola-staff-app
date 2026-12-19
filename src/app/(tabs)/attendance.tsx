import { View } from 'react-native'
import { router } from 'expo-router'
import { useQuery } from '@tanstack/react-query'
import { Ionicons } from '@expo/vector-icons'
import { errorText, get } from '@/core/api'
import { dismissFailed, useOfflineQueue } from '@/core/offline-queue'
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

/** Classes you can take the register for: your form classes, and every class for school admins. */
export default function AttendanceScreen() {
  const c = useColors()
  const queue = useOfflineQueue()
  const classes = useQuery({ queryKey: ['form-classes'], queryFn: () => get<FormClass[]>('/staff/form-class') })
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
        <Ionicons name="chevron-forward" size={18} color={c.muted} />
      </View>
    </Card>
  )
}
