import * as SecureStore from 'expo-secure-store'
import * as Device from 'expo-device'

/**
 * A random id for this phone, kept in secure storage (not backed up, so it
 * doesn't move to a new phone). The school approves the phone staff clock in
 * from by this id. Reinstalling the app makes a new one.
 */
const KEY = 'schola.device-id'
const opts = { keychainAccessible: SecureStore.AFTER_FIRST_UNLOCK_THIS_DEVICE_ONLY }

let cached: Promise<string> | null = null

const randomId = () => {
  const hex = (n: number) => Array.from({ length: n }, () => Math.floor(Math.random() * 16).toString(16)).join('')
  return `app-${Date.now().toString(36)}-${hex(12)}-${hex(12)}`
}

export function getDeviceId() {
  cached ??= (async () => {
    try {
      const saved = await SecureStore.getItemAsync(KEY, opts)
      if (saved) return saved
      const id = randomId()
      await SecureStore.setItemAsync(KEY, id, opts)
      return id
    } catch {
      cached = null
      return randomId()
    }
  })()
  return cached
}

/** e.g. "Samsung SM-A155F". */
export const deviceLabel = () => [Device.manufacturer, Device.modelName].filter(Boolean).join(' ').slice(0, 100) || 'Phone'

/** Headers the API uses to recognise this phone for clock-in. */
export async function deviceHeaders() {
  return { 'X-Device-Id': await getDeviceId(), 'X-Device-Kind': 'APP', 'X-Device-Name': deviceLabel() }
}
