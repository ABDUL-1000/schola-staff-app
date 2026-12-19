import { useState } from 'react'
import { Modal, Pressable, View } from 'react-native'
import { Ionicons } from '@expo/vector-icons'
import { Button, Txt, useColors } from './ui'
import { radius, space } from './theme'

import { tr } from '@/core/i18n'
/** Dates as yyyy-mm-dd in the phone's time zone (what the API takes). */
export const dayKey = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
const fromKey = (k: string) => {
  const [y, m, d] = k.split('-').map(Number)
  return new Date(y, m - 1, d)
}
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December']
const SHORT = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']
/** "12 Mar 2027" */
export const shortDate = (d: Date | string | null | undefined) => {
  if (!d) return ''
  const x = typeof d === 'string' ? (/^\d{4}-\d{2}-\d{2}$/.test(d) ? fromKey(d) : new Date(d)) : d
  return `${x.getDate()} ${SHORT[x.getMonth()]} ${x.getFullYear()}`
}

/** A date field that opens a month calendar. Value is yyyy-mm-dd or null. */
export function DateField({ label, value, onChange, min, placeholder = 'Pick a date' }: { label: string; value: string | null; onChange: (v: string) => void; min?: string | null; placeholder?: string }) {
  const c = useColors()
  const [open, setOpen] = useState(false)
  return (
    <View style={{ gap: space(1.5), flex: 1 }}>
      <Txt variant="small" weight="medium" tone="muted">
        {label}
      </Txt>
      <Pressable
        onPress={() => setOpen(true)}
        accessibilityRole="button"
        style={{ minHeight: 48, borderRadius: radius.md, borderWidth: 1, borderColor: c.border, backgroundColor: c.card, paddingHorizontal: space(3), flexDirection: 'row', alignItems: 'center', gap: space(2) }}
      >
        <Ionicons name="calendar-outline" size={18} color={c.muted} />
        <Txt tone={value ? 'default' : 'muted'} style={{ flex: 1, fontSize: 15 }} numberOfLines={1}>
          {value ? shortDate(value) : placeholder}
        </Txt>
      </Pressable>
      {open ? (
        <CalendarModal
          title={label}
          value={value}
          min={min ?? null}
          onClose={() => setOpen(false)}
          onPick={(v) => {
            onChange(v)
            setOpen(false)
          }}
        />
      ) : null}
    </View>
  )
}

function CalendarModal({ title, value, min, onPick, onClose }: { title: string; value: string | null; min: string | null; onPick: (v: string) => void; onClose: () => void }) {
  const c = useColors()
  const start = value ? fromKey(value) : min ? fromKey(min) : new Date()
  const [month, setMonth] = useState(new Date(start.getFullYear(), start.getMonth(), 1))
  const today = dayKey(new Date())

  const first = month.getDay() // 0 = Sunday
  const days = new Date(month.getFullYear(), month.getMonth() + 1, 0).getDate()
  const cells: (number | null)[] = [...Array(first).fill(null), ...Array.from({ length: days }, (_, i) => i + 1)]
  while (cells.length % 7) cells.push(null)
  const move = (n: number) => setMonth(new Date(month.getFullYear(), month.getMonth() + n, 1))

  return (
    <Modal visible transparent animationType="fade" onRequestClose={onClose}>
      <Pressable onPress={onClose} style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.45)', justifyContent: 'center', padding: space(5) }}>
        <Pressable onPress={() => undefined} style={{ backgroundColor: c.card, borderRadius: radius.lg, padding: space(4), gap: space(3) }}>
          <Txt variant="title">{title}</Txt>
          <View style={{ flexDirection: 'row', alignItems: 'center' }}>
            <Pressable onPress={() => move(-1)} hitSlop={10} accessibilityLabel={tr('Previous month')} style={{ padding: space(1) }}>
              <Ionicons name="chevron-back" size={22} color={c.text} />
            </Pressable>
            <Txt weight="semibold" style={{ flex: 1, textAlign: 'center' }}>
              {MONTHS[month.getMonth()]} {month.getFullYear()}
            </Txt>
            <Pressable onPress={() => move(1)} hitSlop={10} accessibilityLabel={tr('Next month')} style={{ padding: space(1) }}>
              <Ionicons name="chevron-forward" size={22} color={c.text} />
            </Pressable>
          </View>
          <View style={{ flexDirection: 'row' }}>
            {['S', 'M', 'T', 'W', 'T', 'F', 'S'].map((d, i) => (
              <Txt key={i} variant="small" tone="muted" style={{ flex: 1, textAlign: 'center' }}>
                {d}
              </Txt>
            ))}
          </View>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap' }}>
            {cells.map((d, i) => {
              if (!d) return <View key={i} style={{ width: `${100 / 7}%`, height: 40 }} />
              const key = dayKey(new Date(month.getFullYear(), month.getMonth(), d))
              const off = !!min && key < min
              const on = key === value
              return (
                <Pressable key={i} disabled={off} onPress={() => onPick(key)} style={{ width: `${100 / 7}%`, height: 40, alignItems: 'center', justifyContent: 'center' }}>
                  <View style={{ width: 36, height: 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center', backgroundColor: on ? c.primary : 'transparent', borderWidth: key === today && !on ? 1 : 0, borderColor: c.primary }}>
                    <Txt weight={on ? 'semibold' : 'regular'} style={{ color: on ? c.white : off ? c.border : c.text }}>
                      {d}
                    </Txt>
                  </View>
                </Pressable>
              )
            })}
          </View>
          <Button title={tr('Cancel')} variant="ghost" onPress={onClose} />
        </Pressable>
      </Pressable>
    </Modal>
  )
}
