import { useMemo, useState } from 'react'
import { FlatList, Modal, Pressable, TextInput, View } from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'
import { Ionicons } from '@expo/vector-icons'
import { Txt, useColors } from './ui'
import { fonts, radius, space } from './theme'

import { tr } from '@/core/i18n'
/** A choice in a list: a label, an optional second line, and its value. */
export interface Option<T extends string = string> {
  label: string
  value: T
  hint?: string
}

/** A full-screen list to choose from, with a search box for long lists. */
export function OptionSheet<T extends string>({
  open,
  title,
  options,
  value,
  onPick,
  onClose,
  searchable,
}: {
  open: boolean
  title: string
  options: Option<T>[]
  value?: T | null
  onPick: (v: T) => void
  onClose: () => void
  searchable?: boolean
}) {
  const c = useColors()
  const [q, setQ] = useState('')
  const shown = useMemo(() => {
    const s = q.trim().toLowerCase()
    return s ? options.filter((o) => o.label.toLowerCase().includes(s) || o.hint?.toLowerCase().includes(s)) : options
  }, [options, q])

  return (
    <Modal visible={open} animationType="slide" presentationStyle="pageSheet" onRequestClose={onClose} onDismiss={() => setQ('')}>
      <SafeAreaView edges={['top', 'bottom']} style={{ flex: 1, backgroundColor: c.appBg }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', padding: space(4), gap: space(3) }}>
          <Txt variant="title" style={{ flex: 1 }}>
            {title}
          </Txt>
          <Pressable onPress={onClose} hitSlop={12} accessibilityLabel={tr('Close')}>
            <Ionicons name="close" size={24} color={c.text} />
          </Pressable>
        </View>
        {searchable ? (
          <View style={{ paddingHorizontal: space(4), paddingBottom: space(2) }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: space(2), backgroundColor: c.card, borderRadius: radius.md, borderWidth: 1, borderColor: c.border, paddingHorizontal: space(3) }}>
              <Ionicons name="search" size={18} color={c.muted} />
              <TextInput
                value={q}
                onChangeText={setQ}
                placeholder={tr('Search')}
                placeholderTextColor={c.muted}
                autoCorrect={false}
                style={{ flex: 1, minHeight: 46, color: c.text, fontFamily: fonts.regular, fontSize: 16 }}
              />
            </View>
          </View>
        ) : null}
        <FlatList
          data={shown}
          keyExtractor={(o) => o.value}
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={{ paddingHorizontal: space(4), paddingBottom: space(6) }}
          ItemSeparatorComponent={() => <View style={{ height: 1, backgroundColor: c.border }} />}
          renderItem={({ item }) => (
            <Pressable onPress={() => onPick(item.value)} style={({ pressed }) => [{ paddingVertical: space(3.5), flexDirection: 'row', alignItems: 'center', gap: space(3) }, pressed && { opacity: 0.6 }]}>
              <View style={{ flex: 1 }}>
                <Txt weight={item.value === value ? 'semibold' : 'regular'} tone={item.value === value ? 'primary' : 'default'}>
                  {item.label}
                </Txt>
                {item.hint ? (
                  <Txt variant="small" tone="muted">
                    {item.hint}
                  </Txt>
                ) : null}
              </View>
              {item.value === value ? <Ionicons name="checkmark" size={20} color={c.primary} /> : null}
            </Pressable>
          )}
          ListEmptyComponent={
            <Txt tone="muted" style={{ textAlign: 'center', paddingTop: space(8) }}>
              {q ? `Nothing matches “${q}”.` : 'Nothing to choose from.'}
            </Txt>
          }
        />
      </SafeAreaView>
    </Modal>
  )
}

/** A form field that opens an OptionSheet. */
export function SelectField<T extends string>({
  label,
  value,
  options,
  onChange,
  placeholder = 'Choose',
  searchable,
  disabled,
}: {
  label: string
  value: T | null | undefined
  options: Option<T>[]
  onChange: (v: T) => void
  placeholder?: string
  searchable?: boolean
  disabled?: boolean
}) {
  const c = useColors()
  const [open, setOpen] = useState(false)
  const current = options.find((o) => o.value === value)
  return (
    <View style={{ gap: space(1.5) }}>
      <Txt variant="small" weight="medium" tone="muted">
        {label}
      </Txt>
      <Pressable
        onPress={() => setOpen(true)}
        disabled={disabled}
        accessibilityRole="button"
        style={{ minHeight: 48, borderRadius: radius.md, borderWidth: 1, borderColor: c.border, backgroundColor: c.card, paddingHorizontal: space(3.5), flexDirection: 'row', alignItems: 'center', opacity: disabled ? 0.5 : 1 }}
      >
        <Txt tone={current ? 'default' : 'muted'} style={{ flex: 1, fontSize: 16 }} numberOfLines={1}>
          {current?.label ?? placeholder}
        </Txt>
        <Ionicons name="chevron-down" size={18} color={c.muted} />
      </Pressable>
      <OptionSheet
        open={open}
        title={label}
        options={options}
        value={value}
        searchable={searchable ?? options.length > 12}
        onClose={() => setOpen(false)}
        onPick={(v) => {
          onChange(v)
          setOpen(false)
        }}
      />
    </View>
  )
}
