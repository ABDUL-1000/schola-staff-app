import { useState } from 'react'
import { Pressable, ScrollView, TextInput, View } from 'react-native'
import { router, type Href } from 'expo-router'
import { Ionicons } from '@expo/vector-icons'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { api, errorText, get } from '@/core/api'
import { confirm } from '@/core/confirm'
import { DateField } from '@/core/date-field'
import { SelectField } from '@/core/picker'
import { Badge, Button, Card, Empty, Loading, Notice, Screen, Txt, useColors } from '@/core/ui'
import { radius, space } from '@/core/theme'
import { BASE, addDays, byDay, dayLabel, localKey, shortDay, type Kind, type Preview, type SavedRow, type Scope, type Session, type Sources } from '@/features/exam-timetable/api'

import { tr } from '@/core/i18n'

/**
 * School admins: exam timetables for the term. Built from approved exam and
 * test papers and CBTs (not practice quizzes). Generate options, use one.
 */
export default function AdminExamTimetableScreen() {
  const c = useColors()
  const [creating, setCreating] = useState(false)
  const list = useQuery({ queryKey: ['exam-timetables', 'staff'], queryFn: () => get<{ term: { name: string } | null; timetables: SavedRow[] }>(BASE) })
  const rows = list.data?.timetables ?? []

  return (
    <Screen edges={['bottom']} refreshing={list.isRefetching} onRefresh={() => void list.refetch()}>
      <Txt tone="muted">{tr('Built from the approved exam and test papers and CBTs for the term (practice quizzes are left out). Generate options, pick one, edit it, then publish.')}</Txt>
      {list.error ? <Notice tone="danger" text={errorText(list.error, 'Could not load')} /> : null}
      {list.isLoading ? <Loading /> : null}
      {rows.map((t) => (
        <Card key={t.id} onPress={() => router.push(`/admin/exam-timetable/${t.id}` as Href)} style={{ flexDirection: 'row', alignItems: 'center', gap: space(3) }}>
          <View style={{ flex: 1, gap: 2 }}>
            <Txt weight="semibold">{t.title}</Txt>
            <Txt variant="small" tone="muted">
              {`${t.kind === 'EXAM' ? tr('Exams') : tr('Tests')} · ${shortDay(t.startDate)} – ${shortDay(t.endDate)} · ${tr('{{n}} papers', { n: t._count.papers })}`}
            </Txt>
          </View>
          <Badge label={t.status === 'PUBLISHED' ? tr('Published') : tr('Draft')} tone={t.status === 'PUBLISHED' ? 'success' : 'muted'} />
          <Ionicons name="chevron-forward" size={18} color={c.muted} />
        </Card>
      ))}
      {!list.isLoading && !rows.length && !creating ? <Empty title={tr('No exam timetable for {{term}} yet', { term: list.data?.term?.name ?? tr('this term') })} /> : null}
      {creating ? (
        <Generator onSaved={(id) => { setCreating(false); router.push(`/admin/exam-timetable/${id}` as Href) }} />
      ) : (
        <Button title={tr('New timetable')} icon={<Ionicons name="add" size={18} color={c.white} />} onPress={() => setCreating(true)} />
      )}
    </Screen>
  )
}

