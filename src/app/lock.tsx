import { useEffect } from 'react'
import { View } from 'react-native'
import { Ionicons } from '@expo/vector-icons'
import { Logo } from '@/features/menu'
import { useAuth } from '@/core/auth'
import { Button, Screen, Txt, useColors } from '@/core/ui'
import { space } from '@/core/theme'

import { tr } from '@/core/i18n'
/** Biometric unlock (Face ID / fingerprint), shown when the app opens or returns after a while. */
export default function Lock() {
  const { unlock, signOut, session } = useAuth()
  const c = useColors()
  useEffect(() => {
    void unlock()
  }, [unlock])
  return (
    <Screen scroll={false} edges={['top', 'bottom']}>
      <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', gap: space(3) }}>
        <Logo height={40} />
        <Ionicons name="lock-closed" size={32} color={c.primary} style={{ marginTop: space(6) }} />
        <Txt variant="title">{tr('Locked')}</Txt>
        <Txt tone="muted">{session?.user.name}</Txt>
        <Button title={tr('Unlock')} onPress={() => void unlock()} style={{ alignSelf: 'stretch', marginTop: space(4) }} />
        <Button title={tr('Sign out')} variant="ghost" onPress={() => void signOut()} />
      </View>
    </Screen>
  )
}
