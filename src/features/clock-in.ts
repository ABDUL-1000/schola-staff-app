import * as Location from 'expo-location'
import * as LocalAuthentication from 'expo-local-authentication'
import * as ImagePicker from 'expo-image-picker'
import { Linking, Platform } from 'react-native'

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

/** Readings this good are used straight away; rougher ones are kept while the phone keeps looking. */
const GOOD_ENOUGH_M = 50
/** How long to keep looking for a precise reading. */
const LOOK_FOR_MS = 15_000

/** Only "approximate" location was allowed (Android 12+ "Approximate", iOS "Precise Location" off): readings are 1–3 km off. */
const isApproximate = (p: Location.LocationPermissionResponse) => p.android?.accuracy === 'coarse' || p.ios?.accuracy === 'reduced'

/**
 * Ask for location (once) and read a fresh, precise fix. Throws LocationProblem with text to show.
 *
 * The first reading Android gives is often from phone masts (1–2 km off). So the
 * phone keeps reading for up to 15 seconds and uses the first reading within 50 m,
 * or the most precise one it got.
 */
export async function getClockInPosition(): Promise<ClockInPosition> {
  let perm = await Location.getForegroundPermissionsAsync()
  // Not allowed yet, or only approximate: ask (Android then offers "Precise").
  if ((perm.status !== 'granted' || isApproximate(perm)) && perm.canAskAgain) perm = await Location.requestForegroundPermissionsAsync()
  if (perm.status !== 'granted') {
    throw new LocationProblem('Your school needs your location to clock you in and out. Allow location for Schola Staff in Settings.', !perm.canAskAgain)
  }
  if (isApproximate(perm)) {
    throw new LocationProblem(
      Platform.OS === 'ios'
        ? 'Schola Staff only has your approximate location. In Settings → Schola Staff → Location, turn on "Precise Location", then try again.'
        : 'Schola Staff only has your approximate location. In Settings → Apps → Schola Staff → Permissions → Location, turn on "Use precise location", then try again.',
      true,
    )
  }
  if (!(await Location.hasServicesEnabledAsync())) {
    throw new LocationProblem('Location is switched off on this phone. Turn it on and try again.')
  }
  // Android: offer to switch on Google Location Accuracy (Wi-Fi + GPS) if it's off.
  if (Platform.OS === 'android') await Location.enableNetworkProviderAsync().catch(() => undefined)

  const best = await new Promise<Location.LocationObject | null>((resolve) => {
    let top: Location.LocationObject | null = null
    let sub: Location.LocationSubscription | null = null
    let done = false
    const finish = () => {
      if (done) return
      done = true
      clearTimeout(timer)
      sub?.remove()
      resolve(top)
    }
    const timer = setTimeout(finish, LOOK_FOR_MS)
    const take = (fix: Location.LocationObject) => {
      const acc = fix.coords.accuracy ?? Infinity
      if (!top || acc < (top.coords.accuracy ?? Infinity)) top = fix
      if (acc <= GOOD_ENOUGH_M) finish()
    }
    Location.watchPositionAsync({ accuracy: Location.Accuracy.BestForNavigation, timeInterval: 1000, distanceInterval: 0 }, take)
      .then((s) => {
        sub = s
        if (done) s.remove()
      })
      .catch(() => {
        // Watching failed: one plain reading instead.
        Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Highest })
          .then(take)
          .catch(() => undefined)
          .finally(finish)
      })
  })
  if (!best) throw new LocationProblem("Couldn't find where you are. Step outside or near a window and try again.")
  return { latitude: best.coords.latitude, longitude: best.coords.longitude, accuracy: best.coords.accuracy ?? null, mocked: best.mocked === true }
}

/** A step of clocking in the staff member stopped or couldn't do (message to show). */
export class ClockInStopped extends Error {
  constructor(
    message: string,
    readonly openSettings = false,
  ) {
    super(message)
  }
}

/**
 * Fingerprint, face or the phone's PIN/pattern, so only the phone's owner can
 * clock in. Phones with no lock at all skip this.
 */
