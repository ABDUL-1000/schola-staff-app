# Schola Staff (mobile)

The staff app for Schola, built with Expo (SDK 58) and Expo Router. It talks to the
same API as the web portals (`/staff/...`).

**Version 1:** sign in, Face ID / fingerprint unlock, Today (check in/out, today's
classes), Attendance (works offline), Notifications (live + push), Me.

## Run it

```bash
npm install --legacy-peer-deps
npx expo start
```

- **Against your local backend:** phones can't reach `localhost`. Put your computer's
  Wi-Fi address in `.env.development.local`, then restart Expo:
  `EXPO_PUBLIC_API_URL=http://192.168.1.20:5000/api/v1`
- **Expo Go** runs everything except push notifications (Android) and Face ID.
  For those, use a development build (below).

## One-time setup (accounts)

1. **Expo project:** `npx eas-cli@latest login`, then `npx eas-cli@latest init`. This adds
   `extra.eas.projectId` to `app.json` (push tokens need it).
2. **Android push (Firebase):** create a Firebase project, add an Android app with package
   `com.schola.staff`, create a service-account key (FCM v1), then upload it:
   `npx eas-cli@latest credentials` → Android → Google Service Account → FCM V1.
3. **iOS:** an Apple Developer account. `eas build` sets up certificates and push keys.
4. **Server (optional but recommended):** create an Expo access token with push security
   enabled and set `EXPO_ACCESS_TOKEN` in the backend `.env`.

## Builds

```bash
npx eas-cli@latest build --profile development --platform android   # dev build: push + Face ID
npx eas-cli@latest build --profile preview --platform android       # APK to share for testing
npx eas-cli@latest build --profile production --platform all        # store builds
npx eas-cli@latest submit --platform android                        # upload to Google Play
```

Fixes to JavaScript can ship without a store review with `eas update`.

## Structure (shared with the future student and parent apps)

```
src/
  core/        shared by every Schola app: API client, session, sign-in + biometric lock,
               push, live socket, notifications, offline queue, theme, UI kit
  portal.ts    what makes this the STAFF app (API prefix, login, notification audience)
  app/         screens (Expo Router)
```

A student or parent app copies `src/core` unchanged, writes its own `portal.ts` and
screens. Later, `src/core` can become a shared package.

## How things work

- **Sessions** are kept in the phone's secure storage. Expired sessions refresh once;
  if that fails you're signed out. A wrong password shows the server's message.
- **Biometric unlock** (Me → Security) asks for Face ID / fingerprint when the app opens
  and after 5 minutes in the background.
- **Push:** after sign-in the phone registers its push token with the server
  (`/staff/notifications/devices`). Every in-app notification is also pushed. Signing out
  removes the device; uninstalled apps are removed automatically.
- **Offline attendance:** the class list is cached on the phone. Saving without internet
  queues the register and sends it when you're back online (within the 48-hour window).
  If the server refuses it, it's shown under Attendance with the reason.
