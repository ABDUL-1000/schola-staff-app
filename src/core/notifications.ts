import { useInfiniteQuery, useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import * as Notifications from 'expo-notifications'
import { api, get } from './api'
import { useRealtime } from './realtime'
import { portal } from '@/portal'

/** In-app notifications (same list as the web bell), kept live over the socket. */

export interface AppNotification {
  id: string
  kind: string
  title: string
  body: string
  link: string | null
  readAt: string | null
  createdAt: string
}
interface Page {
  unread: number
  items: AppNotification[]
  more: boolean
}

const base = `${portal.prefix}/notifications`
const KEY = ['notifications']

export function useUnreadCount() {
  const q = useQuery({
    queryKey: [...KEY, 'unread'],
    queryFn: async () => (await get<{ unread: number }>(`${base}/unread`)).unread,
    refetchInterval: 120_000,
  })
  // Keep the app icon badge in step.
  if (q.data !== undefined) void Notifications.setBadgeCountAsync(q.data).catch(() => undefined)
  return q
}

export function useNotificationList() {
  return useInfiniteQuery({
    queryKey: [...KEY, 'list'],
    queryFn: ({ pageParam }) => get<Page>(base, { before: pageParam || undefined }),
    initialPageParam: '',
    getNextPageParam: (last) => (last.more ? last.items.at(-1)?.createdAt : undefined),
  })
}

export function useNotificationActions() {
  const qc = useQueryClient()
  const refresh = () => void qc.invalidateQueries({ queryKey: KEY })
  const readOne = useMutation({ mutationFn: (id: string) => api.post(`${base}/${id}/read`), onSuccess: refresh })
  const readAll = useMutation({ mutationFn: () => api.post(`${base}/read-all`), onSuccess: refresh })
  return { readOne, readAll, refresh }
}

/** Refresh the bell when a notification arrives live. */
export function useLiveNotifications() {
  const qc = useQueryClient()
  useRealtime('notification', () => void qc.invalidateQueries({ queryKey: KEY }))
}
