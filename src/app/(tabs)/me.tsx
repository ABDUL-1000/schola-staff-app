import { useState } from 'react'
import { Image, Pressable, Switch, View } from 'react-native'
import { router } from 'expo-router'
import type { Href } from 'expo-router'
import { Ionicons } from '@expo/vector-icons'
import { useAuth } from '@/core/auth'
import { confirm } from '@/core/confirm'
import { Button, Card, Notice, Screen, Txt, useColors } from '@/core/ui'
import { space } from '@/core/theme'
import { useSalaryAccount } from '@/features/pay/api'
import { useProfile } from '@/features/profile/api'
import { isBursar } from '@/features/fees/api'
import { useTeaching } from '@/features/grading/api'
import { useIsTertiary } from '@/features/tertiary/api'

type IconName = React.ComponentProps<typeof Ionicons>['name']

/** Me: profile, pay, documents, HR and settings. */
export default function MeScreen() {
  const c = useColors()
  const { session, signOut, biometricAvailable, biometricEnabled, setBiometric } = useAuth()
  const profile = useProfile()
  const account = useSalaryAccount()
  const [bioError, setBioError] = useState<string | null>(null)
  const p = profile.data
  const photo = p?.profileImage ?? session?.user.photo ?? null
  const acct = account.data
  const payHint = acct?.pending ? 'New account waiting for school approval' : acct?.current ? `Salary to ${acct.current.bankName} ${acct.current.accountNumber}` : account.isSuccess ? 'Add your salary account' : 'Salary account and payslips'
  const needsAccount = account.isSuccess && !acct?.current && !acct?.pending
  const bursar = isBursar(p)
  const teaching = useTeaching()
  const formTeacher = teaching.formClasses.length > 0
  const tertiary = useIsTertiary()
  const teachesClasses = teaching.subjects.length > 0 && !tertiary

  return (
    <Screen
      refreshing={profile.isRefetching}
      onRefresh={() => {
        void profile.refetch()
        void account.refetch()
      }}
    >
      <Card onPress={() => router.push('/settings/profile')} style={{ flexDirection: 'row', alignItems: 'center', gap: space(3) }}>
        {photo ? (
          <Image source={{ uri: photo }} style={{ width: 60, height: 60, borderRadius: 30 }} />
        ) : (
          <View style={{ width: 60, height: 60, borderRadius: 30, backgroundColor: c.primarySoft, alignItems: 'center', justifyContent: 'center' }}>
            <Ionicons name="person" size={30} color={c.primary} />
          </View>
        )}
        <View style={{ flex: 1 }}>
          <Txt variant="title" numberOfLines={1}>
            {p?.title ? `${p.title}. ` : ''}
            {p?.fullname ?? session?.user.name}
          </Txt>
          <Txt tone="muted" numberOfLines={1}>
            {p?.contract?.jobTitle || p?.email || session?.user.email}
          </Txt>
          {p?.school?.schoolName ? (
            <Txt variant="small" tone="muted" numberOfLines={1}>
              {p.school.schoolName}
            </Txt>
          ) : null}
        </View>
        <Ionicons name="chevron-forward" size={18} color={c.muted} />
      </Card>

      <Group title="Pay & documents">
        <Item icon="wallet-outline" label="Pay & payslips" hint={payHint} warn={needsAccount} to="/pay" />
        <Item icon="card-outline" label="My ID card" hint="View, download or print" to="/id-card" />
        <Item icon="mail-outline" label="Appointment letter" hint="The letter the school sent you" to="/appointment-letter" />
      </Group>

      {teachesClasses ? (
        <Group title="Teaching">
          <Item icon="game-controller-outline" label="Quizzes (CBT)" hint="Set quizzes students take in the Practice Arena" to="/quizzes" />
          <Item icon="library-outline" label="Curriculum" hint="Scheme of work, week by week" to="/curriculum" />
          <Item icon="school-outline" label="Past questions" hint="WAEC, NECO and JAMB questions with answers" to="/past-questions" />
        </Group>
      ) : null}

      <Group title="Work">
        {bursar || formTeacher ? (
          <Item icon="cash-outline" label="Student fees" hint={bursar ? 'See balances and record payments' : 'Your class’s fee status'} to="/fees" />
        ) : null}
        <Item icon="airplane-outline" label="Leave requests" hint="Ask for time off and see answers" to="/leave" />
        <Item icon="time-outline" label="My attendance" hint="Clock-in history and late fees" to="/my-attendance" />
        <Item icon="megaphone-outline" label="Announcements" hint="Read and post announcements" to="/announcements" />
      </Group>

      <Group title="Settings">
        <Item icon="person-outline" label="Profile" hint="Photo, phone and emergency contact" to="/settings/profile" />
        <Item icon="key-outline" label="Password" hint="Change your sign-in password" to="/settings/password" />
        <Item icon="contrast-outline" label="Appearance" hint="Light, dark or same as phone" to="/settings/appearance" />
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: space(3), paddingHorizontal: space(4), paddingVertical: space(3), borderTopWidth: 1, borderTopColor: c.border }}>
          <Ionicons name="finger-print" size={22} color={c.primary} />
          <View style={{ flex: 1 }}>
            <Txt weight="medium">Face ID / fingerprint</Txt>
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
      </Group>
      {bioError ? <Notice tone="danger" text={bioError} /> : null}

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

function Group({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <View style={{ gap: space(1.5), marginTop: space(1) }}>
      <Txt variant="small" weight="semibold" tone="muted" style={{ paddingHorizontal: space(1), textTransform: 'uppercase', letterSpacing: 0.5 }}>
        {title}
      </Txt>
      <Card style={{ padding: 0, gap: 0, overflow: 'hidden' }}>{children}</Card>
    </View>
  )
}

/** A row in a group; rows after the first get a divider. */
function Item({ icon, label, hint, to, warn }: { icon: IconName; label: string; hint: string; to: Href; warn?: boolean }) {
  const c = useColors()
  return (
    <Pressable
      onPress={() => router.push(to)}
      accessibilityRole="button"
      style={({ pressed }) => [{ flexDirection: 'row', alignItems: 'center', gap: space(3), paddingHorizontal: space(4), paddingVertical: space(3), borderTopWidth: 1, borderTopColor: c.border, marginTop: -1 }, pressed && { backgroundColor: c.appBg }]}
    >
      <Ionicons name={icon} size={22} color={c.primary} />
      <View style={{ flex: 1 }}>
        <Txt weight="medium">{label}</Txt>
        <Txt variant="small" tone={warn ? 'warning' : 'muted'} numberOfLines={1}>
          {hint}
        </Txt>
      </View>
      <Ionicons name="chevron-forward" size={18} color={c.muted} />
    </Pressable>
  )
}
