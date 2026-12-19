import AsyncStorage from '@react-native-async-storage/async-storage'
import { get } from './api'
import type { APIError } from './api'

/**
 * GET that keeps its last answer on the phone, so screens still open without internet
 * (class lists, terms, score sheets). Online it always fetches fresh; only a network
 * failure falls back to the saved copy. Cleared on sign-out.
 */
const PREFIX = 'schola.cache:'

export async function getCached<T>(path: string): Promise<T> {
  try {
    const data = await get<T>(path)
    await AsyncStorage.setItem(PREFIX + path, JSON.stringify(data)).catch(() => undefined)
    return data
  } catch (e) {
    if ((e as APIError).statusCode !== 0) throw e
    const raw = await AsyncStorage.getItem(PREFIX + path).catch(() => null)
    if (raw === null) throw e
    return JSON.parse(raw) as T
  }
}

/** Forget every saved copy (another person may sign in next). */
export async function clearOfflineCache() {
  const keys = (await AsyncStorage.getAllKeys().catch(() => [] as readonly string[])).filter((k) => k.startsWith(PREFIX) || k.startsWith('schola.register.') || k === 'schola.offlineReady' || k === 'schola.attendanceToday' || k === 'schola.clockAnchor')
  if (keys.length) await AsyncStorage.multiRemove(keys).catch(() => undefined)
}
