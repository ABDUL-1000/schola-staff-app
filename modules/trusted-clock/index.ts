import { requireOptionalNativeModule } from 'expo'

/**
 * The phone's uptime counter: milliseconds since it started, counting sleep. Changing the
 * clock or time zone doesn't touch it, so it times offline clock-ins honestly.
 * Missing in Expo Go and in builds made before this module was added.
 */
interface TrustedClockNative {
  elapsedMs(): number
  /** Changes on every restart (Android: boot count; iOS: boot session id). */
  bootId(): string
}

export const TrustedClock = requireOptionalNativeModule<TrustedClockNative>('TrustedClock')
