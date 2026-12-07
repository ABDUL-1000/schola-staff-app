import { useEffect } from 'react'
import { View } from 'react-native'
import { Ionicons } from '@expo/vector-icons'
import { useAuth } from '@/core/auth'
import { Button, Screen, Txt, useColors } from '@/core/ui'
import { space } from '@/core/theme'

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
        <Ionicons name="lock-closed" size={48} color={c.primary} />
        <Txt variant="title">Schola is locked</Txt>
        <Txt tone="muted">{session?.user.name}</Txt>
        <Button title="Unlock" onPress={() => void unlock()} style={{ alignSelf: 'stretch', marginTop: space(4) }} />
        <Button title="Sign out" variant="ghost" onPress={() => void signOut()} />
      </View>
    </Screen>
  )
}
