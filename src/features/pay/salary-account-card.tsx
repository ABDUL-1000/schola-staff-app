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

/** The salary account: current, waiting for approval (can withdraw), or declined. */
export function SalaryAccountCard() {
  const c = useColors()
  const qc = useQueryClient()
  const { data, isLoading, isError, refetch } = useSalaryAccount()
  const [withdrawing, setWithdrawing] = useState(false)
  const d = data ?? { current: null, pending: null, rejected: null }

  const withdraw = async () => {
    if (!(await confirm('Withdraw this request?', 'Your school will no longer see it.', 'Withdraw'))) return
    setWithdrawing(true)
    try {
      qc.setQueryData(['pay', 'account'], await withdrawRequest())
    } catch (e) {
      Alert.alert("Couldn't withdraw it", errorText(e))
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
            Salary account
          </Txt>
          {isLoading ? (
            <Txt tone="muted">Loading…</Txt>
          ) : isError ? (
            <Txt tone="danger" style={{ textDecorationLine: 'underline' }}>
              {"Couldn't load it. Pull to refresh."}
            </Txt>
          ) : d.current ? (
            <>
              <Txt weight="semibold">{d.current.accountName}</Txt>
              <Txt tone="muted">
                {d.current.bankName} · {d.current.accountNumber}
              </Txt>
            </>
          ) : (
            <Txt tone="warning">Not added yet. Add it so your school can pay your salary.</Txt>
          )}
        </View>
      </View>

      {d.pending ? (
        <View style={{ backgroundColor: c.primarySoft, borderRadius: 12, padding: space(3), gap: space(2) }}>
          <View style={{ flexDirection: 'row', gap: space(2) }}>
            <Ionicons name="time-outline" size={18} color={c.primary} />
            <View style={{ flex: 1 }}>
              <Txt weight="semibold">Waiting for your school to approve</Txt>
              <Txt variant="small" tone="muted">
                {d.pending.bankName} {d.pending.accountNumber} · {d.pending.accountName}
              </Txt>
            </View>
          </View>
          <Button title="Withdraw request" variant="ghost" loading={withdrawing} onPress={() => void withdraw()} style={{ minHeight: 36, alignSelf: 'flex-start', paddingHorizontal: 0 }} />
        </View>
      ) : null}

      {d.rejected && !d.pending ? <Notice tone="danger" text={`Your school didn't approve ${d.rejected.bankName} ${d.rejected.accountNumber}.${d.rejected.remark ? ` ${d.rejected.remark}` : ''}`} /> : null}

      {!isLoading && !isError && !d.pending ? (
        <Button title={d.current ? 'Change account' : 'Add salary account'} variant={d.current ? 'outline' : 'primary'} onPress={() => router.push('/pay/account')} />
      ) : null}
      {isError ? <Button title="Try again" variant="outline" onPress={() => void refetch()} /> : null}

      <Txt variant="small" tone="muted">
        For your safety, a new account is only used after your school approves it. You get an email whenever it changes.
      </Txt>
    </Card>
  )
}
