import { useState } from 'react'
import { Alert, Pressable, ScrollView, TextInput, View } from 'react-native'
import { router, useLocalSearchParams } from 'expo-router'
import { Ionicons } from '@expo/vector-icons'
import { errorText } from '@/core/api'
import { confirm } from '@/core/confirm'
import { SelectField } from '@/core/picker'
import { Badge, Button, Card, Empty, Notice, Screen, Txt, useColors } from '@/core/ui'
import { fonts, radius, space } from '@/core/theme'
import { REG_STATUS, levelLabel, useRegistrations, useSemesters, useTertiaryAction } from '@/features/tertiary/api'
import type { RegStatus } from '@/features/tertiary/api'

import { tr } from '@/core/i18n'
const FILTERS: RegStatus[] = ['SUBMITTED', 'APPROVED', 'REJECTED', 'DRAFT']

/** Level advisers (their levels) and the exam officer (everyone): approve students' course registrations. */
export default function AdvisingScreen() {
  const c = useColors()
  const params = useLocalSearchParams<{ semesterId?: string }>()
  const [semesterId, setSemesterId] = useState(params.semesterId ?? '')
  const [status, setStatus] = useState<RegStatus | ''>('SUBMITTED')
  const [search, setSearch] = useState('')
  const semesters = useSemesters()
  const q = useRegistrations({ semesterId, status, search })
  const approveAll = useTertiaryAction<{ semesterId?: string }, { approved: number; skipped: string[] }>('post', () => '/registrations/approve-all')
  const d = q.data

  const doApproveAll = async () => {
    const ok = await confirm(tr('Approve all submitted registrations?'), tr('Registrations with a problem (missing carry-over, too many units, prerequisite not passed) are left for you to check.'), tr('Approve'), false)
    if (!ok) return
    try {
      const r = await approveAll.mutateAsync({ semesterId: semesterId || undefined })
      Alert.alert(
        tr('{{approved}} registration{{value}} approved', { approved: r.approved, value: r.approved === 1 ? '' : 's' }),
        r.skipped.length ? tr('Not approved, need your attention: {{join}}{{value}}', { join: r.skipped.slice(0, 5).join('\n'), value: r.skipped.length > 5 ? '\n…' : '' }) : undefined,
      )
    } catch (e) {
      Alert.alert(tr('Couldn\'t approve'), errorText(e))
    }
  }

  return (
    <Screen edges={['bottom']} refreshing={q.isRefetching} onRefresh={() => void q.refetch()}>
      {d?.advises.length ? <Txt tone="muted">{tr('You advise {{join}}.', { join: d.advises.join('; ') })}</Txt> : null}
      <Card>
        <SelectField label={tr('Semester')} value={semesterId} options={semesters.options} onChange={setSemesterId} />
      </Card>

      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: space(2) }}>
        {FILTERS.map((s) => {
          const on = status === s
          return (
            <Pressable
              key={s}
              onPress={() => setStatus(on ? '' : s)}
              accessibilityRole="button"
              accessibilityState={{ selected: on }}
              style={{ paddingHorizontal: space(3), height: 34, borderRadius: radius.pill, borderWidth: 1, borderColor: on ? c.primary : c.border, backgroundColor: on ? c.primarySoft : c.card, justifyContent: 'center' }}
            >
              <Txt variant="small" weight={on ? 'semibold' : 'regular'} style={{ color: on ? c.primary : c.muted }}>
                {REG_STATUS[s].label} · {d?.counts[s] ?? 0}
              </Txt>
            </Pressable>
          )
        })}
      </ScrollView>

      <View style={{ flexDirection: 'row', alignItems: 'center', gap: space(2), backgroundColor: c.card, borderRadius: radius.md, borderWidth: 1, borderColor: c.border, paddingHorizontal: space(3) }}>
        <Ionicons name="search" size={18} color={c.muted} />
        <TextInput
          value={search}
          onChangeText={setSearch}
          placeholder={tr('Name or matric no.')}
          placeholderTextColor={c.muted}
          autoCorrect={false}
          style={{ flex: 1, minHeight: 46, color: c.text, fontFamily: fonts.regular, fontSize: 16 }}
        />
      </View>

      {d?.semester && !d.semester.registrationOpen ? <Txt variant="small" tone="muted">{tr('Registration is closed for {{name}}.', { name: d.semester.name })}</Txt> : null}
      {(d?.counts.SUBMITTED ?? 0) > 0 ? (
        <Button title={tr('Approve all that are fine')} loading={approveAll.isPending} icon={<Ionicons name="checkmark-done" size={18} color={c.white} />} onPress={() => void doApproveAll()} />
      ) : null}

      {q.isLoading ? (
        <Txt tone="muted">{tr('Loading…')}</Txt>
      ) : q.isError ? (
        <>
          <Notice tone="danger" text={errorText(q.error, "Couldn't load registrations")} />
          <Button title={tr('Try again')} variant="outline" onPress={() => void q.refetch()} />
        </>
      ) : !d?.semester ? (
        <Empty title={tr('No current semester')} text={tr('Your school hasn’t set a current semester yet.')} />
      ) : !d.registrations.length ? (
        <Empty icon={<Ionicons name="checkmark-done-outline" size={36} color={c.muted} />} title={status === 'SUBMITTED' ? tr('Nothing waiting') : tr('No registrations here')} text={status === 'SUBMITTED' ? tr('All caught up. New registrations show here when students submit them.') : undefined} />
      ) : (
        d.registrations.map((r) => {
          const st = REG_STATUS[r.status]
          return (
            <Card key={r.id} onPress={() => router.push({ pathname: '/tertiary/registration/[id]', params: { id: r.id } })}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: space(3) }}>
                <View style={{ flex: 1, gap: 2 }}>
                  <Txt weight="semibold" numberOfLines={1}>
                    {r.name}
                  </Txt>
                  <Txt variant="small" tone="muted" numberOfLines={1}>
                    {r.matricNumber} · {levelLabel(r.level)}
                  </Txt>
                  <Txt variant="small" tone="muted" numberOfLines={1}>
                    {r.programme}
                  </Txt>
                  <Txt variant="small" tone={r.carryovers ? 'warning' : 'muted'}>
                    {tr('{{courses}} courses · {{totalUnits}} units{{value}}', { courses: r.courses, totalUnits: r.totalUnits, value: r.carryovers ? tr('· {{carryovers}} carry-over{{value}}', { carryovers: r.carryovers, value: r.carryovers === 1 ? '' : 's' }) : '' })}
                  </Txt>
                </View>
                <View style={{ alignItems: 'flex-end', gap: 4 }}>
                  <Badge label={st.label} tone={st.tone} />
                  <Ionicons name="chevron-forward" size={18} color={c.muted} />
                </View>
              </View>
            </Card>
          )
        })
      )}
    </Screen>
  )
}
