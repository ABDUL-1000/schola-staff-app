import { useState } from 'react'
import { Image, Switch, View } from 'react-native'
import { useQuery } from '@tanstack/react-query'
import { Ionicons } from '@expo/vector-icons'
import { get } from '@/core/api'
import { useAuth } from '@/core/auth'
import { confirm } from '@/core/confirm'
import { Button, Card, Notice, Screen, Txt, useColors } from '@/core/ui'
import { space } from '@/core/theme'

interface Profile {
  fullname: string
  email: string
  phone: string | null
  profileImage: string | null
  title?: string | null
  designations?: string[]
  school?: { schoolName: string } | null
}

export default function MeScreen() {
  const c = useColors()
  const { session, signOut, biometricAvailable, biometricEnabled, setBiometric } = useAuth()
  const profile = useQuery({ queryKey: ['profile'], queryFn: () => get<Profile>('/staff/user/profile') })
  const [bioError, setBioError] = useState<string | null>(null)
  const p = profile.data
  const photo = p?.profileImage ?? session?.user.photo ?? null

  return (
    <Screen refreshing={profile.isRefetching} onRefresh={() => void profile.refetch()}>
      <Card style={{ alignItems: 'center', paddingVertical: space(6) }}>
        {photo ? (
          <Image source={{ uri: photo }} style={{ width: 72, height: 72, borderRadius: 36 }} />
        ) : (
          <View style={{ width: 72, height: 72, borderRadius: 36, backgroundColor: c.primarySoft, alignItems: 'center', justifyContent: 'center' }}>
            <Ionicons name="person" size={34} color={c.primary} />
          </View>
        )}
        <Txt variant="title">{p?.fullname ?? session?.user.name}</Txt>
        <Txt tone="muted">{p?.email ?? session?.user.email}</Txt>
        {p?.school?.schoolName ? <Txt variant="small" tone="muted">{p.school.schoolName}</Txt> : null}
      </Card>

      <Card>
        <Txt variant="title">Security</Txt>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: space(3) }}>
          <Ionicons name="finger-print" size={22} color={c.primary} />
          <View style={{ flex: 1 }}>
            <Txt weight="medium">Unlock with Face ID / fingerprint</Txt>
            <Txt variant="small" tone="muted">
              {biometricAvailable ? 'Asked when you open the app, and after 5 minutes away.' : 'Set up Face ID or a fingerprint on this phone first.'}
            </Txt>
          </View>
          <Switch
            value={biometricEnabled}
            disabled={!biometricAvailable}
            onValueChange={(on) => {
              setBioError(null)
              void setBiometric(on).then((ok) => !ok && setBioError("Couldn't confirm it's you, so it wasn't changed."))
            }}
          />
        </View>
        {bioError ? <Notice tone="danger" text={bioError} /> : null}
      </Card>

      <Button
        title="Sign out"
        variant="outline"
        icon={<Ionicons name="log-out-outline" size={18} color={c.text} />}
        onPress={() =>
          void confirm('Sign out?', 'You will stop getting notifications on this phone.', 'Sign out').then((ok) => {
            if (ok) void signOut()
          })
        }
      />
    </Screen>
  )
}
