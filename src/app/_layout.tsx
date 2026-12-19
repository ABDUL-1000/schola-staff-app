import { useEffect } from 'react'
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
import { AuthProvider, useAuth } from '@/core/auth'
import { colors, darkColors, fonts } from '@/core/theme'
import { loadTheme } from '@/core/appearance'
import { BrandSplash } from '@/features/brand-splash'
import { AppUpdates } from '@/core/app-updates'

void SplashScreen.preventAutoHideAsync()
// Light / dark / same as phone, as chosen in Settings.
void loadTheme()

const queryClient = new QueryClient({
  defaultOptions: { queries: { retry: 1, staleTime: 15_000 } },
})

export default function RootLayout() {
  const [fontsLoaded, fontError] = useFonts({
    Poppins_400Regular,
    Poppins_500Medium,
    Poppins_600SemiBold,
    Poppins_700Bold,
  })

  // The native splash stays up until the animated one (BrandSplash) draws its first frame and takes over.
  if (!fontsLoaded && !fontError) return null
  return (
    <SafeAreaProvider>
      <QueryClientProvider client={queryClient}>
        <AuthProvider>
          <Navigator />
        </AuthProvider>
      </QueryClientProvider>
    </SafeAreaProvider>
  )
}

function Navigator() {
  const { status } = useAuth()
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
              <Stack.Screen name="attendance/[classId]" options={{ ...header, title: 'Register' }} />
              <Stack.Screen name="pay/index" options={{ ...header, title: 'Pay & payslips' }} />
              <Stack.Screen name="pay/[id]" options={{ ...header, title: 'Payslip' }} />
              <Stack.Screen name="pay/account" options={{ ...header, title: 'Salary account' }} />
              <Stack.Screen name="grading/[classId]/[subjectId]" options={{ ...header, title: 'Score sheet' }} />
              <Stack.Screen name="results/[classId]" options={{ ...header, title: 'Class results' }} />
              <Stack.Screen name="results/[classId]/[studentId]" options={{ ...header, title: 'Report card' }} />
              <Stack.Screen name="me" options={{ ...header, title: 'My account' }} />
              <Stack.Screen name="settings/profile" options={{ ...header, title: 'Profile' }} />
              <Stack.Screen name="settings/password" options={{ ...header, title: 'Password' }} />
              <Stack.Screen name="settings/appearance" options={{ ...header, title: 'Appearance' }} />
              <Stack.Screen name="id-card" options={{ ...header, title: 'My ID card' }} />
              <Stack.Screen name="appointment-letter" options={{ ...header, title: 'Appointment letter' }} />
              <Stack.Screen name="leave" options={{ ...header, title: 'Leave requests' }} />
              <Stack.Screen name="leave/new" options={{ ...header, title: 'Request leave' }} />
              <Stack.Screen name="my-attendance" options={{ ...header, title: 'My attendance' }} />
              <Stack.Screen name="announcements" options={{ ...header, title: 'Announcements' }} />
              <Stack.Screen name="fees" options={{ ...header, title: 'Student fees' }} />
              <Stack.Screen name="fees/[studentId]" options={{ ...header, title: 'Student fees' }} />
              <Stack.Screen name="fees/class/[studentId]" options={{ ...header, title: 'Student fees' }} />
              <Stack.Screen name="tertiary/sheet/[courseId]" options={{ ...header, title: 'Score sheet' }} />
              <Stack.Screen name="tertiary/advising" options={{ ...header, title: 'Course advising' }} />
              <Stack.Screen name="tertiary/registration/[id]" options={{ ...header, title: 'Registration' }} />
              <Stack.Screen name="tertiary/results" options={{ ...header, title: 'Results approval' }} />
              <Stack.Screen name="quizzes/index" options={{ ...header, title: 'Quizzes' }} />
              <Stack.Screen name="quizzes/new" options={{ ...header, title: 'New quiz' }} />
              <Stack.Screen name="quizzes/[id]/index" options={{ ...header, title: 'Quiz' }} />
              <Stack.Screen name="quizzes/[id]/write" options={{ ...header, title: 'Write a question' }} />
              <Stack.Screen name="quizzes/[id]/ai" options={{ ...header, title: 'AI questions' }} />
              <Stack.Screen name="quizzes/[id]/word" options={{ ...header, title: 'Upload from Word' }} />
              <Stack.Screen name="form-class/[classId]/index" options={{ ...header, title: 'Form class' }} />
              <Stack.Screen name="form-class/[classId]/add" options={{ ...header, title: 'Add a student' }} />
              <Stack.Screen name="form-class/[classId]/import" options={{ ...header, title: 'Add many students' }} />
              <Stack.Screen name="quizzes/[id]/results" options={{ ...header, title: 'Results' }} />
              <Stack.Screen name="quizzes/[id]/attempt" options={{ ...header, title: 'Answers' }} />
              <Stack.Screen name="past-questions" options={{ ...header, title: 'Past questions' }} />
              <Stack.Screen name="curriculum" options={{ ...header, title: 'Curriculum' }} />
            </Stack.Protected>
          </Stack>
        </>
      ) : null}
      {status !== 'loading' ? <AppUpdates /> : null}
      <BrandSplash ready={status !== 'loading'} />
    </>
  )
}