export async function confirmItsYou() {
  try {
    const level = await LocalAuthentication.getEnrolledLevelAsync()
    if (level === LocalAuthentication.SecurityLevel.NONE) return
  } catch {
    return
  }
  const r = await LocalAuthentication.authenticateAsync({ promptMessage: "Confirm it's you to clock in", cancelLabel: 'Cancel', disableDeviceFallback: false })
  if (!r.success) {
    if (r.error === 'not_enrolled' || r.error === 'passcode_not_set' || r.error === 'not_available') return
    throw new ClockInStopped(r.error === 'lockout' ? 'Too many tries. Unlock your phone, then try again.' : 'Clock-in cancelled.')
  }
}

/** A quick front-camera selfie (when the school asks for one). */
export async function takeClockInSelfie() {
  let perm = await ImagePicker.getCameraPermissionsAsync()
  if (!perm.granted && perm.canAskAgain) perm = await ImagePicker.requestCameraPermissionsAsync()
  if (!perm.granted) throw new ClockInStopped('Your school asks for a selfie when you clock in. Allow the camera for Schola Staff in Settings.', !perm.canAskAgain)
  const shot = await ImagePicker.launchCameraAsync({ cameraType: ImagePicker.CameraType.front, mediaTypes: ['images'], quality: 0.5, allowsEditing: false, exif: false })
  const photo = shot.canceled ? undefined : shot.assets[0]
  if (!photo) throw new ClockInStopped('Take a selfie to clock in.')
  return { uri: photo.uri, type: photo.mimeType || 'image/jpeg', name: photo.fileName || 'selfie.jpg' }
}

// ── The school's location rule, checked on the phone (for clocking offline) ──
// Same numbers and wording as the backend's utils/clock-in-location.ts, so an offline
// clock-in or out is refused on the spot instead of being refused later when it syncs.
const MAX_ACCURACY = 300
const ACCURACY_SLACK = 50

function distanceMeters(aLat: number, aLng: number, bLat: number, bLng: number) {
  const R = 6371000
  const rad = (d: number) => (d * Math.PI) / 180
  const dLat = rad(bLat - aLat)
  const dLng = rad(bLng - aLng)
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(rad(aLat)) * Math.cos(rad(bLat)) * Math.sin(dLng / 2) ** 2
  return 2 * R * Math.asin(Math.min(1, Math.sqrt(h)))
}

/** Throws ClockInStopped if this position isn't allowed by the school's (saved) locations. */
export function checkClockInPosition(rule: ClockInRule | undefined, position: ClockInPosition | undefined, action: 'in' | 'out') {
  if (!rule?.locationRequired || !rule.locations.length) return
  const verb = `clock ${action}`
  if (!position) throw new ClockInStopped(`Your school needs your location to ${action === 'in' ? 'clock you in' : 'clock you out'}. Turn on location for Schola and try again.`)
  if (position.mocked) throw new ClockInStopped(`A fake-location app is on. Turn it off to ${verb}.`)
  if (position.accuracy != null && position.accuracy > MAX_ACCURACY) {
    throw new ClockInStopped(`Your location is too rough (about ${Math.round(position.accuracy)} m). Turn on precise location, step outside or near a window, and try again.`)
  }
  const measured = rule.locations.map((l) => ({ l, d: distanceMeters(position.latitude, position.longitude, l.latitude, l.longitude) }))
  const slack = Math.min(position.accuracy ?? 0, ACCURACY_SLACK)
  if (measured.some((x) => x.d - slack <= x.l.radiusMeters)) return
  const nearest = [...measured].sort((a, b) => a.d - a.l.radiusMeters - (b.d - b.l.radiusMeters))[0]
  const away = Math.round(nearest.d)
  const far = away >= 1000 ? `${(away / 1000).toFixed(1)} km` : `${away} m`
  throw new ClockInStopped(`You're about ${far} from ${nearest.l.name}. You can only ${verb} at school (within ${nearest.l.radiusMeters} m).`)
}
