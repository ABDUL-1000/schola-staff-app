import { useState } from 'react'
import { Alert, Pressable, View } from 'react-native'
import { useLocalSearchParams } from 'expo-router'
import { Ionicons } from '@expo/vector-icons'
import { useQueryClient } from '@tanstack/react-query'
import { errorText } from '@/core/api'
import { confirm } from '@/core/confirm'
import { Badge, Button, Card, Field, Loading, Notice, Screen, Txt, useColors } from '@/core/ui'
import { space } from '@/core/theme'
import { allowMakeup, cancelMakeup, useSitting, type SitStatus } from '@/features/teach/api'
import { Chips } from '@/features/teach/ui'

import { tr } from '@/core/i18n'
type Filter = 'ALL' | SitStatus
const FILTER_LABEL: Record<Filter, string> = { ALL: 'All', WROTE: 'Wrote', WRITING: 'Writing', ABSENT: 'Absent' }
const STATUS_TONE = { WROTE: 'success', WRITING: 'warning', ABSENT: 'danger' } as const
const fmt = (v: unknown) => (v == null ? '—' : String(Math.round(Number(v) * 10) / 10))

/** Who wrote the test or exam, who is writing and who was absent. Absent students can be allowed a make-up; students who wrote can be given a retake. */
export default function SittingScreen() {
  const { id } = useLocalSearchParams<{ id: string }>()
  const c = useColors()
  const qc = useQueryClient()
  const s = useSitting(id)
  const [filter, setFilter] = useState<Filter>('ALL')
  const [picked, setPicked] = useState<string[]>([])
  const [reason, setReason] = useState('')
  const [busy, setBusy] = useState(false)

  if (s.isLoading) return <Loading />
  if (s.isError || !s.data)
    return (
      <Screen edges={['bottom']}>
        <Notice tone="danger" text={errorText(s.error, "Couldn't load who sat it")} />
        <Button title={tr('Try again')} variant="outline" onPress={() => void s.refetch()} />
      </Screen>
    )

  const { summary, students, exam } = s.data
  const shown = filter === 'ALL' ? students : students.filter((x) => x.status === filter)
  const chosen = students.filter((x) => picked.includes(x.studentId))
  // A make-up is for students who didn't write; a retake replaces a score.
  const kind: 'MAKEUP' | 'RETAKE' | null = !chosen.length ? null : chosen.every((x) => x.status === 'ABSENT') ? 'MAKEUP' : chosen.every((x) => x.status === 'WROTE') ? 'RETAKE' : null
  const toggle = (sid: string) => setPicked((p) => (p.includes(sid) ? p.filter((x) => x !== sid) : [...p, sid]))

  const refresh = () => qc.invalidateQueries({ queryKey: ['quiz', id] })

  const allow = async () => {
    if (!kind) return Alert.alert(tr('Pick one kind'), tr('Choose only absent students (make-up) or only students who wrote (retake).'))
    if (kind === 'RETAKE' && !reason.trim()) return Alert.alert(tr('Say why'), tr('A retake replaces the student’s score, so add a reason.'))
    setBusy(true)
    try {
      await allowMakeup(id, { kind, studentIds: picked, reason: reason.trim() || undefined })
      setPicked([])
      setReason('')
      await refresh()
      Alert.alert(kind === 'MAKEUP' ? tr('Make-up allowed') : tr('Retake allowed'), tr('They can sit it now with the same passcode.'))
    } catch (e) {
      Alert.alert(tr('Couldn\'t save'), errorText(e))
    } finally {
      setBusy(false)
    }
  }

  const cancel = async (sid: string, name: string) => {
    if (!(await confirm(tr('Cancel this?'), tr('{{name}} won’t be able to sit it again.', { name }), tr('Cancel it')))) return
    try {
      await cancelMakeup(id, sid)
      await refresh()
    } catch (e) {
      Alert.alert(tr('Couldn\'t cancel'), errorText(e))
    }
  }

  return (
    <Screen edges={['bottom']} refreshing={s.isRefetching} onRefresh={() => void s.refetch()}>
      <Card>
        <Txt variant="title">{exam.title}</Txt>
        <Txt tone="muted">{exam.className}</Txt>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space(4), marginTop: space(2) }}>
          <Stat label={tr('Students')} value={summary.students} />
          <Stat label={tr('Wrote')} value={summary.wrote} />
          <Stat label={tr('Writing')} value={summary.writing} />
          <Stat label={tr('Absent')} value={summary.absent} />
          <Stat label={tr('Make-ups')} value={summary.makeups} />
        </View>
      </Card>
      <Txt variant="small" tone="muted">
        {tr('Tap absent students to allow a make-up, or students who wrote to give a retake.')}
      </Txt>
      <Chips options={['ALL', 'ABSENT', 'WROTE', 'WRITING'] as Filter[]} value={filter} onChange={setFilter} label={(f) => tr(FILTER_LABEL[f])} />

      {shown.map((x) => {
        const on = picked.includes(x.studentId)
        const canPick = x.status !== 'WRITING'
        return (
          <Card key={x.studentId} onPress={canPick ? () => toggle(x.studentId) : undefined} style={on ? { borderColor: c.primary, borderWidth: 2 } : undefined}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: space(3) }}>
              {canPick ? <Ionicons name={on ? 'checkbox' : 'square-outline'} size={22} color={on ? c.primary : c.muted} /> : <Ionicons name="time-outline" size={22} color={c.warning} />}
              <View style={{ flex: 1, gap: 2 }}>
                <Txt weight="semibold" numberOfLines={1}>
                  {x.fullname}
                </Txt>
                <Txt variant="small" tone="muted" numberOfLines={1}>
                  {[x.regNumber, x.status === 'WROTE' ? tr('Score {{score}}', { score: fmt(x.score) }) : null, x.offline ? tr('wrote offline') : null].filter(Boolean).join(' · ')}
                </Txt>
                {x.makeup ? (
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: space(2) }}>
                    <Txt variant="small" tone="primary" style={{ flex: 1 }} numberOfLines={2}>
                      {x.makeup.kind === 'MAKEUP' ? tr('Make-up allowed') : tr('Retake allowed (was {{score}})', { score: fmt(x.makeup.previousScore) })}
                      {x.makeup.reason ? ` · ${x.makeup.reason}` : ''}
                    </Txt>
                    {x.status !== 'WRITING' ? (
                      <Pressable onPress={() => void cancel(x.studentId, x.fullname)} hitSlop={8} accessibilityRole="button">
                        <Txt variant="small" tone="danger">
                          {tr('Cancel')}
                        </Txt>
                      </Pressable>
                    ) : null}
                  </View>
                ) : null}
              </View>
              <Badge label={tr(FILTER_LABEL[x.status])} tone={STATUS_TONE[x.status]} />
            </View>
          </Card>
        )
      })}

      {chosen.length ? (
        <Card>
          <Txt weight="semibold">{tr('{{n}} selected', { n: chosen.length })}</Txt>
          {kind === 'RETAKE' ? <Field label={tr('Reason for the retake')} value={reason} onChangeText={setReason} maxLength={300} placeholder={tr('e.g. Was sick during the test')} /> : null}
          {kind === 'MAKEUP' ? <Field label={tr('Reason (optional)')} value={reason} onChangeText={setReason} maxLength={300} /> : null}
          {!kind ? <Notice tone="warning" text={tr('Choose only absent students (make-up) or only students who wrote (retake).')} /> : null}
          <Button title={kind === 'RETAKE' ? tr('Allow retake') : tr('Allow make-up')} disabled={!kind} loading={busy} onPress={() => void allow()} />
          <Button title={tr('Clear')} variant="ghost" onPress={() => setPicked([])} />
        </Card>
      ) : null}
    </Screen>
  )
}

function Stat({ label, value }: { label: string; value: number }) {
  return (
    <View>
      <Txt variant="small" tone="muted">
        {label}
      </Txt>
      <Txt weight="semibold">{value}</Txt>
    </View>
  )
}
