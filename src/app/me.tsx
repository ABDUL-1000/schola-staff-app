import { useState } from 'react'
import { Switch, View } from 'react-native'
import { router } from 'expo-router'
import { Ionicons } from '@expo/vector-icons'
import { useAuth } from '@/core/auth'
import { confirm } from '@/core/confirm'
import { Button, Card, Notice, Screen, Txt, useColors } from '@/core/ui'
import { space } from '@/core/theme'
import { useProfile } from '@/features/profile/api'
import { useTranslation } from 'react-i18next'
import { Group, Item, MyAvatar } from '@/features/menu'

/** My account: opened from your photo on the Today screen. Profile, settings and sign out. */
export default function MyAccountScreen() {
  const { t } = useTranslation()
  const c = useColors()
  const { session, signOut, biometricAvailable, biometricEnabled, setBiometric } = useAuth()
  const profile = useProfile()
  const p = profile.data
  const [bioError, setBioError] = useState<string | null>(null)

  return (
    <Screen edges={['bottom']} refreshing={profile.isRefetching} onRefresh={() => void profile.refetch()}>
      <Card style={{ alignItems: 'center', gap: space(2), paddingVertical: space(6) }}>
        <MyAvatar size={88} />
        <Txt variant="title" style={{ textAlign: 'center' }}>
          {p?.title ? `${p.title}. ` : ''}
          {p?.fullname ?? session?.user.name}
        </Txt>
        <Txt tone="muted" style={{ textAlign: 'center' }}>
          {p?.contract?.jobTitle || p?.email || session?.user.email}
        </Txt>
        {p?.school?.schoolName ? (
          <Txt variant="small" tone="muted" style={{ textAlign: 'center' }}>
            {p.school.schoolName}
          </Txt>
        ) : null}
        <Button title={t('Edit profile')} variant="outline" icon={<Ionicons name="create-outline" size={16} color={c.text} />} onPress={() => router.push('/settings/profile')} style={{ marginTop: space(2), alignSelf: 'stretch' }} />
      </Card>

      <Group title={t('Settings')}>
        <Item icon="person-outline" label={t('Profile')} hint={t('Photo, phone and emergency contact')} to="/settings/profile" />
        <Item icon="key-outline" label={t('Password')} hint={t('Change your sign-in password')} to="/settings/password" />
        <Item icon="contrast-outline" label={t('Appearance')} hint={t('Light, dark or same as phone')} to="/settings/appearance" />
        <Item icon="language-outline" label={t('Language')} hint={t('English or Arabic (العربية)')} to="/settings/language" />
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: space(3), paddingHorizontal: space(4), paddingVertical: space(3), borderTopWidth: 1, borderTopColor: c.border }}>
          <Ionicons name="finger-print" size={22} color={c.primary} />
          <View style={{ flex: 1 }}>
            <Txt weight="medium">{t('Face ID / fingerprint')}</Txt>
            <Txt variant="small" tone="muted">
              {biometricAvailable ? t('Asked when you open the app, and after 5 minutes away.') : t('Set up Face ID or a fingerprint on this phone first.')}
            </Txt>
          </View>
          <Switch
            value={biometricEnabled}
            disabled={!biometricAvailable}
            onValueChange={(on) => {
              setBioError(null)
              void setBiometric(on).then((ok) => !ok && setBioError(t("Couldn't confirm it's you, so it wasn't changed.")))
            }}
          />
        </View>
      </Group>
      {bioError ? <Notice tone="danger" text={bioError} /> : null}

      <Button
        title={t('Sign out')}
        variant="outline"
        icon={<Ionicons name="log-out-outline" size={18} color={c.text} />}
        onPress={() =>
          void confirm(t('Sign out?'), t('You will stop getting notifications on this phone.'), t('Sign out')).then((ok) => {
            if (ok) void signOut()
          })
        }
      />
    </Screen>
  )
}
