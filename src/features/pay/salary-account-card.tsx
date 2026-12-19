import { useState } from 'react'
import { Alert, View } from 'react-native'
import { router } from 'expo-router'
import { useQueryClient } from '@tanstack/react-query'
import { Ionicons } from '@expo/vector-icons'
import { errorText } from '@/core/api'
import { confirm } from '@/core/confirm'
import { Button, Card, Notice, Txt, useColors } from '@/core/ui'
import { space } from '@/core/theme'
import { useSalaryAccount, withdrawRequest } from './api'

import { tr } from '@/core/i18n'
/** The salary account: current, waiting for approval (can withdraw), or declined. */
export function SalaryAccountCard() {
  const c = useColors()
  const qc = useQueryClient()
  const { data, isLoading, isError, refetch } = useSalaryAccount()
  const [withdrawing, setWithdrawing] = useState(false)
  const d = data ?? { current: null, pending: null, rejected: null }

  const withdraw = async () => {
    if (!(await confirm(tr('Withdraw this request?'), tr('Your school will no longer see it.'), tr('Withdraw')))) return
    setWithdrawing(true)
    try {
      qc.setQueryData(['pay', 'account'], await withdrawRequest())
    } catch (e) {
      Alert.alert(tr('Couldn\'t withdraw it'), errorText(e))
    } finally {
      setWithdrawing(false)
    }
  }

  return (
    <Card>
      <View style={{ flexDirection: 'row', gap: space(3), alignItems: 'flex-start' }}>
        <View style={{ width: 38, height: 38, borderRadius: 19, backgroundColor: c.primarySoft, alignItems: 'center', justifyContent: 'center' }}>
          <Ionicons name="business-outline" size={20} color={c.primary} />
        </View>
        <View style={{ flex: 1, gap: 2 }}>
          <Txt variant="small" tone="muted">
            {tr('Salary account')}
          </Txt>
          {isLoading ? (
            <Txt tone="muted">{tr('Loading…')}</Txt>
          ) : isError ? (
            <Txt tone="danger">{"Couldn't load your account."}</Txt>
          ) : d.current ? (
            <>
              <Txt weight="semibold">{d.current.accountName}</Txt>
              <Txt tone="muted">
                {d.current.bankName} · {d.current.accountNumber}
              </Txt>
            </>
          ) : (
            <Txt tone="warning">{tr('Not added yet. Add it so your school can pay your salary.')}</Txt>
          )}
        </View>
      </View>

      {d.pending ? (
        <View style={{ backgroundColor: c.primarySoft, borderRadius: 12, padding: space(3), gap: space(2) }}>
          <View style={{ flexDirection: 'row', gap: space(2) }}>
            <Ionicons name="time-outline" size={18} color={c.primary} />
            <View style={{ flex: 1 }}>
              <Txt weight="semibold">{tr('Waiting for your school to approve')}</Txt>
              <Txt variant="small" tone="muted">
                {d.pending.bankName} {d.pending.accountNumber} · {d.pending.accountName}
              </Txt>
            </View>
          </View>
          <Button title={tr('Withdraw request')} variant="ghost" loading={withdrawing} onPress={() => void withdraw()} style={{ minHeight: 36, alignSelf: 'flex-start', paddingHorizontal: 0 }} />
        </View>
      ) : null}

      {d.rejected && !d.pending ? <Notice tone="danger" text={tr('Your school didn\'t approve {{bankName}} {{accountNumber}}.{{value}}', { bankName: d.rejected.bankName, accountNumber: d.rejected.accountNumber, value: d.rejected.remark ? ` ${d.rejected.remark}` : '' })} /> : null}

      {!isLoading && !isError && !d.pending ? (
        <Button title={d.current ? tr('Change account') : tr('Add salary account')} variant={d.current ? 'outline' : 'primary'} onPress={() => router.push('/pay/account')} />
      ) : null}
      {isError ? <Button title={tr('Try again')} variant="outline" onPress={() => void refetch()} /> : null}

      <Txt variant="small" tone="muted">
        {tr('For your safety, a new account is only used after your school approves it. You get an email whenever it changes.')}
      </Txt>
    </Card>
  )
}
