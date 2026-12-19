import { Image, Pressable, ScrollView, View } from 'react-native'
import { Ionicons } from '@expo/vector-icons'
import { Txt, useColors } from '@/core/ui'
import { radius, space } from '@/core/theme'
import { MathText } from '@/features/math/math-text'

/** A row of pill buttons (single choice). Scrolls sideways when it doesn't fit. */
export function Chips<T extends string | number>({
  options,
  value,
  onChange,
  label,
  wrap,
}: {
  options: T[]
  value: T
  onChange: (v: T) => void
  label?: (v: T) => string
  wrap?: boolean
}) {
  const c = useColors()
  const items = options.map((o) => {
    const on = o === value
    return (
      <Pressable
        key={String(o)}
        onPress={() => onChange(o)}
        accessibilityRole="button"
        accessibilityState={{ selected: on }}
        style={{ paddingHorizontal: space(3), height: 34, borderRadius: radius.pill, borderWidth: 1, borderColor: on ? c.primary : c.border, backgroundColor: on ? c.primarySoft : c.card, justifyContent: 'center' }}
      >
        <Txt variant="small" weight={on ? 'semibold' : 'regular'} style={{ color: on ? c.primary : c.muted }}>
          {label ? label(o) : String(o)}
        </Txt>
      </Pressable>
    )
  })
  return wrap ? (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space(2) }}>{items}</View>
  ) : (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: space(2) }}>
      {items}
    </ScrollView>
  )
}

/** An objective question with its options (equations and pictures drawn); the right one is marked when `answer` is given. */
export function QuestionView({
  n,
  text,
  options,
  answer,
  explanation,
  meta,
  images,
  optionImages,
}: {
  n?: number
  text: string
  options: string[]
  answer?: string
  explanation?: string | null
  meta?: string
  images?: string[]
  optionImages?: (string | null | undefined)[]
}) {
  const c = useColors()
  return (
    <View style={{ gap: space(2) }}>
      {meta ? (
        <Txt variant="small" tone="muted">
          {meta}
        </Txt>
      ) : null}
      <MathText text={`${n ? `${n}. ` : ''}${text}`} />
      {images?.map((src) => <Image key={src} source={{ uri: src }} resizeMode="contain" style={{ width: '100%', height: 190, borderRadius: radius.md, backgroundColor: '#fff' }} />)}
      {options.map((o, i) => {
        const right = answer !== undefined && o === answer
        return (
          <View key={`${i}-${o}`} style={{ flexDirection: 'row', gap: space(2), alignItems: 'flex-start' }}>
            <View style={{ width: 22, height: 22, borderRadius: 11, alignItems: 'center', justifyContent: 'center', backgroundColor: right ? c.success : c.border }}>
              {right ? <Ionicons name="checkmark" size={14} color={c.white} /> : <Txt variant="small">{String.fromCharCode(65 + i)}</Txt>}
            </View>
            <View style={{ flex: 1, gap: 4 }}>
              {o ? <MathText text={o} color={right ? c.success : c.text} /> : null}
              {optionImages?.[i] ? <Image source={{ uri: optionImages[i]! }} resizeMode="contain" style={{ width: 140, height: 90, borderRadius: radius.sm, backgroundColor: '#fff' }} /> : null}
            </View>
          </View>
        )
      })}
      {explanation ? <MathText text={explanation} size={13} color={c.muted} /> : null}
    </View>
  )
}
