import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { api, get } from '@/core/api'

/** The signed-in staff member's profile (same API as the web portal's Settings page). */

export interface Profile {
  id: string
  fullname: string
  email: string
  phone: string
  title: string | null
  gender: string | null
  profileImage: string | null
  /** e.g. BURSAR, ADMIN (extra duties the school gave this staff member). */
  designations?: string[]
  /** Older flag that also makes someone finance staff. */
  canManageFinance?: boolean
  /** Older staff made admins before designations existed have roles = ADMIN. */
  roles?: string
  school?: { schoolName: string; logo?: string | null } | null
  department?: { name: string } | null
  branch?: { name: string } | null
  contract?: { jobTitle?: string | null; employmentType?: string | null; startDate?: string | null; nextOfKinName?: string | null; nextOfKinPhone?: string | null } | null
}

/** Fields staff may change themselves (the API refuses anything else). */
export interface ProfileUpdate {
  phone?: string
  profileImage?: string | null
  title?: string | null
  gender?: string | null
  nextOfKinName?: string | null
  nextOfKinPhone?: string | null
}

/** Must match the list the API accepts. */
export const TITLES = ['Mr', 'Mrs', 'Miss', 'Ms', 'Dr', 'Prof', 'Rev', 'Engr', 'Barr', 'Alhaji', 'Alhaja', 'Mallam', 'Pastor']
export const EMPLOYMENT: Record<string, string> = { FULL_TIME: 'Full time', PART_TIME: 'Part time', CONTRACT: 'Contract' }

/** School admin duty (same rule as the server): may open every class, not just the ones they lead. */
export const isSchoolAdmin = (p: Profile | null | undefined) => !!p && ((p.designations ?? []).includes('ADMIN') || p.roles === 'ADMIN')

export const useProfile = () => useQuery({ queryKey: ['profile'], queryFn: () => get<Profile>('/staff/user/profile') })

/** Save profile changes, then refresh everything that shows them (Me tab, ID card). */
export function useSaveProfile() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (data: ProfileUpdate) => (await api.patch('/staff/user/profile', data)).data.data,
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['profile'] })
      void qc.invalidateQueries({ queryKey: ['id-card'] })
    },
  })
}

/** Upload a photo from the phone; returns its URL. */
export async function uploadPhoto(asset: { uri: string; fileName?: string | null; mimeType?: string }, folder = 'staff') {
  const form = new FormData()
  const type = asset.mimeType || 'image/jpeg'
  const name = asset.fileName || `photo.${type.split('/')[1] || 'jpg'}`
  // React Native's FormData takes { uri, name, type } for a file.
  form.append('file', { uri: asset.uri, name, type } as unknown as Blob)
  form.append('folder', folder)
  const r = await api.post('/upload', form, { headers: { 'Content-Type': 'multipart/form-data' }, timeout: 60_000 })
  return (r.data.data as { url: string }).url
}
