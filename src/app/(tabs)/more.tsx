import { Pressable, View } from 'react-native'
import { router, type Href } from 'expo-router'
import { Ionicons } from '@expo/vector-icons'
import { useAuth } from '@/core/auth'
import { Screen, Txt, useColors } from '@/core/ui'
import { radius, space } from '@/core/theme'
import { useSalaryAccount } from '@/features/pay/api'
import { isSchoolAdmin, useProfile } from '@/features/profile/api'
import { isBursar } from '@/features/fees/api'
import { isExamOfficer } from '@/features/review/api'
import { useTeaching } from '@/features/grading/api'
import { useIsTertiary } from '@/features/tertiary/api'
import { useTranslation } from 'react-i18next'
import { Group, Item, MyAvatar } from '@/features/menu'

import { tr } from '@/core/i18n'
/** More: teaching tools, work, pay and documents. Your account and settings are behind your photo. */
export default function MoreScreen() {
  const { t } = useTranslation()
  const c = useColors()
  const { session } = useAuth()
  const profile = useProfile()
  const account = useSalaryAccount()
  const p = profile.data
  const acct = account.data
  const payHint = acct?.pending ? t('New account waiting for school approval') : acct?.current ? t('Salary to {{bank}} {{account}}', { bank: acct.current.bankName, account: acct.current.accountNumber }) : account.isSuccess ? t('Add your salary account') : t('Salary account and payslips')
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
        <Txt variant="display">{t('More')}</Txt>
        <Pressable onPress={() => router.push('/me')} accessibilityRole="button" accessibilityLabel={t('My account')} hitSlop={8} style={({ pressed }) => [{ borderRadius: radius.pill }, pressed && { opacity: 0.7 }]}>
          <MyAvatar size={40} />
        </Pressable>
      </View>

      {teachesClasses ? (
        <Group title={t('Teaching')}>
          <Item icon="desktop-outline" label={t('CBT tests, exams & quizzes')} hint={t('Set CBT, mark theory answers, allow make-ups')} to="/quizzes" />
          <Item icon="document-text-outline" label={t('Question papers')} hint={t('Written test and exam papers for approval')} to="/papers" />
          <Item icon="library-outline" label={t('Curriculum')} hint={t('Scheme of work, week by week')} to="/curriculum" />
          <Item icon="school-outline" label={t('Past questions')} hint={t('WAEC, NECO and JAMB questions with answers')} to="/past-questions" />
        </Group>
      ) : null}

      {isSchoolAdmin(p) ? (
        <Group title={t('School admin')}>
          <Item icon="folder-open-outline" label={t('Class subjects & periods')} hint={t('Subjects, teachers and timetable periods for each class')} to={'/admin/classes' as Href} />
          <Item icon="sparkles-outline" label={t('Generate the timetable')} hint={t('Build it from teachers’ subjects; try options, use one')} to={'/admin/timetable-generate' as Href} />
          <Item icon="reader-outline" label={t('Exam timetable')} hint={t('From approved papers and CBTs; invigilators, rooms, publish')} to={'/admin/exam-timetable' as Href} />
        </Group>
      ) : null}

      {isExamOfficer(p) ? (
        <Group title={t('Exam officer')}>
          <Item icon="shield-checkmark-outline" label={t('Exam review')} hint={t('Approve or return question papers and CBT')} to="/review" />
        </Group>
      ) : null}

      {formTeacher ? (
        <Group title={t('My form class')}>
          {teaching.formClasses.map((fc) => (
            <Item key={fc.classId} icon="people-outline" label={fc.className} hint={t('See your students, add one or add many')} to={`/form-class/${fc.classId}`} />
          ))}
        </Group>
      ) : null}

      <Group title={t('Work')}>
        {bursar || formTeacher ? (
          <Item icon="cash-outline" label={t('Student fees')} hint={bursar ? t('See balances and record payments') : t('Your class’s fee status')} to="/fees" />
        ) : null}
        <Item icon="airplane-outline" label={t('Leave requests')} hint={t('Ask for time off and see answers')} to="/leave" />
        <Item icon="time-outline" label={t('My attendance')} hint={t('Clock-in history and late fees')} to="/my-attendance" />
        <Item icon="megaphone-outline" label={t('Announcements')} hint={t('Read and post announcements')} to="/announcements" />
        <Item icon="calendar-outline" label={t('School calendar')} hint={t('Term dates, holidays and school events')} to={'/calendar' as Href} />
        <Item icon="time-outline" label={t('My exam timetable')} hint={t('Invigilation duties and your classes’ papers')} to={'/exam-timetable' as Href} />
        <Item icon="calculator-outline" label={t('Calculator')} hint={t('Scientific calculator, works offline')} to="/calculator" />
      </Group>

      <Group title={t('Pay & documents')}>
        <Item icon="wallet-outline" label={t('Pay & payslips')} hint={payHint} warn={needsAccount} to="/pay" />
        <Item icon="card-outline" label={t('My ID card')} hint={t('View, download or print')} to="/id-card" />
        <Item icon="mail-outline" label={t('Appointment letter')} hint={t('The letter the school sent you')} to="/appointment-letter" />
      </Group>

      <Group title={t('Account')}>
        <Item icon="person-circle-outline" label={t('My account')} hint={p?.fullname ?? session?.user.name ?? t('Profile, password and sign out')} to="/me" />
        <Item icon="settings-outline" label={t('Settings')} hint={t('Password, appearance, language, Face ID')} to="/me" />
      </Group>
      <Txt variant="small" tone="muted" style={{ textAlign: 'center', marginTop: space(2) }}>
        <Ionicons name="shield-checkmark-outline" size={12} color={c.muted} />{' '}{tr('Schola Staff')}
      </Txt>
    </Screen>
  )
}
