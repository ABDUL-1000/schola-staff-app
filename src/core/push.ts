import { Platform } from 'react-native'
import Constants from 'expo-constants'
import * as Device from 'expo-device'
import * as Notifications from 'expo-notifications'
import { AndroidImportance, IosAuthorizationStatus } from 'expo-notifications'
import * as SecureStore from 'expo-secure-store'
import { api } from './api'
import { portal } from '@/portal'

/**
 * Push notifications. After sign-in the phone registers its Expo push token
 * with the server (/<portal>/notifications/devices); every in-app notification
 * is then also pushed to the phone. Sign-out removes the device.
 *
 * Android push needs a development or store build (not Expo Go) and the
 * Firebase (FCM) credentials in the Expo project; iOS needs the Apple account.
 */

const TOKEN_KEY = 'schola.pushToken'

// Show notifications while the app is open too.
Notifications.setNotificationHandler({
  handleNotification: async () => ({ shouldPlaySound: true, shouldSetBadge: true, shouldShowBanner: true, shouldShowList: true }),
})

export type PushStatus = 'registered' | 'denied' | 'unsupported' | 'error'

export async function registerForPush(): Promise<PushStatus> {
  try {
    if (!Device.isDevice) return 'unsupported'
    // Android 13+: the permission prompt only appears once a channel exists.
    if (Platform.OS === 'android') {
      await Notifications.setNotificationChannelAsync('default', {
        name: 'Schola',
        importance: AndroidImportance.HIGH,
        vibrationPattern: [0, 200, 120, 200],
        lightColor: '#0B5CAB',
      })
    }
    const current = await Notifications.getPermissionsAsync()
    let granted = current.granted || current.ios?.status === IosAuthorizationStatus.PROVISIONAL
    if (!granted) granted = (await Notifications.requestPermissionsAsync()).granted
    if (!granted) return 'denied'

    const projectId = (Constants.expoConfig?.extra?.eas?.projectId as string | undefined) ?? Constants.easConfig?.projectId
    if (!projectId) return 'unsupported' // set up with `eas init` (see README)
    const { data: token } = await Notifications.getExpoPushTokenAsync({ projectId })
    await api.post(`${portal.prefix}/notifications/devices`, { token, platform: Platform.OS })
    await SecureStore.setItemAsync(TOKEN_KEY, token)
    return 'registered'
  } catch (e) {
    console.warn('[push] registration failed', e)
    return 'error'
  }
}

/** On sign-out: stop pushes to this phone (best effort). */
export async function unregisterPush() {
  try {
    const token = await SecureStore.getItemAsync(TOKEN_KEY)
    if (token) {
      await api.delete(`${portal.prefix}/notifications/devices`, { data: { token } }).catch(() => undefined)
      await SecureStore.deleteItemAsync(TOKEN_KEY)
    }
    await Notifications.setBadgeCountAsync(0).catch(() => undefined)
  } catch {
    /* ignore */
  }
}
