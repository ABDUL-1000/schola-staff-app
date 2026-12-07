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

void SplashScreen.preventAutoHideAsync()

const queryClient = new QueryClient({
  defaultOptions: { queries: { retry: 1, staleTime: 15_000 } },
})

export default function RootLayout() {
  const [fontsLoaded, fontError] = useFonts({ Poppins_400Regular, Poppins_500Medium, Poppins_600SemiBold, Poppins_700Bold })

  useEffect(() => {
    if (fontsLoaded || fontError) void SplashScreen.hideAsync()
  }, [fontsLoaded, fontError])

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

  const header = { headerShown: true, headerStyle: { backgroundColor: c.card }, headerTintColor: c.text, headerTitleStyle: { fontFamily: fonts.semibold }, headerBackButtonDisplayMode: 'minimal' as const }

  if (status === 'loading') return null
  return (
    <>
      <StatusBar style={dark ? 'light' : 'dark'} />
      <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: c.appBg } }}>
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
        </Stack.Protected>
      </Stack>
    </>
  )
}
