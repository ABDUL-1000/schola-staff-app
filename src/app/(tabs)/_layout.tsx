import { Tabs } from 'expo-router'
import { Ionicons } from '@expo/vector-icons'
import { useLiveNotifications, useUnreadCount } from '@/core/notifications'
import { useColors } from '@/core/ui'
import { fonts } from '@/core/theme'
import { useIsTertiary } from '@/features/tertiary/api'

type IconName = React.ComponentProps<typeof Ionicons>['name']
/** Tab icon (the navigator's colour can be null; Ionicons wants a string). */
const tabIcon = (name: IconName) =>
  function TabIcon({ color, size }: { color: unknown; size: number }) {
    return <Ionicons name={name} size={size} color={typeof color === 'string' ? color : undefined} />
  }

export default function TabsLayout() {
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
      <Tabs.Screen name="index" options={{ title: 'Today', tabBarIcon: tabIcon('today-outline') }} />
      <Tabs.Screen name="attendance" options={{ title: 'Attendance', tabBarIcon: tabIcon('checkbox-outline'), href: tertiary ? null : undefined }} />
      <Tabs.Screen name="grades" options={tertiary ? { title: 'Courses', tabBarIcon: tabIcon('library-outline') } : { title: 'Grades', tabBarIcon: tabIcon('school-outline') }} />
      <Tabs.Screen
        name="notifications"
        options={{
          title: 'Notifications',
          tabBarBadge: unread > 0 ? (unread > 99 ? '99+' : unread) : undefined,
          tabBarIcon: tabIcon('notifications-outline'),
        }}
      />
      <Tabs.Screen name="me" options={{ title: 'Me', tabBarIcon: tabIcon('person-circle-outline') }} />
    </Tabs>
  )
}
