import { Tabs } from 'expo-router'
import { Ionicons } from '@expo/vector-icons'
import { useLiveNotifications, useUnreadCount } from '@/core/notifications'
import { useColors } from '@/core/ui'
import { fonts } from '@/core/theme'
import { useTranslation } from 'react-i18next'
import { useIsTertiary } from '@/features/tertiary/api'

type IconName = React.ComponentProps<typeof Ionicons>['name']
/** Tab icon (the navigator's colour can be null; Ionicons wants a string). */
const tabIcon = (name: IconName) =>
  function TabIcon({ color, size }: { color: unknown; size: number }) {
    return <Ionicons name={name} size={size} color={typeof color === 'string' ? color : undefined} />
  }

export default function TabsLayout() {
  const { t } = useTranslation()
  const c = useColors()
  const unread = useUnreadCount().data ?? 0
  useLiveNotifications()
  // Tertiary institutions have courses, not classes: no class register, and Grades becomes Courses.
  const tertiary = useIsTertiary()
  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: c.primary,
        tabBarInactiveTintColor: c.muted,
        tabBarStyle: { backgroundColor: c.card, borderTopColor: c.border },
        tabBarLabelStyle: { fontFamily: fonts.medium, fontSize: 11 },
      }}
    >
      <Tabs.Screen name="index" options={{ title: t('Today'), tabBarIcon: tabIcon('today-outline') }} />
      <Tabs.Screen name="attendance" options={{ title: t('Attendance'), tabBarIcon: tabIcon('checkbox-outline'), href: tertiary ? null : undefined }} />
      <Tabs.Screen name="grades" options={tertiary ? { title: t('Courses'), tabBarIcon: tabIcon('library-outline') } : { title: t('Grades'), tabBarIcon: tabIcon('school-outline') }} />
      <Tabs.Screen
        name="notifications"
        options={{
          title: t('Notifications'),
          tabBarBadge: unread > 0 ? (unread > 99 ? '99+' : unread) : undefined,
          tabBarIcon: tabIcon('notifications-outline'),
        }}
      />
      <Tabs.Screen name="more" options={{ title: t('More'), tabBarIcon: tabIcon('grid-outline') }} />
    </Tabs>
  )
}
