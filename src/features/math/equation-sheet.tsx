import { useEffect, useRef, useState } from 'react'
import { Keyboard, Modal, Pressable, ScrollView, TextInput, View } from 'react-native'
import type { TextInputInstance } from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'
import { Ionicons } from '@expo/vector-icons'
import { Button, Txt, useColors } from '@/core/ui'
import { fonts, radius, space } from '@/core/theme'
import { CHEM_EXAMPLES, CHEM_KEYS, MODES, SUBJECTS, snippet } from './keys'
import type { Mode } from './keys'
import { MathText } from './math-text'

import { tr } from '@/core/i18n'
/**
 * The equation window: subject tabs, one small group of keys at a time, ready-made
 * formulas, and a live preview. Maths-style subjects are typed as TeX (the keys do
 * the hard parts); chemistry is typed plainly ("2H2 + O2 -> 2H2O").
 * Gives back `$...$` (or `$\ce{...}$`) for the question text.
 */
export function EquationSheet(props: { open: boolean; initial: string; initialMode: Mode; onClose: () => void; onInsert: (snippet: string) => void }) {
  // Mounted fresh each time it opens, so it always starts from what was passed in.
  return props.open ? <EquationWindow {...props} /> : null
}

function EquationWindow({ initial, initialMode, onClose, onInsert }: { initial: string; initialMode: Mode; onClose: () => void; onInsert: (snippet: string) => void }) {
  const c = useColors()
  const [mode, setMode] = useState<Mode>(initialMode)
  const [src, setSrc] = useState(initial)
  const [sel, setSel] = useState({ start: initial.length, end: initial.length })
  const [group, setGroup] = useState(0)
  const [shown, setShown] = useState(initial)
  const input = useRef<TextInputInstance>(null)

  // Preview a moment after typing stops (each change is drawn by the server).
  useEffect(() => {
    const t = setTimeout(() => setShown(src), 450)
    return () => clearTimeout(t)
  }, [src])

  const chem = mode === 'chem'
  const subject = chem ? null : SUBJECTS[mode]
  const groups = subject?.groups ?? []
  const keys = groups[Math.min(group, groups.length - 1)]?.keys ?? []

  const put = (text: string, cursor = text.length) => {
    const a = Math.min(sel.start, sel.end)
    const b = Math.max(sel.start, sel.end)
    const next = src.slice(0, a) + text + src.slice(b)
    setSrc(next)
    setSel({ start: a + cursor, end: a + cursor })
    input.current?.focus()
  }
  const putKey = (tex: string) => {
    const s = snippet(tex)
    // Keep words apart: "\pi r" not "\pir".
    const before = src.slice(0, Math.min(sel.start, sel.end))
    const pad = /\\[A-Za-z]+$/.test(before) && /^[A-Za-z]/.test(s.text) ? ' ' : ''
    put(pad + s.text, pad.length + s.cursor)
  }

  const ready = src.trim().length > 0
  const done = () => {
    if (!ready) return
    onInsert(chem ? `$\\ce{${src.trim()}}$` : `$${src.trim()}$`)
  }
  const keyStyle = { width: '16.66%' as const, padding: 3 }

  return (
    <Modal visible animationType="slide" onRequestClose={onClose} presentationStyle="fullScreen">
      <SafeAreaView style={{ flex: 1, backgroundColor: c.appBg }} edges={['top', 'bottom']}>
        <View style={{ flexDirection: 'row', alignItems: 'center', paddingHorizontal: space(4), paddingVertical: space(3), gap: space(2) }}>
          <Txt variant="title" style={{ flex: 1 }}>
            {tr('Equation or symbols')}
          </Txt>
          <Pressable onPress={onClose} hitSlop={10} accessibilityRole="button" accessibilityLabel={tr('Close')}>
            <Ionicons name="close" size={26} color={c.text} />
          </Pressable>
        </View>

        {/* Subjects */}
        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ flexGrow: 0 }} contentContainerStyle={{ gap: space(2), paddingHorizontal: space(4), paddingBottom: space(2) }}>
          {MODES.map(([m, label, icon]) => {
            const on = m === mode
            return (
              <Pressable
                key={m}
                onPress={() => {
                  if (m === mode) return
                  setMode(m)
                  setGroup(0)
                  setSrc('')
                  setShown('')
                  setSel({ start: 0, end: 0 })
                }}
                style={{ flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: space(3), height: 36, borderRadius: radius.pill, borderWidth: 1, borderColor: on ? c.primary : c.border, backgroundColor: on ? c.primary : c.card }}
              >
                <Ionicons name={icon} size={15} color={on ? c.white : c.muted} />
                <Txt variant="small" weight={on ? 'semibold' : 'regular'} style={{ color: on ? c.white : c.text }}>
                  {label}
                </Txt>
              </Pressable>
            )
          })}
        </ScrollView>

        <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ padding: space(4), paddingTop: space(1), gap: space(3) }}>
          <TextInput
            ref={input}
            value={src}
            onChangeText={setSrc}
            selection={sel}
            onSelectionChange={(e) => setSel(e.nativeEvent.selection)}
            autoCapitalize="none"
            autoCorrect={false}
            autoFocus
            placeholder={chem ? 'e.g. 2H2 + O2 -> 2H2O' : tr('e.g. x^2 + \\frac{1}{2}')}
            placeholderTextColor={c.muted}
            style={{ minHeight: 52, borderRadius: radius.md, borderWidth: 1, borderColor: c.primary, backgroundColor: c.card, color: c.text, paddingHorizontal: space(3), fontFamily: fonts.regular, fontSize: 18 }}
          />

          <View style={{ minHeight: 64, borderRadius: radius.md, backgroundColor: c.card, borderWidth: 1, borderColor: c.border, padding: space(3), justifyContent: 'center' }}>
            <Txt variant="small" tone="muted" style={{ marginBottom: 4 }}>
              {tr('Students see')}
            </Txt>
            {shown.trim() ? <MathText text={chem ? tr('$\\ce{{{trim}}}$', { trim: shown.trim() }) : `$${shown.trim()}$`} size={22} /> : <Txt tone="muted">{tr('Your equation shows here.')}</Txt>}
          </View>

          {chem ? (
            <>
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', marginHorizontal: -3 }}>
                {CHEM_KEYS.map((key) => (
                  <View key={key.title} style={{ width: '20%', padding: 3 }}>
                    <Key label={key.label} onPress={() => put(key.ins)} />
                  </View>
                ))}
              </View>
              <Txt variant="small" tone="muted">
                {tr('Numbers become small by themselves (H2O → H₂O). Charges: Fe^3+, SO4^2-. Try one:')}
              </Txt>
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space(2) }}>
                {CHEM_EXAMPLES.map((x) => (
                  <Pressable
                    key={x}
                    onPress={() => {
                      setSrc(x)
                      setSel({ start: x.length, end: x.length })
                    }}
                    style={{ paddingHorizontal: space(2.5), paddingVertical: space(1.5), borderRadius: radius.md, backgroundColor: c.primarySoft }}
                  >
                    <Txt variant="small" style={{ color: c.primary }}>
                      {x}
                    </Txt>
                  </Pressable>
                ))}
              </View>
            </>
          ) : (
            <>
              <ScrollView horizontal showsHorizontalScrollIndicator={false} keyboardShouldPersistTaps="handled" contentContainerStyle={{ gap: space(1) }}>
                {groups.map((g, i) => (
                  <Pressable key={g.name} onPress={() => setGroup(i)} style={{ paddingHorizontal: space(2.5), paddingVertical: space(1.5), borderRadius: radius.md, backgroundColor: i === group ? c.primarySoft : 'transparent' }}>
                    <Txt variant="small" weight={i === group ? 'semibold' : 'regular'} style={{ color: i === group ? c.primary : c.muted }}>
                      {g.name}
                    </Txt>
                  </Pressable>
                ))}
              </ScrollView>
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', marginHorizontal: -3 }}>
                {keys.map((key) => (
                  <View key={key.title + key.label} style={keyStyle}>
                    <Key label={key.label} onPress={() => putKey(key.tex)} />
                  </View>
                ))}
              </View>
              {subject && subject.formulas.length ? (
                <View style={{ gap: space(1.5) }}>
                  <Txt variant="small" weight="semibold" tone="muted" style={{ textTransform: 'uppercase', letterSpacing: 0.5 }}>
                    {tr('Ready-made')}
                  </Txt>
                  <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space(2) }}>
                    {subject.formulas.map((f) => (
                      <Pressable key={f.label} onPress={() => putKey(f.tex)} style={{ paddingHorizontal: space(2.5), paddingVertical: space(1.5), borderRadius: radius.md, borderWidth: 1, borderColor: c.border, backgroundColor: c.card }}>
                        <Txt variant="small">{f.label}</Txt>
                      </Pressable>
                    ))}
                  </View>
                </View>
              ) : null}
              <Txt variant="small" tone="muted">
                {'Tip: ^ makes a power (x^2), _ a small number below (x_1). Use the keys for fractions and roots, then type in the { } boxes.'}
              </Txt>
            </>
          )}
        </ScrollView>

        <View style={{ flexDirection: 'row', gap: space(2), padding: space(4), paddingTop: space(2), borderTopWidth: 1, borderTopColor: c.border, backgroundColor: c.card }}>
          <Pressable onPress={() => Keyboard.dismiss()} hitSlop={6} style={{ justifyContent: 'center', paddingHorizontal: space(1) }} accessibilityLabel={tr('Hide keyboard')}>
            <Ionicons name="chevron-down-circle-outline" size={28} color={c.muted} />
          </Pressable>
          <Button title={tr('Cancel')} variant="outline" onPress={onClose} style={{ flex: 1 }} />
          <Button title={initial ? tr('Update') : tr('Insert')} onPress={done} disabled={!ready} style={{ flex: 1 }} />
        </View>
      </SafeAreaView>
    </Modal>
  )
}

function Key({ label, onPress }: { label: string; onPress: () => void }) {
  const c = useColors()
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      style={({ pressed }) => ({ height: 44, borderRadius: radius.md, borderWidth: 1, borderColor: c.border, backgroundColor: pressed ? c.primarySoft : c.card, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 2 })}
    >
      <Txt numberOfLines={1} style={{ fontSize: 15 }}>
        {label}
      </Txt>
    </Pressable>
  )
}
