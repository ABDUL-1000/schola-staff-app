import { useEffect, useState } from 'react'
import { Pressable, View } from 'react-native'
import { Ionicons } from '@expo/vector-icons'
import { loadTheme, saveTheme } from '@/core/appearance'
import type { ThemeChoice } from '@/core/appearance'
import { Card, Screen, Txt, useColors } from '@/core/ui'
import { space } from '@/core/theme'

import { tr } from '@/core/i18n'
const OPTIONS: { value: ThemeChoice; label: string; hint: string; icon: React.ComponentProps<typeof Ionicons>['name'] }[] = [
  { value: 'system', label: 'Same as phone', hint: 'Follows your phone’s light or dark setting', icon: 'phone-portrait-outline' },
  { value: 'light', label: 'Light', hint: 'Always light', icon: 'sunny-outline' },
  { value: 'dark', label: 'Dark', hint: 'Always dark', icon: 'moon-outline' },
]

/** Light, dark, or follow the phone. */
export default function AppearanceScreen() {
  const c = useColors()
  const [choice, setChoice] = useState<ThemeChoice | null>(null)
  useEffect(() => {
    void loadTheme().then(setChoice)
  }, [])

  return (
    <Screen edges={['bottom']}>
      <Card style={{ padding: 0, gap: 0 }}>
        {OPTIONS.map((o, i) => {
          const on = o.value === choice
          return (
            <Pressable
              key={o.value}
              onPress={() => {
                setChoice(o.value)
                void saveTheme(o.value)
              }}
              accessibilityRole="radio"
              accessibilityState={{ checked: on }}
              style={({ pressed }) => [{ flexDirection: 'row', alignItems: 'center', gap: space(3), padding: space(4), borderTopWidth: i ? 1 : 0, borderTopColor: c.border }, pressed && { opacity: 0.7 }]}
            >
              <Ionicons name={o.icon} size={22} color={on ? c.primary : c.muted} />
              <View style={{ flex: 1 }}>
                <Txt weight={on ? 'semibold' : 'medium'}>{o.label}</Txt>
                <Txt variant="small" tone="muted">
                  {o.hint}
                </Txt>
              </View>
              <Ionicons name={on ? 'radio-button-on' : 'radio-button-off'} size={22} color={on ? c.primary : c.muted} />
            </Pressable>
          )
        })}
      </Card>
      <Txt variant="small" tone="muted">
        {tr('Saved on this phone only.')}
      </Txt>
    </Screen>
  )
}
