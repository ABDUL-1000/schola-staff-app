import { useState } from 'react'
import { KeyboardAvoidingView, Platform, View } from 'react-native'
import { useAuth } from '@/core/auth'
import { errorText } from '@/core/api'
import { Button, Card, Field, Notice, PasswordField, Screen, Txt } from '@/core/ui'
import { space } from '@/core/theme'
import { portal } from '@/portal'
import { Logo } from '@/features/menu'

export default function SignIn() {
  const { signIn } = useAuth()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const submit = async () => {
    if (!email.trim() || !password) {
      setError('Enter your email and password.')
      return
    }
    setBusy(true)
    setError(null)
    try {
      await signIn(email, password)
    } catch (e) {
      // The server's own reason, e.g. "Invalid email or password".
      setError(errorText(e, 'Could not sign in'))
    } finally {
      setBusy(false)
    }
  }

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <Screen edges={['top', 'bottom']}>
        <View style={{ alignItems: 'center', gap: space(2), marginTop: space(16), marginBottom: space(6) }}>
          <Logo height={52} />
          <Txt variant="title" style={{ marginTop: space(2) }}>
            {portal.name} portal
          </Txt>
          <Txt tone="muted">Sign in with your school email</Txt>
        </View>
        <Card style={{ gap: space(4) }}>
          <Field label="Email" value={email} onChangeText={setEmail} autoCapitalize="none" autoComplete="email" keyboardType="email-address" textContentType="emailAddress" placeholder="you@school.com" />
          <PasswordField label="Password" value={password} onChangeText={setPassword} autoComplete="password" textContentType="password" placeholder="••••••••" onSubmitEditing={() => void submit()} />
          {error ? <Notice tone="danger" text={error} /> : null}
          <Button title="Sign in" onPress={() => void submit()} loading={busy} />
        </Card>
        <Txt variant="small" tone="muted" style={{ textAlign: 'center', marginTop: space(4) }}>
          Forgot your password? Reset it from the staff portal on the web.
        </Txt>
      </Screen>
    </KeyboardAvoidingView>
  )
}
