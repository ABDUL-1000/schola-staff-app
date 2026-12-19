import { useState } from 'react'
import { Alert, Pressable, ScrollView, View } from 'react-native'
import { KeyboardAvoidingView } from 'react-native-keyboard-controller'
import { Stack, useLocalSearchParams } from 'expo-router'
import { useQueryClient } from '@tanstack/react-query'
import { Ionicons } from '@expo/vector-icons'
import { api, errorText } from '@/core/api'
import { confirm } from '@/core/confirm'
import { DateField, dayKey, shortDate } from '@/core/date-field'
import { SelectField } from '@/core/picker'
import { Badge, Button, Card, Field, Loading, Notice, Txt, useColors, useBottomSpace } from '@/core/ui'
import { radius, space } from '@/core/theme'
import { PAYMENT_METHODS, formatAmountInput, methodLabel, money, parseAmount, statusOf, useStatement } from '@/features/fees/api'
import type { Statement } from '@/features/fees/api'

import { tr } from '@/core/i18n'
type Tab = 'pay' | 'adjust'

/** Bursar: one student's fees for a term. Record payments and change their fee. */
export default function StudentFeesScreen() {
  const { studentId, termId } = useLocalSearchParams<{ studentId: string; termId?: string }>()
  const c = useColors()
  // Room for the phone's buttons under the last thing (none while the keyboard is up).
  const bottomSpace = useBottomSpace(space(10))
  const qc = useQueryClient()
  const q = useStatement(studentId, termId)
  const [tab, setTab] = useState<Tab>('pay')

  if (q.isLoading) return <Loading />
  if (!q.data)
    return (
      <View style={{ flex: 1, padding: space(4), gap: space(3), backgroundColor: c.appBg }}>
        <Notice tone="danger" text={errorText(q.error, "Couldn't load this student's fees")} />
        <Button title={tr('Try again')} variant="outline" onPress={() => void q.refetch()} />
      </View>
    )
  const d = q.data
  const b = d.balance
  const st = statusOf(b?.overdue && b.status !== 'PAID' ? 'OVERDUE' : (b?.status ?? 'NO_BILL'))
  // Everything that shows fees changes after a payment or fee change.
  const refresh = () => qc.invalidateQueries({ queryKey: ['fees'] })

  return (
    <KeyboardAvoidingView style={{ flex: 1, backgroundColor: c.appBg }} behavior="padding" automaticOffset>
      <Stack.Screen options={{ title: d.student.fullname }} />
      <ScrollView contentContainerStyle={{ padding: space(4), gap: space(3), paddingBottom: bottomSpace }} keyboardShouldPersistTaps="handled">
        <Txt tone="muted">
          {d.student.class?.name ?? 'No class'} · {d.term.name} {d.term.session?.name ?? ''}
        </Txt>
        <Card>
          <View style={{ flexDirection: 'row' }}>
            <Figure label={tr('Total due')} value={money(b?.totalDue)} />
            <Figure label={tr('Paid')} value={money(b?.paid)} tone="success" />
            <Figure label={tr('Balance')} value={money(b?.balance)} tone={(b?.balance ?? 0) > 0 ? 'danger' : 'default'} />
          </View>
          <View style={{ alignItems: 'center' }}>
            <Badge label={st.label} tone={st.tone} />
          </View>
        </Card>

        <View style={{ flexDirection: 'row', backgroundColor: c.card, borderRadius: radius.pill, padding: 4 }}>
          {(
            [
              ['pay', 'Record payment'],
              ['adjust', 'Change fee'],
            ] as const
          ).map(([k, label]) => (
            <Pressable
              key={k}
              onPress={() => setTab(k)}
              accessibilityRole="tab"
              accessibilityState={{ selected: tab === k }}
              style={{ flex: 1, minHeight: 38, borderRadius: radius.pill, alignItems: 'center', justifyContent: 'center', backgroundColor: tab === k ? c.primary : 'transparent' }}
            >
              <Txt weight="semibold" style={{ color: tab === k ? c.white : c.text }}>
                {label}
              </Txt>
            </Pressable>
          ))}
        </View>

        {d.bills.length === 0 ? (
          <Notice text={tr('This student has no fee bill for the term. Set up the fee for their class on the web (Finance → Fee setup) first.')} />
        ) : tab === 'pay' ? (
          <PaymentForm d={d} onDone={refresh} />
        ) : (
          <AdjustForm d={d} onDone={refresh} />
        )}

        <Breakdown d={d} onChanged={refresh} />
      </ScrollView>
    </KeyboardAvoidingView>
  )
}

function Figure({ label, value, tone = 'default' }: { label: string; value: string; tone?: 'default' | 'success' | 'danger' }) {
  return (
    <View style={{ flex: 1, alignItems: 'center' }}>
      <Txt variant="small" tone="muted">
        {label}
      </Txt>
      <Txt weight="semibold" tone={tone} numberOfLines={1}>
        {value}
      </Txt>
    </View>
  )
}

