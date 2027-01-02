import { useEffect, useState } from 'react'
import { useColorScheme } from 'react-native'
import { Stack, router } from 'expo-router'
import { StatusBar } from 'expo-status-bar'
import * as SplashScreen from 'expo-splash-screen'
import * as Notifications from 'expo-notifications'
import { useFonts } from 'expo-font'
import { Poppins_400Regular } from '@expo-google-fonts/poppins/400Regular'
import { Poppins_500Medium } from '@expo-google-fonts/poppins/500Medium'
import { Poppins_600SemiBold } from '@expo-google-fonts/poppins/600SemiBold'
import { Poppins_700Bold } from '@expo-google-fonts/poppins/700Bold'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { SafeAreaProvider } from 'react-native-safe-area-context'
import { KeyboardProvider } from 'react-native-keyboard-controller'
import { AuthProvider, useAuth } from '@/core/auth'
import { colors, darkColors, fonts } from '@/core/theme'
import { loadTheme } from '@/core/appearance'
import { useTranslation } from 'react-i18next'
import { loadLanguage, syncLanguage } from '@/core/i18n'
import { BrandSplash } from '@/features/brand-splash'
import { AppUpdates } from '@/core/app-updates'
import { useOfflineDownload } from '@/features/offline-download'

void SplashScreen.preventAutoHideAsync()
// Light / dark / same as phone, as chosen in Settings.
void loadTheme()
// English or Arabic, as saved on this phone (Arabic also turns the layout right to left).
// Nothing is drawn until it's known, so every screen starts in the right language.
const languageReady = loadLanguage().catch(() => 'en')

const queryClient = new QueryClient({
  defaultOptions: { queries: { retry: 1, staleTime: 15_000 } },
})

export default function RootLayout() {
  const [langReady, setLangReady] = useState(false)
  useEffect(() => {
    void languageReady.then(() => setLangReady(true))
  }, [])
  const [fontsLoaded, fontError] = useFonts({
    Poppins_400Regular,
    Poppins_500Medium,
    Poppins_600SemiBold,
    Poppins_700Bold,
  })

  // The native splash stays up until the animated one (BrandSplash) draws its first frame and takes over.
  if ((!fontsLoaded && !fontError) || !langReady) return null
  return (
    <SafeAreaProvider>
      <KeyboardProvider>
        <QueryClientProvider client={queryClient}>
          <AuthProvider>
            <Navigator />
          </AuthProvider>
        </QueryClientProvider>
      </KeyboardProvider>
    </SafeAreaProvider>
  )
}

