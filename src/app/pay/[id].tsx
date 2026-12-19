import { Share, View } from 'react-native'
import { Stack, useLocalSearchParams } from 'expo-router'
import { Ionicons } from '@expo/vector-icons'
import { useAuth } from '@/core/auth'
import { Badge, Button, Card, Empty, Loading, Notice, Screen, Txt, useColors } from '@/core/ui'
import { radius, space } from '@/core/theme'
import { STATUS, day, lineAmount, lineLabel, monthName, naira, payslipText, usePayslips } from '@/features/pay/api'
import type { PayLine } from '@/features/pay/api'

import { tr } from '@/core/i18n'
/** One month's payslip. */
export default function PayslipScreen() {
  const { id } = useLocalSearchParams<{ id: string }>()
  const c = useColors()
  const { session } = useAuth()
  const slips = usePayslips()
  const p = slips.data?.find((s) => s.id === id)

  if (slips.isLoading) return <Loading />
  if (!p) return <Empty icon={<Ionicons name="receipt-outline" size={36} color={c.muted} />} title={tr('Payslip not found')} text={tr('Go back and pull down to refresh.')} />

  const title = `${monthName(p.month)} ${p.year}`
  return (
    <Screen edges={['bottom']} refreshing={slips.isRefetching} onRefresh={() => void slips.refetch()}>
      <Stack.Screen options={{ title }} />

      <Card style={{ alignItems: 'center', gap: space(1) }}>
        <Txt tone="muted">{tr('Net pay')}</Txt>
        <Txt variant="display" tone="primary" weight="bold">
          {naira(p.netPay)}
        </Txt>
        <Badge label={STATUS[p.status].label} tone={STATUS[p.status].tone} />
        {p.status === 'PAID' ? (
          <Txt variant="small" tone="muted" style={{ textAlign: 'center' }}>
            {tr('Paid {{value}}{{value2}}{{value3}}', { value: day(p.paymentDate), value2: p.bank ? tr('to {{accountName}}, {{bankName}} {{accountNumber}}', { accountName: p.bank.accountName, bankName: p.bank.bankName, accountNumber: p.bank.accountNumber }) : '', value3: p.paidVia === 'WALLET' ? tr('(bank transfer through Schola)') : '' })}
          </Txt>
        ) : p.status === 'PROCESSING' ? (
          <Txt variant="small" tone="muted" style={{ textAlign: 'center' }}>
            {tr('Your school has sent it. It usually reaches your bank within minutes.')}
          </Txt>
        ) : null}
      </Card>

      {p.status === 'HELD' ? <Notice tone="warning" text={tr('Your school delayed this salary.{{value}}', { value: p.holdReason ? tr('Reason: {{holdReason}}', { holdReason: p.holdReason }) : '' })} /> : null}
      {p.note ? <Notice tone="primary" text={tr('Note from your school: {{note}}', { note: p.note })} /> : null}

      <Card>
        <Section title={tr('Earnings')} />
        <Row label={tr('Basic salary')} value={naira(p.baseAmount)} />
        {(p.allowances ?? []).map((l, i) => (
          <Row key={i} label={lineLabel(l)} value={naira(lineAmount(l, p.baseAmount))} />
        ))}
        <View style={{ borderTopWidth: 1, borderTopColor: c.border, paddingTop: space(2) }}>
          <Row label={tr('Gross pay')} value={naira(p.grossPay)} strong />
        </View>
      </Card>

      <Lines title={tr('Deductions')} lines={p.deductions} base={p.baseAmount} sign="−" tone="danger" />
      <Lines title={tr('Bonuses this month')} lines={p.bonuses} base={p.baseAmount} sign="+" tone="success" />

      <View style={{ backgroundColor: c.primarySoft, borderRadius: radius.lg, padding: space(4), flexDirection: 'row', justifyContent: 'space-between' }}>
        <Txt variant="title">{tr('Net pay')}</Txt>
        <Txt variant="title" tone="primary">
          {naira(p.netPay)}
        </Txt>
      </View>

      <Button
        title={tr('Share payslip')}
        variant="outline"
        icon={<Ionicons name="share-outline" size={18} color={c.text} />}
        onPress={() => void Share.share({ title: `Payslip: ${title}`, message: payslipText(p, session?.user.name) })}
      />
    </Screen>
  )
}

function Section({ title }: { title: string }) {
  return <Txt weight="semibold">{title}</Txt>
}

function Row({ label, value, strong, tone }: { label: string; value: string; strong?: boolean; tone?: 'danger' | 'success' }) {
  return (
    <View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: space(3) }}>
      <Txt tone={strong ? 'default' : 'muted'} weight={strong ? 'semibold' : 'regular'} style={{ flex: 1 }}>
        {label}
      </Txt>
      <Txt weight={strong ? 'semibold' : 'medium'} tone={tone ?? 'default'}>
        {value}
      </Txt>
    </View>
  )
}

function Lines({ title, lines, base, sign, tone }: { title: string; lines: PayLine[] | null; base: number; sign: string; tone: 'danger' | 'success' }) {
  if (!lines?.length) return null
  return (
    <Card>
      <Section title={title} />
      {lines.map((l, i) => (
        <Row key={i} label={lineLabel(l)} value={`${sign} ${naira(lineAmount(l, base))}`} tone={tone} />
      ))}
    </Card>
  )
}