const billOptions = (d: Statement, any?: string) => [
  ...(any ? [{ label: any, value: '' }] : []),
  ...d.bills.map((b) => ({ label: b.title, value: b.id, hint: `${money(b.outstandingBalance)} owing` })),
]

function PaymentForm({ d, onDone }: { d: Statement; onDone: () => Promise<unknown> }) {
  const owing = Math.max(0, d.balance?.balance ?? 0)
  const [billId, setBillId] = useState('')
  const [amount, setAmount] = useState(owing ? formatAmountInput(String(owing)) : '')
  const [method, setMethod] = useState('CASH')
  const [reference, setReference] = useState('')
  const [paidAt, setPaidAt] = useState<string>(dayKey(new Date()))
  const [busy, setBusy] = useState(false)
  const n = parseAmount(amount)
  const billOwing = billId ? Number(d.bills.find((b) => b.id === billId)?.outstandingBalance ?? 0) : owing

  const submit = async () => {
    if (n <= 0) return
    if (n > billOwing) return Alert.alert(tr('Too much'), tr('That\'s more than the {{value}} owing.', { value: money(billOwing) }))
    const ok = await confirm(tr('Record this payment?'), tr('{{value}} by {{toLowerCase}} for {{fullname}}.', { value: money(n), toLowerCase: methodLabel(method).toLowerCase(), fullname: d.student.fullname }), tr('Record'), false)
    if (!ok) return
    setBusy(true)
    try {
      const r = await api.post('/staff/finance/payments', { studentId: d.student.id, termId: d.term.id, billId: billId || undefined, amount: n, method, reference: reference.trim() || undefined, paidAt })
      const res = r.data?.data as { message?: string; receiptNumbers?: string[] } | undefined
      await onDone()
      setAmount('')
      setReference('')
      Alert.alert(res?.message || tr('Payment recorded'), res?.receiptNumbers?.length ? tr('Receipt {{join}}', { join: res.receiptNumbers.join(', ') }) : undefined)
    } catch (e) {
      Alert.alert(tr('Couldn\'t record the payment'), errorText(e))
    } finally {
      setBusy(false)
    }
  }

  return (
    <Card style={{ gap: space(3) }}>
      {d.bills.length > 1 ? <SelectField label={tr('Bill')} value={billId} onChange={setBillId} options={billOptions(d, 'All open bills (oldest first)')} /> : null}
      <Field label={tr('Amount (₦)')} value={amount} onChangeText={(t) => setAmount(formatAmountInput(t))} keyboardType="decimal-pad" placeholder="0" />
      <SelectField label={tr('Method')} value={method} onChange={setMethod} options={PAYMENT_METHODS} />
      <Field label={tr('Bank / teller reference')} value={reference} onChangeText={setReference} placeholder={tr('Optional')} autoCapitalize="characters" />
      <DateField label={tr('Date paid')} value={paidAt} onChange={setPaidAt} />
      <Button title={n > 0 ? tr('Record {{value}}', { value: money(n) }) : tr('Record payment')} loading={busy} disabled={n <= 0 || owing <= 0} onPress={() => void submit()} />
      {owing <= 0 ? (
        <Txt variant="small" tone="muted">
          {tr('Nothing is owing for this term.')}
        </Txt>
      ) : null}
    </Card>
  )
}

function AdjustForm({ d, onDone }: { d: Statement; onDone: () => Promise<unknown> }) {
  const [billId, setBillId] = useState(d.bills[0]?.id ?? '')
  const [kind, setKind] = useState<'discount' | 'charge'>('discount')
  const [amount, setAmount] = useState('')
  const [reason, setReason] = useState('')
  const [busy, setBusy] = useState(false)
  const n = parseAmount(amount)

  const submit = async () => {
    if (n <= 0 || !reason.trim()) return
    const ok = await confirm(
      kind === 'discount' ? tr('Give this discount?') : tr('Add this charge?'),
      tr('{{value}} {{fullname}}\'s fee by {{value2}}: {{trim}}.', { value: kind === 'discount' ? tr('Reduce') : tr('Increase'), fullname: d.student.fullname, value2: money(n), trim: reason.trim() }),
      tr('Apply'),
      false,
    )
    if (!ok) return
    setBusy(true)
    try {
      await api.post('/staff/finance/adjustments', { studentId: d.student.id, termId: d.term.id, billId: billId || d.bills[0]?.id, amount: kind === 'discount' ? -n : n, reason: reason.trim() })
      await onDone()
      setAmount('')
      setReason('')
      Alert.alert(tr('Fee updated'), tr('The student’s balance is updated.'))
    } catch (e) {
      Alert.alert(tr('Couldn\'t change the fee'), errorText(e))
    } finally {
      setBusy(false)
    }
  }

  return (
    <Card style={{ gap: space(3) }}>
      {d.bills.length > 1 ? <SelectField label={tr('Bill')} value={billId} onChange={setBillId} options={billOptions(d)} /> : null}
      <SelectField
        label={tr('Type')}
        value={kind}
        onChange={(v) => setKind(v as 'discount' | 'charge')}
        options={[
          { label: 'Discount / scholarship (reduce fee)', value: 'discount' },
          { label: 'Extra charge (increase fee)', value: 'charge' },
        ]}
      />
      <Field label={tr('Amount (₦)')} value={amount} onChangeText={(t) => setAmount(formatAmountInput(t))} keyboardType="decimal-pad" placeholder="0" />
      <Field label={tr('Reason')} value={reason} onChangeText={setReason} placeholder={tr('e.g. Sibling discount, Excursion fee')} />
      <Button title={tr('Apply to this student')} variant="outline" loading={busy} disabled={n <= 0 || !reason.trim()} onPress={() => void submit()} />
    </Card>
  )
}

