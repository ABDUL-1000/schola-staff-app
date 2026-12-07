import { useEffect, useMemo, useState } from 'react'
import { Alert, FlatList, KeyboardAvoidingView, Modal, Platform, Pressable, ScrollView, TextInput, View } from 'react-native'
import { router } from 'expo-router'
import { SafeAreaView } from 'react-native-safe-area-context'
import { useQueryClient } from '@tanstack/react-query'
import { Ionicons } from '@expo/vector-icons'
import { api, errorText } from '@/core/api'
import { Button, Field, Notice, Txt, useColors } from '@/core/ui'
import { fonts, radius, space } from '@/core/theme'
import { BANK, useBanks } from '@/features/pay/api'
import type { MyAccount } from '@/features/pay/api'

/**
 * Add or change the salary account. The account name comes from the bank; the
 * staff member confirms with their password; the school approves it.
 */
export default function SalaryAccountScreen() {
  const c = useColors()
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
      Alert.alert('Sent to your school', 'Your salary goes to this account once your school approves it.')
      router.back()
    } catch (e) {
      Alert.alert("Couldn't save it", errorText(e))
    } finally {
      setSaving(false)
    }
  }

  const checking = !!key && !result

  return (
    <KeyboardAvoidingView style={{ flex: 1, backgroundColor: c.appBg }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView contentContainerStyle={{ padding: space(4), gap: space(4), paddingBottom: space(10) }} keyboardShouldPersistTaps="handled">
        <Txt tone="muted">The account name comes from your bank. Your school approves the account before your salary is paid there.</Txt>

        <View style={{ gap: space(1.5) }}>
          <Txt variant="small" weight="medium" tone="muted">
            Bank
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
          {banks.isError ? <Button title="Try again" variant="ghost" onPress={() => void banks.refetch()} style={{ alignSelf: 'flex-start', minHeight: 32 }} /> : null}
        </View>

        <View style={{ gap: space(1.5) }}>
          <Field
            label="Account number"
            value={accountNumber}
            onChangeText={(t) => setAccountNumber(t.replace(/\D/g, '').slice(0, 10))}
            keyboardType="number-pad"
            maxLength={10}
            placeholder="10 digits"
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
              Checking with the bank…
            </Txt>
          ) : null}
        </View>

        <View style={{ gap: space(1) }}>
          <Field label="Your Schola password" value={password} onChangeText={setPassword} secureTextEntry autoComplete="current-password" textContentType="password" autoCapitalize="none" />
          <Txt variant="small" tone="muted">
            To confirm it’s really you.
          </Txt>
        </View>

        {resolved ? <Notice tone="primary" text={`Make sure "${resolved}" is your own account. Your salary will be paid there.`} /> : null}

        <Button title="Send for approval" loading={saving} disabled={!resolved || !password} onPress={() => void save()} />
      </ScrollView>

      <BankPicker
        open={picking}
        banks={banks.data?.banks ?? []}
        onClose={() => setPicking(false)}
        onPick={(b) => {
          setBank(b)
          setPicking(false)
        }}
      />
    </KeyboardAvoidingView>
  )
}

/** Searchable bank list (there are a few hundred). */
function BankPicker({ open, banks, onClose, onPick }: { open: boolean; banks: { name: string; code: string }[]; onClose: () => void; onPick: (b: { name: string; code: string }) => void }) {
  const c = useColors()
  const [q, setQ] = useState('')
  const shown = useMemo(() => {
    const s = q.trim().toLowerCase()
    return s ? banks.filter((b) => b.name.toLowerCase().includes(s)) : banks
  }, [banks, q])

  return (
    <Modal visible={open} animationType="slide" presentationStyle="pageSheet" onRequestClose={onClose} onDismiss={() => setQ('')}>
      <SafeAreaView edges={['top', 'bottom']} style={{ flex: 1, backgroundColor: c.appBg }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', padding: space(4), gap: space(3) }}>
          <Txt variant="title" style={{ flex: 1 }}>
            Choose your bank
          </Txt>
          <Pressable onPress={onClose} hitSlop={12} accessibilityLabel="Close">
            <Ionicons name="close" size={24} color={c.text} />
          </Pressable>
        </View>
        <View style={{ paddingHorizontal: space(4), paddingBottom: space(2) }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: space(2), backgroundColor: c.card, borderRadius: radius.md, borderWidth: 1, borderColor: c.border, paddingHorizontal: space(3) }}>
            <Ionicons name="search" size={18} color={c.muted} />
            <TextInput
              value={q}
              onChangeText={setQ}
              placeholder="Search banks"
              placeholderTextColor={c.muted}
              autoCorrect={false}
              style={{ flex: 1, minHeight: 46, color: c.text, fontFamily: fonts.regular, fontSize: 16 }}
            />
          </View>
        </View>
        <FlatList
          data={shown}
          keyExtractor={(b) => `${b.code}-${b.name}`}
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={{ paddingHorizontal: space(4), paddingBottom: space(6) }}
          ItemSeparatorComponent={() => <View style={{ height: 1, backgroundColor: c.border }} />}
          renderItem={({ item }) => (
            <Pressable onPress={() => onPick(item)} style={({ pressed }) => [{ paddingVertical: space(3.5) }, pressed && { opacity: 0.6 }]}>
              <Txt>{item.name}</Txt>
            </Pressable>
          )}
          ListEmptyComponent={
            <Txt tone="muted" style={{ textAlign: 'center', paddingTop: space(8) }}>
              No bank matches “{q}”.
            </Txt>
          }
        />
      </SafeAreaView>
    </Modal>
  )
}
