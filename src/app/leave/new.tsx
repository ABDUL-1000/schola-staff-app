import { useState } from 'react'
import { Alert, ScrollView, TextInput, View } from 'react-native'
import { KeyboardAvoidingView } from 'react-native-keyboard-controller'
import { router } from 'expo-router'
import { useQueryClient } from '@tanstack/react-query'
import { api, errorText } from '@/core/api'
import { DateField, dayKey } from '@/core/date-field'
import { SelectField } from '@/core/picker'
import { Button, Card, Txt, useColors, useBottomSpace } from '@/core/ui'
import { fonts, radius, space } from '@/core/theme'
import { rtlStyle } from '@/core/rtl'
import { LEAVE_TYPES } from '@/features/leave'

import { tr } from '@/core/i18n'
/** Ask the school for leave. */
export default function NewLeaveScreen() {
  const c = useColors()
  // Room for the phone's buttons under the last thing (none while the keyboard is up).
  const bottomSpace = useBottomSpace(space(10))
  const qc = useQueryClient()
  const [leaveType, setLeaveType] = useState('ANNUAL')
  const [start, setStart] = useState<string | null>(null)
  const [end, setEnd] = useState<string | null>(null)
  const [reason, setReason] = useState('')
  const [busy, setBusy] = useState(false)
  const ready = !!start && !!end && end >= start && !!reason.trim()

  const submit = async () => {
    if (!ready) return
    setBusy(true)
    try {
      await api.post('/staff/hr/leave-requests', { leaveType, startDate: start, endDate: end, reason: reason.trim() })
      await qc.invalidateQueries({ queryKey: ['leave'] })
      Alert.alert(tr('Request sent'), tr('The school will review it. You’ll be notified of the answer.'))
      router.back()
    } catch (e) {
      Alert.alert(tr('Couldn\'t send the request'), errorText(e))
    } finally {
      setBusy(false)
    }
  }

  return (
    <KeyboardAvoidingView style={{ flex: 1, backgroundColor: c.appBg }} behavior="padding" automaticOffset>
      <ScrollView contentContainerStyle={{ padding: space(4), gap: space(3), paddingBottom: bottomSpace }} keyboardShouldPersistTaps="handled">
        <Card style={{ gap: space(3) }}>
          <SelectField label={tr('Type of leave')} value={leaveType} onChange={setLeaveType} options={LEAVE_TYPES} />
          <View style={{ flexDirection: 'row', gap: space(3) }}>
            <DateField
              label={tr('From')}
              value={start}
              min={dayKey(new Date())}
              onChange={(v) => {
                setStart(v)
                if (end && end < v) setEnd(null)
              }}
            />
            <DateField label={tr('To')} value={end} min={start ?? dayKey(new Date())} onChange={setEnd} />
          </View>
          <View style={{ gap: space(1.5) }}>
            <Txt variant="small" weight="medium" tone="muted">
              {tr('Reason')}
            </Txt>
            <TextInput
              value={reason}
              onChangeText={setReason}
              multiline
              placeholder={tr('Briefly explain the reason…')}
              placeholderTextColor={c.muted}
              style={[{ minHeight: 110, borderRadius: radius.md, borderWidth: 1, borderColor: c.border, backgroundColor: c.card, padding: space(3), color: c.text, fontFamily: fonts.regular, fontSize: 16, textAlignVertical: 'top' }, rtlStyle(reason)]}
            />
          </View>
        </Card>
        <Button title={tr('Send request')} loading={busy} disabled={!ready} onPress={() => void submit()} />
      </ScrollView>
    </KeyboardAvoidingView>
  )
}
