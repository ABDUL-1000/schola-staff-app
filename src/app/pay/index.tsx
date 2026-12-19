import { View } from 'react-native'
import { router } from 'expo-router'
import { Ionicons } from '@expo/vector-icons'
import { errorText } from '@/core/api'
import { Badge, Button, Card, Empty, Notice, Screen, Txt, useColors } from '@/core/ui'
import { space } from '@/core/theme'
import { useQueryClient } from '@tanstack/react-query'
import { STATUS, monthName, naira, payslipSummary, usePayslips, useSalaryAccount } from '@/features/pay/api'
import { SalaryAccountCard } from '@/features/pay/salary-account-card'

import { tr } from '@/core/i18n'
/** Pay & payslips: the salary account and every month's pay. */
export default function PayScreen() {
  const c = useColors()
  const qc = useQueryClient()
  const slips = usePayslips()
  const account = useSalaryAccount()
  const year = new Date().getFullYear()
  const paidThisYear = (slips.data ?? []).filter((p) => p.status === 'PAID' && p.year === year).reduce((s, p) => s + p.netPay, 0)

  return (
    <Screen
      edges={['bottom']}
      refreshing={slips.isRefetching || account.isRefetching}
      onRefresh={() => void qc.invalidateQueries({ queryKey: ['pay'] })}
    >
      <SalaryAccountCard />

      <View style={{ flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-between', marginTop: space(2) }}>
        <Txt variant="title">{tr('Pay history')}</Txt>
        {paidThisYear > 0 ? (
          <Txt variant="small" tone="muted">
            {tr('Paid in {{year}}:', { year: year })}{' '}<Txt variant="small" weight="semibold">{naira(paidThisYear)}</Txt>
          </Txt>
        ) : null}
      </View>

      {slips.isLoading ? (
        <Txt tone="muted">{tr('Loading…')}</Txt>
      ) : slips.isError ? (
        <>
          <Notice tone="danger" text={errorText(slips.error, "Couldn't load your pay history")} />
          <Button title={tr('Try again')} variant="outline" onPress={() => void slips.refetch()} />
        </>
      ) : !slips.data?.length ? (
        <Empty icon={<Ionicons name="receipt-outline" size={36} color={c.muted} />} title={tr('No payslips yet')} text={tr('Your payslip shows here once your school runs payroll.')} />
      ) : (
        slips.data.map((p) => (
          <Card key={p.id} onPress={() => router.push({ pathname: '/pay/[id]', params: { id: p.id } })}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: space(3) }}>
              <View style={{ flex: 1, gap: 2 }}>
                <Txt weight="semibold">
                  {monthName(p.month)} {p.year}
                </Txt>
                {payslipSummary(p) ? (
                  <Txt variant="small" tone="muted" numberOfLines={1}>
                    {payslipSummary(p)}
                  </Txt>
                ) : null}
              </View>
              <View style={{ alignItems: 'flex-end', gap: 4 }}>
                <Txt weight="semibold">{naira(p.netPay)}</Txt>
                <Badge label={STATUS[p.status].label} tone={STATUS[p.status].tone} />
              </View>
              <Ionicons name="chevron-forward" size={18} color={c.muted} />
            </View>
          </Card>
        ))
      )}
    </Screen>
  )
}
