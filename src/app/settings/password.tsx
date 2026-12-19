import { useState } from 'react'
import { Alert, ScrollView, View } from 'react-native'
import { KeyboardAvoidingView } from 'react-native-keyboard-controller'
import { router } from 'expo-router'
import { api, errorText } from '@/core/api'
import { Button, Card, PasswordField, Txt, useColors, useBottomSpace } from '@/core/ui'
import { radius, space } from '@/core/theme'

import { tr } from '@/core/i18n'
/** Same rules as the web portal. */
function strength(pw: string) {
  let score = 0
  if (pw.length >= 8) score++
  if (pw.length >= 12) score++
  if (/[a-z]/.test(pw) && /[A-Z]/.test(pw)) score++
  if (/\d/.test(pw)) score++
  if (/[^A-Za-z0-9]/.test(pw)) score++
  if (pw.length < 8) return { score: Math.min(score, 1), label: 'Too short', tone: 'danger' as const }
  if (score <= 2) return { score: 2, label: 'Weak', tone: 'warning' as const }
  if (score === 3) return { score: 3, label: 'Good', tone: 'primary' as const }
  return { score: 4, label: 'Strong', tone: 'success' as const }
}

/** Change the password used to sign in. */
export default function PasswordScreen() {
  const c = useColors()
  // Room for the phone's buttons under the last thing (none while the keyboard is up).
  const bottomSpace = useBottomSpace(space(10))
  const [current, setCurrent] = useState('')
  const [next, setNext] = useState('')
  const [confirm, setConfirm] = useState('')
  const [busy, setBusy] = useState(false)
  const s = strength(next)
  const mismatch = !!confirm && confirm !== next
  const ready = !!current && next.length >= 8 && next === confirm

  const submit = async () => {
    if (!ready) return
    setBusy(true)
    try {
      await api.patch('/staff/auth/password/change', { oldPassword: current, newPassword: next })
      Alert.alert(tr('Password changed'), tr('Use your new password next time you sign in.'))
      router.back()
    } catch (e) {
      Alert.alert(tr('Couldn\'t change your password'), errorText(e))
    } finally {
      setBusy(false)
    }
  }

  return (
    <KeyboardAvoidingView style={{ flex: 1, backgroundColor: c.appBg }} behavior="padding" automaticOffset>
      <ScrollView contentContainerStyle={{ padding: space(4), gap: space(3), paddingBottom: bottomSpace }} keyboardShouldPersistTaps="handled">
        <Card style={{ gap: space(3) }}>
          <Txt tone="muted">{tr('Use at least 8 characters. A mix of letters, numbers and symbols is stronger.')}</Txt>
          <PasswordField label={tr('Current password')} value={current} onChangeText={setCurrent} autoComplete="current-password" textContentType="password" />
          <View style={{ gap: space(1.5) }}>
            <PasswordField label={tr('New password')} value={next} onChangeText={setNext} autoComplete="new-password" textContentType="newPassword" />
            {next ? (
              <View style={{ gap: 4 }}>
                <View style={{ flexDirection: 'row', gap: 4 }}>
                  {[1, 2, 3, 4].map((i) => (
                    <View key={i} style={{ flex: 1, height: 4, borderRadius: radius.pill, backgroundColor: i <= s.score ? c[s.tone] : c.border }} />
                  ))}
                </View>
                <Txt variant="small" tone={s.tone}>
                  {s.label}
                </Txt>
              </View>
            ) : null}
          </View>
          <PasswordField label={tr('Confirm new password')} value={confirm} onChangeText={setConfirm} autoComplete="new-password" textContentType="newPassword" error={mismatch ? "The passwords don't match" : undefined} />
        </Card>
        <Button title={tr('Change password')} loading={busy} disabled={!ready} onPress={() => void submit()} />
      </ScrollView>
    </KeyboardAvoidingView>
  )
}