function Generator({ onSaved }: { onSaved: (id: string) => void }) {
  const c = useColors()
  const qc = useQueryClient()
  const [kind, setKind] = useState<Kind>('EXAM')
  const [startDate, setStart] = useState(() => addDays(localKey(), 7))
  const [endDate, setEnd] = useState(() => addDays(localKey(), 18))
  const [sessions, setSessions] = useState<Session[]>([
    { start: '09:00', end: '11:00' },
    { start: '12:00', end: '14:00' },
  ])
  const [scope, setScope] = useState<Scope>('SCHOOL')
  const [invigilators, setInvigilators] = useState('1')
  const [perDay, setPerDay] = useState('2')
  const [option, setOption] = useState<Preview | null>(null)
  const [optionNo, setOptionNo] = useState(0)

  const sources = useQuery({ queryKey: ['exam-timetable-sources', 'staff', kind], queryFn: () => get<Sources>(`${BASE}/sources`, { kind }) })
  const body = () => ({ kind, startDate, endDate, sessions, sameTimeScope: scope, invigilatorsPerRoom: Number(invigilators), maxPapersPerDay: Number(perDay) })
  const stale = () => {
    setOption(null)
    setOptionNo(0)
  }
  const gen = useMutation({
    mutationFn: async () => (await api.post(`${BASE}/preview`, body())).data.data as Preview,
    onSuccess: (d) => {
      setOption(d)
      setOptionNo((n) => n + 1)
    },
  })
  const save = useMutation({
    mutationFn: async (seed: number) => (await api.post(BASE, { ...body(), seed })).data.data as { id: string },
    onSuccess: (d) => {
      void qc.invalidateQueries({ queryKey: ['exam-timetables'] })
      onSaved(d.id)
    },
  })
  const use = async () => {
    if (!option) return
    const ok = await confirm(tr('Use this timetable?'), tr('It is saved as a draft. You can still edit it before you publish. An earlier timetable of the same kind for this term is replaced.'), tr('Save'), false)
    if (ok) save.mutate(option.seed)
  }
  const ready = sources.data?.ready.length ?? 0
  const missing = sources.data?.missing.length ?? 0

  const timeInput = (value: string, onChange: (v: string) => void, label: string) => (
    <TextInput
      value={value}
      onChangeText={onChange}
      placeholder="09:00"
      placeholderTextColor={c.muted}
      keyboardType="numbers-and-punctuation"
      maxLength={5}
      accessibilityLabel={label}
      style={{ width: 64, borderWidth: 1, borderColor: c.border, borderRadius: radius.sm, paddingHorizontal: space(2), paddingVertical: space(1.5), color: c.text, textAlign: 'center' }}
    />
  )

  return (
    <Card style={{ gap: space(3) }}>
      <Txt weight="semibold">{tr('New timetable')}</Txt>
      <SelectField label={tr('For')} value={kind} onChange={(v) => { setKind(v); stale() }} options={[{ label: tr('End of term exams'), value: 'EXAM' as Kind }, { label: tr('Tests (CA)'), value: 'TEST' as Kind }]} />
      <DateField label={tr('First exam day')} value={startDate} onChange={(v) => { setStart(v); stale() }} />
      <DateField label={tr('Last exam day')} value={endDate} min={startDate} onChange={(v) => { setEnd(v); stale() }} />
      <Txt variant="small" tone="muted">{tr('Weekends and holidays are skipped.')}</Txt>
      <View style={{ gap: space(1.5) }}>
        <Txt variant="small" weight="medium" tone="muted">{tr('Sessions each day')}</Txt>
        {sessions.map((s, i) => (
          <View key={i} style={{ flexDirection: 'row', alignItems: 'center', gap: space(2) }}>
            {timeInput(s.start, (v) => { setSessions(sessions.map((x, j) => (j === i ? { ...x, start: v } : x))); stale() }, tr('Starts'))}
            <Txt tone="muted">–</Txt>
            {timeInput(s.end, (v) => { setSessions(sessions.map((x, j) => (j === i ? { ...x, end: v } : x))); stale() }, tr('Ends'))}
            {sessions.length > 1 ? (
              <Pressable onPress={() => { setSessions(sessions.filter((_, j) => j !== i)); stale() }} hitSlop={8} accessibilityLabel={tr('Remove session')}>
                <Ionicons name="close-circle-outline" size={22} color={c.danger} />
              </Pressable>
            ) : null}
          </View>
        ))}
        {sessions.length < 4 ? (
          <Pressable
            onPress={() => {
              const h = Math.min(Number((sessions.at(-1)?.end ?? '08:00').slice(0, 2)) + 1, 20)
              setSessions([...sessions, { start: `${String(h).padStart(2, '0')}:00`, end: `${String(h + 2).padStart(2, '0')}:00` }])
              stale()
            }}
          >
            <Txt variant="small" tone="primary" weight="semibold">{tr('+ Add session')}</Txt>
          </Pressable>
        ) : null}
      </View>
      <SelectField
        label={tr('Same subject, same time')}
        value={scope}
        onChange={(v) => { setScope(v); stale() }}
        options={[
          { label: tr('Whole school'), value: 'SCHOOL' as Scope, hint: tr('e.g. all classes sit English together') },
          { label: tr('Same level only'), value: 'LEVEL' as Scope, hint: tr('e.g. JSS 1A and JSS 1B') },
          { label: tr('Each class on its own'), value: 'NONE' as Scope },
        ]}
      />
      <View style={{ flexDirection: 'row', gap: space(2) }}>
        <View style={{ flex: 1 }}>
          <SelectField label={tr('Invigilators per room')} value={invigilators} onChange={(v) => { setInvigilators(v); stale() }} options={['0', '1', '2', '3', '4'].map((n) => ({ label: n === '0' ? tr('None') : n, value: n }))} />
        </View>
        <View style={{ flex: 1 }}>
          <SelectField label={tr('Papers a day (max)')} value={perDay} onChange={(v) => { setPerDay(v); stale() }} options={['1', '2', '3', '4'].map((n) => ({ label: n, value: n }))} />
        </View>
      </View>

      {sources.isLoading ? <Loading /> : (
        <View style={{ gap: 2 }}>
          <Txt variant="small" tone="success">{tr('{{n}} approved papers ready', { n: ready })}</Txt>
          {missing ? <Txt variant="small" tone="warning">{tr('{{n}} class subjects have no approved paper yet', { n: missing })}</Txt> : null}
        </View>
      )}
      {gen.error ? <Notice tone="danger" text={errorText(gen.error, 'Could not generate the timetable')} /> : null}
      {save.error ? <Notice tone="danger" text={errorText(save.error, 'Could not save')} /> : null}

      {option ? (
        <View style={{ gap: space(2) }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: space(2), flexWrap: 'wrap' }}>
            <Badge label={tr('Option {{n}}', { n: optionNo })} />
            <Txt variant="small" tone="muted">{tr('{{n}} papers', { n: option.papers.length })}</Txt>
            {option.unplaced.length ? <Badge tone="warning" label={tr('{{n}} couldn’t fit', { n: option.unplaced.length })} /> : null}
          </View>
          {option.warnings.map((w) => <Txt key={w} variant="small" tone="warning">{w}</Txt>)}
          {option.unplaced.map((u, i) => <Txt key={i} variant="small" tone="danger">{`${u.subject} (${u.classes.join(', ')})`}</Txt>)}
          <ScrollView style={{ maxHeight: 420 }} nestedScrollEnabled>
            {byDay(option.papers).map(([day, papers]) => (
              <View key={day} style={{ marginBottom: space(2) }}>
                <Txt variant="small" weight="semibold">{dayLabel(day)}</Txt>
                {papers.map((p, i) => (
                  <Txt key={i} variant="small" tone="muted">
                    {`${p.startTime}–${p.endTime}  ${p.subject} · ${p.className}${p.invigilators.length ? ` · ${p.invigilators.map((x) => x.fullname).join(', ')}` : ''}`}
                  </Txt>
                ))}
              </View>
            ))}
          </ScrollView>
        </View>
      ) : null}

      <Button
        title={option ? tr('Generate another option') : tr('Generate an option')}
        variant={option ? 'outline' : 'primary'}
        loading={gen.isPending}
        disabled={!ready || gen.isPending || save.isPending}
        icon={<Ionicons name={option ? 'refresh' : 'sparkles-outline'} size={18} color={option ? c.primary : c.white} />}
        onPress={() => gen.mutate()}
      />
      {option ? <Button title={tr('Use this timetable')} loading={save.isPending} disabled={!option.papers.length || gen.isPending} onPress={() => void use()} /> : null}
    </Card>
  )
}
