import { FlatList, Pressable, RefreshControl, View } from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'
import { router } from 'expo-router'
import type { Href } from 'expo-router'
import { Ionicons } from '@expo/vector-icons'
import { useNotificationActions, useNotificationList } from '@/core/notifications'
import type { AppNotification } from '@/core/notifications'
import { Empty, Loading, Txt, useColors } from '@/core/ui'
import { radius, space } from '@/core/theme'

import { tr } from '@/core/i18n'
const ago = (iso: string) => {
  const s = Math.max(1, Math.round((Date.now() - new Date(iso).getTime()) / 1000))
  if (s < 60) return 'just now'
  if (s < 3600) return `${Math.floor(s / 60)} min ago`
  if (s < 86400) return `${Math.floor(s / 3600)} h ago`
  if (s < 7 * 86400) return `${Math.floor(s / 86400)} d ago`
  return new Date(iso).toLocaleDateString()
}

/** The app screen for a notification's (web) link, if the app has one. */
const SCREENS: [string, Href][] = [
  ['/dashboard/hr/payslips', '/pay'],
  // Tertiary: scores submitted / returned / approved, registrations to review.
  ['/dashboard/tertiary/results', '/tertiary/results'],
  ['/dashboard/tertiary/registrations', '/tertiary/advising'],
  ['/dashboard/tertiary/courses', '/grades'],
]
const screenFor = (link: string | null): Href | null => (link ? (SCREENS.find(([web]) => link.startsWith(web))?.[1] ?? null) : null)

export default function NotificationsScreen() {
  const c = useColors()
  const list = useNotificationList()
  const { readOne, readAll } = useNotificationActions()
  const items = list.data?.pages.flatMap((p) => p.items) ?? []
  const unread = list.data?.pages[0]?.unread ?? 0

  const renderItem = ({ item }: { item: AppNotification }) => (
    <Pressable
      onPress={() => {
        if (!item.readAt) readOne.mutate(item.id)
        const to = screenFor(item.link)
        if (to) router.push(to)
      }}
      style={({ pressed }) => [{ backgroundColor: item.readAt ? c.card : c.primarySoft, borderRadius: radius.md, padding: space(3.5), flexDirection: 'row', gap: space(3) }, pressed && { opacity: 0.85 }]}
    >
      <View style={{ width: 8, height: 8, borderRadius: 4, marginTop: 7, backgroundColor: item.readAt ? 'transparent' : c.primary }} />
      <View style={{ flex: 1, gap: 2 }}>
        <Txt weight={item.readAt ? 'regular' : 'semibold'}>{item.title}</Txt>
        <Txt variant="small" tone="muted">
          {item.body}
        </Txt>
        <Txt variant="small" tone="muted">
          {ago(item.createdAt)}
        </Txt>
      </View>
    </Pressable>
  )

  return (
    <SafeAreaView edges={['top']} style={{ flex: 1, backgroundColor: c.appBg }}>
      <View style={{ paddingHorizontal: space(4), paddingTop: space(4), paddingBottom: space(2), flexDirection: 'row', alignItems: 'center' }}>
        <View style={{ flex: 1 }}>
          <Txt variant="display">{tr('Notifications')}</Txt>
          <Txt tone="muted">{unread ? `${unread} unread` : "You're all caught up"}</Txt>
        </View>
        {unread > 0 && (
          <Pressable onPress={() => readAll.mutate()} style={{ flexDirection: 'row', alignItems: 'center', gap: 4, padding: space(2) }}>
            <Ionicons name="checkmark-done" size={18} color={c.primary} />
            <Txt tone="primary" weight="medium">
              {tr('Mark all read')}
            </Txt>
          </Pressable>
        )}
      </View>
      {list.isLoading ? (
        <Loading />
      ) : (
        <FlatList
          data={items}
          keyExtractor={(n) => n.id}
          renderItem={renderItem}
          contentContainerStyle={{ padding: space(4), gap: space(2), flexGrow: 1 }}
          refreshControl={<RefreshControl refreshing={list.isRefetching} onRefresh={() => void list.refetch()} tintColor={c.primary} />}
          onEndReached={() => list.hasNextPage && void list.fetchNextPage()}
          ListEmptyComponent={<Empty icon={<Ionicons name="notifications-off-outline" size={36} color={c.muted} />} title={tr('No notifications yet')} text={tr('Approvals, reminders and payments will show up here.')} />}
        />
      )}
    </SafeAreaView>
  )
}
