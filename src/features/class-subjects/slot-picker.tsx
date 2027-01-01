import { Pressable, ScrollView, View } from 'react-native'
import { Txt, useColors } from '@/core/ui'
import { radius, space } from '@/core/theme'
import { slotKey, type SlotOption, type TeachingSlots } from './api'

import { tr } from '@/core/i18n'

const WHY: Record<SlotOption['kind'], string> = {
  break: 'Break',
  free: 'Free',
  mine: 'This subject',
  class: 'Class has',
  teacher: 'Teacher is in',
  blocked: 'Teacher unavailable',
}
const dayShort = (d: string) => d.charAt(0) + d.slice(1, 3).toLowerCase()

/**
 * The class's week, period by period. Free periods (free for the class and for
 * the teacher) can be picked; taken ones show who has them. `value` holds the
 * chosen slot keys.
 */
export function SlotPicker({ data, value, onChange }: { data: TeachingSlots; value: Set<string>; onChange: (next: Set<string>) => void }) {
  const c = useColors()
  const free = data.days.reduce((a, d) => a + d.periods.filter((p) => p.kind === 'free' || p.kind === 'mine').length, 0)

  const toggle = (p: SlotOption) => {
    if (p.kind !== 'free' && p.kind !== 'mine') return
    const next = new Set(value)
    const k = slotKey(p)
    if (next.has(k)) next.delete(k)
    else next.add(k)
    onChange(next)
  }

  const legend = (bg: string, border: string, label: string) => (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: space(1) }}>
      <View style={{ width: 12, height: 12, borderRadius: 3, backgroundColor: bg, borderWidth: 1, borderColor: border }} />
      <Txt variant="small" tone="muted">{label}</Txt>
    </View>
  )

  return (
    <View style={{ gap: space(2) }}>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: space(3) }}>
        {legend(c.primary, c.primary, tr('Chosen'))}
        {legend(c.successSoft, c.success, tr('Free'))}
        {legend(c.appBg, c.border, tr('Taken'))}
        <Txt variant="small" tone="muted" style={{ marginStart: 'auto' }}>
          {tr('{{size}} chosen · {{free}} free', { size: value.size, free })}
        </Txt>
      </View>

      <ScrollView horizontal showsHorizontalScrollIndicator={false}>
        <View style={{ gap: space(1.5) }}>
          {data.days.map((d) => (
            <View key={d.day} style={{ flexDirection: 'row', alignItems: 'stretch', gap: space(1) }}>
              <View style={{ width: 38, justifyContent: 'center' }}>
                <Txt variant="small" weight="semibold">{tr(dayShort(d.day))}</Txt>
              </View>
              {d.periods.map((p) => {
                const k = slotKey(p)
                if (p.kind === 'break') {
                  return (
                    <View key={k} style={{ width: 18, borderRadius: 4, backgroundColor: c.warningSoft, alignItems: 'center', justifyContent: 'center' }}>
                      <Txt variant="small" style={{ fontSize: 9, color: c.warning }}>{(p.detail || 'B').slice(0, 1)}</Txt>
                    </View>
                  )
                }
                const chosen = value.has(k)
                const pickable = p.kind === 'free' || p.kind === 'mine'
                return (
                  <Pressable
                    key={k}
                    disabled={!pickable}
                    onPress={() => toggle(p)}
                    accessibilityRole="checkbox"
                    accessibilityState={{ checked: chosen, disabled: !pickable }}
                    accessibilityLabel={`${d.day} ${p.label} ${p.startTime}`}
                    style={({ pressed }) => [
                      {
                        width: 72,
                        minHeight: 44,
                        paddingHorizontal: space(1.5),
                        paddingVertical: space(1),
                        borderRadius: radius.sm,
                        borderWidth: 1,
                        borderColor: chosen ? c.primary : pickable ? c.success : c.border,
                        backgroundColor: chosen ? c.primary : pickable ? c.successSoft : c.appBg,
                        opacity: pickable ? 1 : 0.7,
                      },
                      pressed && { opacity: 0.75 },
                    ]}
                  >
                    <Txt variant="small" weight="semibold" style={{ fontSize: 10, color: chosen ? c.white : c.text }}>{p.startTime}</Txt>
                    <Txt variant="small" numberOfLines={1} style={{ fontSize: 10, color: chosen ? c.white : pickable ? c.text : c.muted }}>
                      {pickable ? p.label : p.detail || tr(WHY[p.kind])}
                    </Txt>
                  </Pressable>
                )
              })}
            </View>
          ))}
        </View>
      </ScrollView>
    </View>
  )
}