function Navigator() {
  const { status } = useAuth()
  const { t } = useTranslation()

  // After sign-in, follow the language the school or this person picked (it may have changed elsewhere).
  useEffect(() => {
    if (status === 'signedIn') void syncLanguage()
  }, [status])
  // Save classes, registers, score sheets and the timetable for offline use, without opening each screen.
  useOfflineDownload(status === 'signedIn')
  const dark = useColorScheme() === 'dark'
  const c = dark ? darkColors : colors

  // Tapping a push notification opens the notifications list.
  const lastResponse = Notifications.useLastNotificationResponse()
  useEffect(() => {
    if (status !== 'signedIn' || !lastResponse) return
    router.push('/notifications')
    Notifications.clearLastNotificationResponse()
  }, [lastResponse, status])

  const header = {
    headerShown: true,
    headerStyle: { backgroundColor: c.card },
    headerTintColor: c.text,
    headerTitleStyle: { fontFamily: fonts.semibold },
    headerBackButtonDisplayMode: 'minimal' as const,
  }

  // One BrandSplash in a fixed position, so it keeps animating while the sign-in check finishes.
  return (
    <>
      {status !== 'loading' ? (
        <>
          <StatusBar style={dark ? 'light' : 'dark'} />
          <Stack
            screenOptions={{
              headerShown: false,
              contentStyle: { backgroundColor: c.appBg },
            }}
          >
            <Stack.Protected guard={status === 'signedOut'}>
              <Stack.Screen name="sign-in" />
            </Stack.Protected>
            <Stack.Protected guard={status === 'locked'}>
              <Stack.Screen name="lock" />
            </Stack.Protected>
            <Stack.Protected guard={status === 'signedIn'}>
              <Stack.Screen name="(tabs)" />
              <Stack.Screen name="attendance/[classId]" options={{ ...header, title: t('Register') }} />
              <Stack.Screen name="pay/index" options={{ ...header, title: t('Pay & payslips') }} />
              <Stack.Screen name="pay/[id]" options={{ ...header, title: t('Payslip') }} />
              <Stack.Screen name="pay/account" options={{ ...header, title: t('Salary account') }} />
              <Stack.Screen name="grading/[classId]/[subjectId]" options={{ ...header, title: t('Score sheet') }} />
              <Stack.Screen name="results/[classId]" options={{ ...header, title: t('Class results') }} />
              <Stack.Screen name="results/[classId]/[studentId]" options={{ ...header, title: t('Report card') }} />
              <Stack.Screen name="calculator" options={{ ...header, title: t('Calculator') }} />
              <Stack.Screen name="me" options={{ ...header, title: t('My account') }} />
              <Stack.Screen name="settings/profile" options={{ ...header, title: t('Profile') }} />
              <Stack.Screen name="settings/password" options={{ ...header, title: t('Password') }} />
              <Stack.Screen name="settings/appearance" options={{ ...header, title: t('Appearance') }} />
              <Stack.Screen name="settings/language" options={{ ...header, title: t('Language') }} />
              <Stack.Screen name="id-card" options={{ ...header, title: t('My ID card') }} />
              <Stack.Screen name="appointment-letter" options={{ ...header, title: t('Appointment letter') }} />
              <Stack.Screen name="leave" options={{ ...header, title: t('Leave requests') }} />
              <Stack.Screen name="leave/new" options={{ ...header, title: t('Request leave') }} />
              <Stack.Screen name="my-attendance" options={{ ...header, title: t('My attendance') }} />
              <Stack.Screen name="announcements" options={{ ...header, title: t('Announcements') }} />
              <Stack.Screen name="calendar" options={{ ...header, title: t('School calendar') }} />
              <Stack.Screen name="exam-timetable" options={{ ...header, title: t('Exam timetable') }} />
              <Stack.Screen name="admin/classes/index" options={{ ...header, title: t('Class subjects & periods') }} />
              <Stack.Screen name="admin/classes/[classId]/index" options={{ ...header, title: t('Class subjects') }} />
              <Stack.Screen name="admin/classes/[classId]/periods" options={{ ...header, title: t('Periods') }} />
              <Stack.Screen name="admin/timetable-generate" options={{ ...header, title: t('Generate the timetable') }} />
              <Stack.Screen name="admin/classes/[classId]/overview" options={{ ...header, title: t('Class overview') }} />
              <Stack.Screen name="admin/exam-timetable/index" options={{ ...header, title: t('Exam timetable') }} />
              <Stack.Screen name="admin/exam-timetable/[id]" options={{ ...header, title: t('Exam timetable') }} />
              <Stack.Screen name="fees" options={{ ...header, title: t('Student fees') }} />
              <Stack.Screen name="fees/[studentId]" options={{ ...header, title: t('Student fees') }} />
              <Stack.Screen name="fees/class/[studentId]" options={{ ...header, title: t('Student fees') }} />
              <Stack.Screen name="tertiary/sheet/[courseId]" options={{ ...header, title: t('Score sheet') }} />
              <Stack.Screen name="tertiary/advising" options={{ ...header, title: t('Course advising') }} />
              <Stack.Screen name="tertiary/registration/[id]" options={{ ...header, title: t('Registration') }} />
              <Stack.Screen name="tertiary/results" options={{ ...header, title: t('Results approval') }} />
              <Stack.Screen name="quizzes/index" options={{ ...header, title: t('CBT tests & quizzes') }} />
              <Stack.Screen name="quizzes/new" options={{ ...header, title: t('New CBT') }} />
              <Stack.Screen name="quizzes/[id]/index" options={{ ...header, title: t('CBT') }} />
              <Stack.Screen name="attendance/analysis/[classId]" options={{ ...header, title: t('Attendance analysis') }} />
              <Stack.Screen name="quizzes/[id]/sitting" options={{ ...header, title: t('Who sat it') }} />
              <Stack.Screen name="quizzes/[id]/mark" options={{ ...header, title: t('Mark answers') }} />
              <Stack.Screen name="papers/index" options={{ ...header, title: t('Question papers') }} />
              <Stack.Screen name="papers/new" options={{ ...header, title: t('New question paper') }} />
              <Stack.Screen name="papers/[id]/index" options={{ ...header, title: t('Question paper') }} />
              <Stack.Screen name="papers/[id]/question" options={{ ...header, title: t('Question') }} />
              <Stack.Screen name="papers/[id]/section" options={{ ...header, title: t('Section') }} />
              <Stack.Screen name="review/index" options={{ ...header, title: t('Exam review') }} />
              <Stack.Screen name="review/paper/[id]" options={{ ...header, title: t('Review paper') }} />
              <Stack.Screen name="review/cbt/[id]" options={{ ...header, title: t('Review CBT') }} />
              <Stack.Screen name="quizzes/[id]/write" options={{ ...header, title: t('Write a question') }} />
              <Stack.Screen name="quizzes/[id]/ai" options={{ ...header, title: t('AI questions') }} />
              <Stack.Screen name="quizzes/[id]/word" options={{ ...header, title: t('Upload from Word') }} />
              <Stack.Screen name="form-class/[classId]/index" options={{ ...header, title: t('Form class') }} />
              <Stack.Screen name="form-class/[classId]/add" options={{ ...header, title: t('Add a student') }} />
              <Stack.Screen name="form-class/[classId]/import" options={{ ...header, title: t('Add many students') }} />
              <Stack.Screen name="quizzes/[id]/results" options={{ ...header, title: t('Results') }} />
              <Stack.Screen name="quizzes/[id]/attempt" options={{ ...header, title: t('Answers') }} />
              <Stack.Screen name="past-questions" options={{ ...header, title: t('Past questions') }} />
              <Stack.Screen name="curriculum" options={{ ...header, title: t('Curriculum') }} />
            </Stack.Protected>
          </Stack>
        </>
      ) : null}
      {status !== 'loading' ? <AppUpdates /> : null}
      <BrandSplash ready={status !== 'loading'} />
    </>
  )
}
