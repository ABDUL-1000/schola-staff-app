import { Pressable, View } from 'react-native'
import { router } from 'expo-router'
import { Ionicons } from '@expo/vector-icons'
import { useAuth } from '@/core/auth'
import { Screen, Txt, useColors } from '@/core/ui'
import { radius, space } from '@/core/theme'
import { useSalaryAccount } from '@/features/pay/api'
import { useProfile } from '@/features/profile/api'
import { isBursar } from '@/features/fees/api'
import { useTeaching } from '@/features/grading/api'
import { useIsTertiary } from '@/features/tertiary/api'
import { Group, Item, MyAvatar } from '@/features/menu'

/** More: teaching tools, work, pay and documents. Your account and settings are behind your photo. */
export default function MoreScreen() {
  const c = useColors()
  const { session } = useAuth()
  const profile = useProfile()
  const account = useSalaryAccount()
  const p = profile.data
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
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
        <Txt variant="display">More</Txt>
        <Pressable onPress={() => router.push('/me')} accessibilityRole="button" accessibilityLabel="My account" hitSlop={8} style={({ pressed }) => [{ borderRadius: radius.pill }, pressed && { opacity: 0.7 }]}>
          <MyAvatar size={40} />
        </Pressable>
      </View>

      {teachesClasses ? (
        <Group title="Teaching">
          <Item icon="game-controller-outline" label="Quizzes (CBT)" hint="Set quizzes students take in the Practice Arena" to="/quizzes" />
          <Item icon="library-outline" label="Curriculum" hint="Scheme of work, week by week" to="/curriculum" />
          <Item icon="school-outline" label="Past questions" hint="WAEC, NECO and JAMB questions with answers" to="/past-questions" />
        </Group>
      ) : null}

      {formTeacher ? (
        <Group title="My form class">
          {teaching.formClasses.map((fc) => (
            <Item key={fc.classId} icon="people-outline" label={fc.className} hint="See your students, add one or add many" to={`/form-class/${fc.classId}`} />
          ))}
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

      <Group title="Pay & documents">
        <Item icon="wallet-outline" label="Pay & payslips" hint={payHint} warn={needsAccount} to="/pay" />
        <Item icon="card-outline" label="My ID card" hint="View, download or print" to="/id-card" />
        <Item icon="mail-outline" label="Appointment letter" hint="The letter the school sent you" to="/appointment-letter" />
      </Group>

      <Group title="Account">
        <Item icon="person-circle-outline" label="My account" hint={p?.fullname ?? session?.user.name ?? 'Profile, password and sign out'} to="/me" />
        <Item icon="settings-outline" label="Settings" hint="Password, appearance, Face ID" to="/me" />
      </Group>
      <Txt variant="small" tone="muted" style={{ textAlign: 'center', marginTop: space(2) }}>
        <Ionicons name="shield-checkmark-outline" size={12} color={c.muted} /> Schola Staff
      </Txt>
    </Screen>
  )
}
