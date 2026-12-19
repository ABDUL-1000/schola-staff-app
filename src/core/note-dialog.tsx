import { useState } from 'react'
import { Modal, Pressable, StyleSheet, TextInput, View } from 'react-native'
import { KeyboardAvoidingView } from 'react-native-keyboard-controller'
import { Button, Txt, useColors } from './ui'
import { rtlStyle } from './rtl'
import { fonts, radius, space } from './theme'

import { tr } from '@/core/i18n'
/**
 * Ask for a short note (works on Android and iOS; Alert.prompt is iOS only).
 * Used for "return to the lecturer", "send back to the student" and the like.
 */
export function NoteDialog({
  open,
  title,
  message,
  placeholder = 'Write a note',
  confirmText = 'Send',
  loading,
  onSubmit,
  onClose,
}: {
  open: boolean
  title: string
  message?: string
  placeholder?: string
  confirmText?: string
  loading?: boolean
  onSubmit: (note: string) => void
  onClose: () => void
}) {
  const c = useColors()
  const [text, setText] = useState('')
  const close = () => {
    setText('')
    onClose()
  }
  return (
    <Modal transparent visible={open} animationType="fade" onRequestClose={close} statusBarTranslucent>
      <Pressable style={[StyleSheet.absoluteFill, { backgroundColor: 'rgba(0,0,0,0.45)' }]} onPress={close} accessibilityLabel={tr('Close')} />
      <KeyboardAvoidingView behavior="padding" automaticOffset style={{ flex: 1, justifyContent: 'center', padding: space(5) }} pointerEvents="box-none">
        <View style={{ backgroundColor: c.card, borderRadius: radius.lg, padding: space(5), gap: space(3) }}>
          <Txt variant="title">{title}</Txt>
          {message ? <Txt tone="muted">{message}</Txt> : null}
          <TextInput
            value={text}
            onChangeText={setText}
            placeholder={placeholder}
            placeholderTextColor={c.muted}
            multiline
            autoFocus
            maxLength={500}
            style={[{ minHeight: 90, maxHeight: 180, borderRadius: radius.md, borderWidth: 1, borderColor: c.border, padding: space(3), color: c.text, fontFamily: fonts.regular, fontSize: 16, textAlignVertical: 'top' }, rtlStyle(text)]}
          />
          <View style={{ flexDirection: 'row', gap: space(2) }}>
            <Button title={tr('Cancel')} variant="outline" onPress={close} style={{ flex: 1 }} />
            <Button
              title={confirmText}
              loading={loading}
              disabled={!text.trim()}
              onPress={() => {
                onSubmit(text.trim())
                setText('')
              }}
              style={{ flex: 1 }}
            />
          </View>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  )
}
