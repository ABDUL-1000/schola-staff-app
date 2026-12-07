import { View } from 'react-native'
import { router } from 'expo-router'
import { useQuery } from '@tanstack/react-query'
import { Ionicons } from '@expo/vector-icons'
import { errorText, get } from '@/core/api'
import { dismissFailed, useOfflineQueue } from '@/core/offline-queue'
import { Button, Card, Empty, Loading, Notice, Screen, Txt, useColors } from '@/core/ui'
import { space } from '@/core/theme'

interface FormClass {
  id: string
  name: string
  _count?: { students: number }
  formMaster?: string | null
}

/** Classes you can take the register for (your form classes). */
export default function AttendanceScreen() {
  const c = useColors()
  const queue = useOfflineQueue()
  const classes = useQuery({ queryKey: ['form-classes'], queryFn: () => get<FormClass[]>('/staff/form-class') })

  return (
    <Screen refreshing={classes.isRefetching} onRefresh={() => void classes.refetch()}>
      <Txt variant="display">Attendance</Txt>
      <Txt tone="muted">{"Take the register, even without internet. It syncs when you're back online."}</Txt>

      {queue.pending.length > 0 && <Notice text={`${queue.pending.length} waiting to sync${queue.syncing ? ' (sending now…)' : ''}.`} />}
      {queue.failed.map((f) => (
        <Card key={f.id} style={{ borderLeftWidth: 4, borderLeftColor: c.danger }}>
          <Txt weight="medium">{f.label}</Txt>
          <Txt variant="small" tone="danger">
            Not saved: {f.error}
          </Txt>
          <Button title="Dismiss" variant="ghost" onPress={() => void dismissFailed(f.id)} />
        </Card>
      ))}

      {classes.isLoading ? (
        <Loading />
      ) : classes.isError ? (
        <Notice tone="danger" text={errorText(classes.error)} />
      ) : !classes.data?.length ? (
        <Empty title="No form class" text="You can take the register for classes where you're the form teacher." />
      ) : (
        classes.data.map((cl) => (
          <Card key={cl.id} onPress={() => router.push({ pathname: '/attendance/[classId]', params: { classId: cl.id, name: cl.name } })}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: space(3) }}>
              <View style={{ width: 40, height: 40, borderRadius: 20, backgroundColor: c.primarySoft, alignItems: 'center', justifyContent: 'center' }}>
                <Ionicons name="people-outline" size={20} color={c.primary} />
              </View>
              <View style={{ flex: 1 }}>
                <Txt variant="subtitle" weight="semibold">
                  {cl.name}
                </Txt>
                <Txt variant="small" tone="muted">
                  {cl._count?.students ?? 0} students
                </Txt>
              </View>
              <Ionicons name="chevron-forward" size={18} color={c.muted} />
            </View>
          </Card>
        ))
      )}
    </Screen>
  )
}
