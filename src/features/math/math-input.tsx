import { useRef, useState } from 'react'
import { ActivityIndicator, Pressable, TextInput, View } from 'react-native'
import type { TextInputProps } from 'react-native'
import { Ionicons } from '@expo/vector-icons'
import { Txt, useColors } from '@/core/ui'
import { fonts, radius, space } from '@/core/theme'
import { EquationSheet } from './equation-sheet'
import type { Mode } from './keys'
import { rtlStyle } from '@/core/rtl'
import { MathText, hasMath } from './math-text'

import { tr } from '@/core/i18n'
type IconName = React.ComponentProps<typeof Ionicons>['name']

/** Put text at the cursor (or over the selection), with a space either side if needed. */
function insertAt(value: string, snippet: string, range: { start: number; end: number }) {
  const a = Math.min(range.start, range.end)
  const b = Math.max(range.start, range.end)
  const before = value.slice(0, a)
  const after = value.slice(b)
  const l = before && !/\s$/.test(before) ? ' ' : ''
  const r = after && !/^\s/.test(after) ? ' ' : ''
  return before + l + snippet + r + after
}

/**
 * A question or option box with an Equation button (and, for questions, Diagram and
 * Picture buttons). When it holds equations, a preview shows how students see it.
 * Put the cursor inside an equation and tap Equation to change it.
 */
export function MathInput({
  label,
  value,
  onChangeText,
  multiline,
  placeholder,
  maxLength,
  compact,
  extras,
}: {
  label: string
  value: string
  onChangeText: (v: string) => void
  multiline?: boolean
  placeholder?: string
  maxLength?: number
  /** Just a small Σ beside the box (options). */
  compact?: boolean
  /** More buttons under the box, e.g. Diagram and Picture. */
  extras?: { icon: IconName; label: string; onPress: () => void; busy?: boolean }[]
} & Pick<TextInputProps, 'autoFocus'>) {
  const c = useColors()
  const sel = useRef({ start: value.length, end: value.length })
  const [sheet, setSheet] = useState<{ initial: string; mode: Mode; range: { start: number; end: number } } | null>(null)

  const open = () => {
    const r = { ...sel.current }
    // Editing: the cursor is inside an equation → open that one.
    const re = /\$([^$\n]+)\$/g
    let hit: RegExpExecArray | null
    while ((hit = re.exec(value))) {
      const s = hit.index
      const e = s + hit[0].length
      if (r.start > s && r.end < e) {
        const ce = /^\\ce\{([\s\S]*)\}$/.exec(hit[1])
        setSheet({ initial: ce ? ce[1] : hit[1], mode: ce ? 'chem' : 'math', range: { start: s, end: e } })
        return
      }
    }
    setSheet({ initial: '', mode: 'math', range: r })
  }

  const box = (
    <TextInput
      value={value}
      onChangeText={onChangeText}
      onSelectionChange={(e) => (sel.current = e.nativeEvent.selection)}
      multiline={multiline}
      placeholder={placeholder}
      placeholderTextColor={c.muted}
      maxLength={maxLength}
      style={[
        { flex: 1, minHeight: 48, borderRadius: radius.md, borderWidth: 1, borderColor: c.border, backgroundColor: c.card, color: c.text, paddingHorizontal: space(3.5), fontFamily: fonts.regular, fontSize: 16 },
        multiline && { minHeight: 90, textAlignVertical: 'top', paddingTop: space(3) },
        rtlStyle(value),
      ]}
    />
  )
  const sigma = (
    <Pressable onPress={open} accessibilityRole="button" accessibilityLabel={tr('Add an equation')} hitSlop={6} style={{ width: 44, height: 48, borderRadius: radius.md, borderWidth: 1, borderColor: c.border, backgroundColor: c.card, alignItems: 'center', justifyContent: 'center' }}>
      <Txt weight="semibold" style={{ fontSize: 20, color: c.primary }}>
        Σ
      </Txt>
    </Pressable>
  )

  return (
    <View style={{ gap: space(1.5) }}>
      <Txt variant="small" weight="medium" tone="muted">
        {label}
      </Txt>
      {compact ? (
        <View style={{ flexDirection: 'row', gap: space(1.5) }}>
          {box}
          {sigma}
        </View>
      ) : (
        <>
          {box}
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space(2) }}>
            <Chip icon="calculator-outline" label={tr('Equation')} onPress={open} />
            {extras?.map((x) => <Chip key={x.label} {...x} />)}
          </View>
        </>
      )}
      {hasMath(value) ? (
        <View style={{ borderRadius: radius.md, borderWidth: 1, borderStyle: 'dashed', borderColor: c.border, padding: space(2.5), gap: 4 }}>
          <Txt variant="small" tone="muted">
            {tr('Students see')}
          </Txt>
          <MathText text={value} size={15} />
        </View>
      ) : null}
      {sheet ? (
        <EquationSheet
          open
          initial={sheet.initial}
          initialMode={sheet.mode}
          onClose={() => setSheet(null)}
          onInsert={(snip) => {
            onChangeText(insertAt(value, snip, sheet.range))
            setSheet(null)
          }}
        />
      ) : null}
    </View>
  )
}

function Chip({ icon, label, onPress, busy }: { icon: IconName; label: string; onPress: () => void; busy?: boolean }) {
  const c = useColors()
  return (
    <Pressable
      onPress={onPress}
      disabled={busy}
      accessibilityRole="button"
      style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: space(3), height: 36, borderRadius: radius.pill, borderWidth: 1, borderColor: c.primary, backgroundColor: pressed ? c.primarySoft : c.card, opacity: busy ? 0.6 : 1 })}
    >
      {busy ? <ActivityIndicator size="small" color={c.primary} /> : <Ionicons name={icon} size={16} color={c.primary} />}
      <Txt variant="small" weight="semibold" style={{ color: c.primary }}>
        {label}
      </Txt>
    </Pressable>
  )
}
