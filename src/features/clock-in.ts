import * as Location from 'expo-location'
import { Linking } from 'react-native'

/** Where the phone is, to prove you're at school when you clock in or out. */
export interface ClockInPosition {
  latitude: number
  longitude: number
  /** Metres. */
  accuracy: number | null
  /** Android: the position came from a fake-location app. */
  mocked: boolean
}

/** Places the school lets staff clock in from (empty: anywhere). */
export interface ClockInRule {
  locationRequired: boolean
  locations: { id: string; name: string; latitude: number; longitude: number; radiusMeters: number }[]
}

export class LocationProblem extends Error {
  /** Show an "Open settings" button: permission was refused for good. */
  constructor(
    message: string,
    readonly openSettings = false,
  ) {
    super(message)
  }
}

export const openLocationSettings = () => void Linking.openSettings()

/** Ask for location (once) and read a fresh, precise fix. Throws LocationProblem with text to show. */
export async function getClockInPosition(): Promise<ClockInPosition> {
  let perm = await Location.getForegroundPermissionsAsync()
  if (perm.status !== 'granted' && perm.canAskAgain) perm = await Location.requestForegroundPermissionsAsync()
  if (perm.status !== 'granted') {
    throw new LocationProblem('Your school needs your location to clock you in and out. Allow location for Schola Staff in Settings.', !perm.canAskAgain)
  }
  if (!(await Location.hasServicesEnabledAsync())) {
    throw new LocationProblem('Location is switched off on this phone. Turn it on and try again.')
  }
  try {
    const fix = await Promise.race([
      Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.High }),
      new Promise<never>((_, reject) => setTimeout(() => reject(new Error('timeout')), 20_000)),
    ])
    return { latitude: fix.coords.latitude, longitude: fix.coords.longitude, accuracy: fix.coords.accuracy ?? null, mocked: fix.mocked === true }
  } catch {
    throw new LocationProblem("Couldn't find where you are. Step outside or near a window and try again.")
  }
}