function Breakdown({ d, onChanged }: { d: Statement; onChanged: () => Promise<unknown> }) {
  const c = useColors()
  const remove = async (what: 'payment' | 'fee change', path: string, detail: string) => {
    if (!(await confirm(what === 'payment' ? tr('Reverse this payment?') : tr('Remove this fee change?'), tr('{{detail}} This can\'t be undone.', { detail: detail }), what === 'payment' ? tr('Reverse') : tr('Remove')))) return
    try {
      await api.delete(path)
      await onChanged()
    } catch (e) {
      Alert.alert(tr('Couldn\'t do that'), errorText(e))
    }
  }
  const divider = (i: number) => ({ borderTopWidth: i ? 1 : 0, borderTopColor: c.border, paddingVertical: space(2) })

  return (
    <>
      <Card>
        <Txt weight="semibold">{tr('Fee items')}</Txt>
        {d.items.length === 0 ? (
          <Txt tone="muted">{tr('No fee is set for this student this term.')}</Txt>
        ) : (
          d.items.map((i, idx) => (
            <View key={i.id} style={[{ flexDirection: 'row', justifyContent: 'space-between', gap: space(3) }, divider(idx)]}>
              <Txt style={{ flex: 1 }}>{i.name}</Txt>
              <Txt weight="medium">{money(i.amount)}</Txt>
            </View>
          ))
        )}
      </Card>

      {d.adjustments.length > 0 ? (
        <Card>
          <Txt weight="semibold">{tr('Fee changes')}</Txt>
          {d.adjustments.map((a, idx) => {
            const amt = Number(a.amount)
            return (
              <View key={a.id} style={[{ flexDirection: 'row', alignItems: 'center', gap: space(2) }, divider(idx)]}>
                <View style={{ flex: 1 }}>
                  <Txt>{a.reason}</Txt>
                  <Txt variant="small" tone="muted">
                    {[a.feeTitle, a.createdByName, shortDate(a.createdAt)].filter(Boolean).join(' · ')}
                  </Txt>
                </View>
                <Txt weight="medium" tone={amt < 0 ? 'success' : 'danger'}>
                  {amt < 0 ? '−' : '+'}
                  {money(Math.abs(amt))}
                </Txt>
                <Pressable onPress={() => void remove('fee change', `/staff/finance/adjustments/${a.id}`, `${a.reason}: ${money(Math.abs(amt))}`)} hitSlop={10} accessibilityLabel={tr('Remove fee change')}>
                  <Ionicons name="trash-outline" size={18} color={c.muted} />
                </Pressable>
              </View>
            )
          })}
        </Card>
      ) : null}

      <Card>
        <Txt weight="semibold">{tr('Payments')}</Txt>
        {d.payments.length === 0 ? (
          <Txt tone="muted">{tr('No payments this term.')}</Txt>
        ) : (
          d.payments.map((p, idx) => (
            <View key={p.id} style={[{ flexDirection: 'row', alignItems: 'center', gap: space(2) }, divider(idx)]}>
              <View style={{ flex: 1 }}>
                <Txt>
                  {methodLabel(p.method)}
                  {p.status && p.status !== 'SUCCESSFUL' ? ` · ${p.status.toLowerCase()}` : ''}
                </Txt>
                <Txt variant="small" tone="muted">
                  {[shortDate(p.paidAt), p.receiptNumber, p.recordedByName ? `by ${p.recordedByName}` : null].filter(Boolean).join(' · ')}
                </Txt>
              </View>
              <Txt weight="semibold">{money(p.amount)}</Txt>
              {p.canReverse ? (
                <Pressable onPress={() => void remove('payment', `/staff/finance/payments/${p.id}`, `${money(p.amount)} ${methodLabel(p.method).toLowerCase()}${p.receiptNumber ? `, receipt ${p.receiptNumber}` : ''}`)} hitSlop={10} accessibilityLabel={tr('Reverse payment')}>
                  <Ionicons name="arrow-undo-outline" size={18} color={c.muted} />
                </Pressable>
              ) : null}
            </View>
          ))
        )}
      </Card>
    </>
  )
}
