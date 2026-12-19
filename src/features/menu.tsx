import { I18nManager, Image, Pressable, View, useColorScheme } from 'react-native'
import { router } from 'expo-router'
import type { Href } from 'expo-router'
import { Ionicons } from '@expo/vector-icons'
import { useAuth } from '@/core/auth'
import { Card, Txt, useColors } from '@/core/ui'
import { space } from '@/core/theme'
import { useProfile } from '@/features/profile/api'
import { BRAND } from '@/core/brand'

import { tr } from '@/core/i18n'
export type IconName = React.ComponentProps<typeof Ionicons>['name']

/** A titled card of menu rows (More tab, My account). */
export function Group({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <View style={{ gap: space(1.5), marginTop: space(1) }}>
      <Txt variant="small" weight="semibold" tone="muted" style={{ paddingHorizontal: space(1), textTransform: 'uppercase', letterSpacing: 0.5 }}>
        {title}
      </Txt>
      <Card style={{ padding: 0, gap: 0, overflow: 'hidden' }}>{children}</Card>
    </View>
  )
}

/** A row in a group; rows after the first get a divider. */
export function Item({ icon, label, hint, to, warn }: { icon: IconName; label: string; hint: string; to: Href; warn?: boolean }) {
  const c = useColors()
  return (
    <Pressable
      onPress={() => router.push(to)}
      accessibilityRole="button"
      style={({ pressed }) => [
        { flexDirection: 'row', alignItems: 'center', gap: space(3), paddingHorizontal: space(4), paddingVertical: space(3), borderTopWidth: 1, borderTopColor: c.border, marginTop: -1 },
        pressed && { backgroundColor: c.appBg },
      ]}
    >
      <Ionicons name={icon} size={22} color={c.primary} />
      <View style={{ flex: 1 }}>
        <Txt weight="medium">{label}</Txt>
        <Txt variant="small" tone={warn ? 'warning' : 'muted'} numberOfLines={1}>
          {hint}
        </Txt>
      </View>
      <Ionicons name={I18nManager.isRTL ? 'chevron-back' : 'chevron-forward'} size={18} color={c.muted} />
    </Pressable>
  )
}

/** The signed-in staff member's photo, or their initials. */
export function MyAvatar({ size = 40 }: { size?: number }) {
  const c = useColors()
  const { session } = useAuth()
  const p = useProfile().data
  const photo = p?.profileImage ?? session?.user.photo ?? null
  const name = p?.fullname ?? session?.user.name ?? ''
  const initials = name
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase())
    .join('')
  const box = { width: size, height: size, borderRadius: size / 2 }
  return photo ? (
    <Image source={{ uri: photo }} style={box} />
  ) : (
    <View style={[box, { backgroundColor: c.primarySoft, alignItems: 'center', justifyContent: 'center' }]}>
      {initials ? (
        <Txt weight="semibold" style={{ color: c.primary, fontSize: size * 0.38 }}>
          {initials}
        </Txt>
      ) : (
        <Ionicons name="person" size={size * 0.5} color={c.primary} />
      )}
    </View>
  )
}

/** The Schola wordmark, navy text in light mode and white in dark mode. */
export function Logo({ height = 26 }: { height?: number }) {
  const dark = useColorScheme() === 'dark'
  return <Image source={dark ? BRAND.wordmarkOnDark : BRAND.wordmark} style={{ height, width: height * BRAND.ratio.wordmark }} resizeMode="contain" accessibilityLabel={tr('Schola')} />
}
