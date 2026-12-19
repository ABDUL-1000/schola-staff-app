import { useEffect, useState } from 'react'
import { Alert, Pressable, ScrollView, View } from 'react-native'
import { KeyboardAvoidingView } from 'react-native-keyboard-controller'
import { router } from 'expo-router'
import { useQueryClient } from '@tanstack/react-query'
import { Ionicons } from '@expo/vector-icons'
import { api, errorText } from '@/core/api'
import { Button, Field, Notice, PasswordField, Txt, useColors, useBottomSpace } from '@/core/ui'
import { radius, space } from '@/core/theme'
import { OptionSheet } from '@/core/picker'
import { BANK, useBanks } from '@/features/pay/api'
import type { MyAccount } from '@/features/pay/api'

import { tr } from '@/core/i18n'
/**
 * Add or change the salary account. The account name comes from the bank; the
 * staff member confirms with their password; the school approves it.
 */
export default function SalaryAccountScreen() {
  const c = useColors()
  // Room for the phone's buttons under the last thing (none while the keyboard is up).
  const bottomSpace = useBottomSpace(space(10))
  const qc = useQueryClient()
  const banks = useBanks()
  const [bank, setBank] = useState<{ name: string; code: string } | null>(null)
  const [picking, setPicking] = useState(false)
  const [accountNumber, setAccountNumber] = useState('')
  const [password, setPassword] = useState('')
  // The bank's answer for one bank + number; ignored once either changes.
  const [lookup, setLookup] = useState<{ key: string; name?: string; error?: string } | null>(null)
  const [saving, setSaving] = useState(false)

  // Look the account up with the bank once there are 10 digits.
  const key = bank && accountNumber.length === 10 ? `${bank.code}:${accountNumber}` : null
  const result = key && lookup?.key === key ? lookup : null
  const resolved = result?.name ?? null
  const resolveError = result?.error ?? ''
  useEffect(() => {
    if (!key || !bank) return
    let live = true
    api
      .post(`${BANK}/resolve`, { bankCode: bank.code, accountNumber })
      .then((r) => live && setLookup({ key, name: (r.data.data as { accountName: string }).accountName }))
      .catch((e) => live && setLookup({ key, error: errorText(e, "Couldn't find this account") }))
    return () => {
      live = false
    }
  }, [key, bank, accountNumber])

  const save = async () => {
    if (!bank || !resolved || !password) return
    setSaving(true)
    try {
      const mine = (await api.post(BANK, { bankCode: bank.code, accountNumber, password })).data.data as MyAccount
      qc.setQueryData(['pay', 'account'], mine)
      Alert.alert(tr('Sent to your school'), tr('Your salary goes to this account once your school approves it.'))
      router.back()
    } catch (e) {
      Alert.alert(tr('Couldn\'t save it'), errorText(e))
    } finally {
      setSaving(false)
    }
  }

  const checking = !!key && !result

  return (
    <KeyboardAvoidingView style={{ flex: 1, backgroundColor: c.appBg }} behavior="padding" automaticOffset>
      <ScrollView contentContainerStyle={{ padding: space(4), gap: space(4), paddingBottom: bottomSpace }} keyboardShouldPersistTaps="handled">
        <Txt tone="muted">{tr('The account name comes from your bank. Your school approves the account before your salary is paid there.')}</Txt>

        <View style={{ gap: space(1.5) }}>
          <Txt variant="small" weight="medium" tone="muted">
            {tr('Bank')}
          </Txt>
          <Pressable
            onPress={() => setPicking(true)}
            disabled={!banks.data}
            style={{ minHeight: 48, borderRadius: radius.md, borderWidth: 1, borderColor: c.border, backgroundColor: c.card, paddingHorizontal: space(3.5), flexDirection: 'row', alignItems: 'center' }}
          >
            <Txt tone={bank ? 'default' : 'muted'} style={{ flex: 1, fontSize: 16 }} numberOfLines={1}>
              {bank?.name ?? (banks.isLoading ? 'Loading banks…' : banks.isError ? "Couldn't load banks" : 'Choose your bank')}
            </Txt>
            <Ionicons name="chevron-down" size={18} color={c.muted} />
          </Pressable>
          {banks.isError ? <Button title={tr('Try again')} variant="ghost" onPress={() => void banks.refetch()} style={{ alignSelf: 'flex-start', minHeight: 32 }} /> : null}
        </View>

        <View style={{ gap: space(1.5) }}>
          <Field
            label={tr('Account number')}
            value={accountNumber}
            onChangeText={(t) => setAccountNumber(t.replace(/\D/g, '').slice(0, 10))}
            keyboardType="number-pad"
            maxLength={10}
            placeholder={tr('10 digits')}
            error={resolveError || undefined}
            style={{ letterSpacing: 1 }}
          />
          {resolved ? (
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: space(1.5) }}>
              <Ionicons name="checkmark-circle" size={18} color={c.success} />
              <Txt tone="success" weight="semibold">
                {resolved}
              </Txt>
            </View>
          ) : checking ? (
            <Txt variant="small" tone="muted">
              {tr('Checking with the bank…')}
            </Txt>
          ) : null}
        </View>

        <View style={{ gap: space(1) }}>
          <PasswordField label={tr('Your Schola password')} value={password} onChangeText={setPassword} autoComplete="current-password" textContentType="password" />
          <Txt variant="small" tone="muted">
            {tr('To confirm it’s really you.')}
          </Txt>
        </View>

        {resolved ? <Notice tone="primary" text={tr('Make sure "{{resolved}}" is your own account. Your salary will be paid there.', { resolved: resolved })} /> : null}

        <Button title={tr('Send for approval')} loading={saving} disabled={!resolved || !password} onPress={() => void save()} />
      </ScrollView>

      <OptionSheet
        open={picking}
        title={tr('Choose your bank')}
        searchable
        value={bank?.code ?? null}
        options={(banks.data?.banks ?? []).map((b) => ({ label: b.name, value: b.code }))}
        onClose={() => setPicking(false)}
        onPick={(code) => {
          const b = banks.data?.banks.find((x) => x.code === code)
          if (b) setBank(b)
          setPicking(false)
        }}
      />
    </KeyboardAvoidingView>
  )
}
