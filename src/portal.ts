/**
 * What makes this app the STAFF app. Everything in src/core is shared with the
 * future student and parent apps; only this file (and src/app, src/features)
 * changes between them.
 */
export interface PortalConfig {
  /** Notification audience on the server. */
  audience: 'STAFF' | 'STUDENT' | 'GUARDIAN'
  /** API prefix, e.g. "/staff". */
  prefix: string
  loginPath: string
  refreshPath: string
  /** Server logout, if the portal has one (tokens are cleared on the phone either way). */
  logoutPath?: string
  /** Label on the sign-in screen. */
  name: string
  /** Turn the login response into the session. */
  readLogin: (data: any) => { user: SessionUser; accessToken: string; refreshToken: string }
}

export interface SessionUser {
  id: string
  name: string
  email: string | null
  photo: string | null
  schoolId: string | null
}

export const portal: PortalConfig = {
  audience: 'STAFF',
  prefix: '/staff',
  loginPath: '/staff/auth/login',
  refreshPath: '/staff/auth/refresh-token',
  name: 'Staff',
  readLogin: (d) => ({
    user: { id: d.staff.id, name: d.staff.fullname, email: d.staff.email ?? null, photo: d.staff.profileImage ?? null, schoolId: d.staff.schoolId ?? null },
    accessToken: d.tokens.accessToken,
    refreshToken: d.tokens.refreshToken,
  }),
}
