import { useMemo, useState } from 'react'
import { Modal, Pressable, ScrollView, Switch, TextInput, View } from 'react-native'
import { router, useLocalSearchParams } from 'expo-router'
import { SafeAreaView } from 'react-native-safe-area-context'
import { Ionicons } from '@expo/vector-icons'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { api, errorText, get } from '@/core/api'
import { confirm } from '@/core/confirm'
import { DateField } from '@/core/date-field'
import { Badge, Button, Card, Field, Loading, Notice, Screen, Txt, useColors } from '@/core/ui'
import { radius, space } from '@/core/theme'
import { BASE, byDay, dayLabel, shortDay, type Detail, type Paper } from '@/features/exam-timetable/api'

import { tr } from '@/core/i18n'

type Saved = Paper & { id: string }

/** One saved exam timetable: publish it, move papers, change rooms and invigilators. */
export default function ExamTimetableDetailScreen() {
  const c = useColors()
  const qc = useQueryClient()
  const { id } = useLocalSearchParams<{ id: string }>()
  const [editing, setEditing] = useState<Saved | null>(null)
  const q = useQuery({ queryKey: ['exam-timetable', 'staff', id], queryFn: () => get<Detail>(`${BASE}/${id}`), enabled: !!id })
  const refresh = () => {
    void qc.invalidateQueries({ queryKey: ['exam-timetable', 'staff', id] })
    void qc.invalidateQueries({ queryKey: ['exam-timetables'] })
  }
  const publish = useMutation({ mutationFn: async (published: boolean) => api.post(`${BASE}/${id}/publish`, { published }), onSuccess: refresh })
  const remove = useMutation({
    mutationFn: async () => api.delete(`${BASE}/${id}`),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['exam-timetables'] })
      router.back()
    },
  })
  const removePaper = useMutation({ mutationFn: async (paperId: string) => api.delete(`${BASE}/${id}/papers/${paperId}`), onSuccess: refresh })

  const t = q.data?.timetable
  const papers = q.data?.papers ?? []
  const published = t?.status === 'PUBLISHED'
  const err = publish.error ?? remove.error ?? removePaper.error

  return (
    <Screen edges={['bottom']} refreshing={q.isRefetching} onRefresh={() => void q.refetch()}>
      {q.isLoading ? <Loading /> : null}
      {q.error ? <Notice tone="danger" text={errorText(q.error, 'Could not load')} /> : null}
      {t ? (
        <>
          <View style={{ gap: 2 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: space(2), flexWrap: 'wrap' }}>
              <Txt variant="subtitle" weight="bold">{t.title}</Txt>
              <Badge label={published ? tr('Published') : tr('Draft')} tone={published ? 'success' : 'muted'} />
            </View>
            <Txt variant="small" tone="muted">
              {`${t.kind === 'EXAM' ? tr('Exams') : tr('Tests')} · ${shortDay(t.startDate)} – ${shortDay(t.endDate)} · ${tr('{{n}} papers', { n: papers.length })}`}
            </Txt>
            {!published ? <Txt variant="small" tone="muted">{tr('Students, parents and staff see it once you publish.')}</Txt> : null}
          </View>
          {err ? <Notice tone="danger" text={errorText(err, 'Something went wrong')} /> : null}
          <View style={{ flexDirection: 'row', gap: space(2) }}>
            {published ? (
              <Button title={tr('Back to draft')} variant="outline" style={{ flex: 1 }} loading={publish.isPending} onPress={() => publish.mutate(false)} />
            ) : (
              <Button
                title={tr('Publish')}
                style={{ flex: 1 }}
                loading={publish.isPending}
                disabled={!papers.length}
                onPress={() =>
                  void confirm(tr('Publish this timetable?'), tr('Students, parents and staff are told and can see their papers, rooms and invigilation duties.'), tr('Publish'), false).then(
                    (ok) => ok && publish.mutate(true),
                  )
                }
              />
            )}
            <Button
              title={tr('Delete')}
              variant="danger"
              style={{ flex: 1 }}
              loading={remove.isPending}
              onPress={() =>
                void confirm(tr('Delete this timetable?'), tr('All its papers, rooms and invigilators are removed. This cannot be undone.'), tr('Delete')).then((ok) => ok && remove.mutate())
              }
            />
          </View>
          <Txt variant="small" tone="muted">{tr('Tap a paper to move it or change its room and invigilators.')}</Txt>
          {byDay(papers).map(([day, list]) => (
            <Card key={day} style={{ gap: space(1.5) }}>
              <Txt weight="semibold">{dayLabel(day)}</Txt>
              {list.map((p) => (
                <Pressable
                  key={p.id}
                  onPress={() => setEditing(p)}
                  onLongPress={() =>
                    void confirm(tr('Remove {{subject}} for {{class}}?', { subject: p.subject, class: p.className }), tr('It comes off this timetable. Generate a new timetable to add it back.'), tr('Remove')).then(
                      (ok) => ok && removePaper.mutate(p.id),
                    )
                  }
                  style={({ pressed }) => [{ flexDirection: 'row', gap: space(3), paddingTop: space(1.5), borderTopWidth: 1, borderTopColor: c.border }, pressed && { opacity: 0.6 }]}
                >
                  <View style={{ width: 88 }}>
                    <Txt variant="small" tone="muted">{`${p.startTime}–${p.endTime}`}</Txt>
                  </View>
                  <View style={{ flex: 1 }}>
                    <Txt weight="medium">{`${p.subject} · ${p.className}`}</Txt>
                    <Txt variant="small" tone="muted" numberOfLines={2}>
                      {[p.room ? tr('Room: {{room}}', { room: p.room }) : null, p.invigilators.length ? p.invigilators.map((x) => x.fullname).join(', ') : tr('No invigilator')].filter(Boolean).join(' · ')}
                    </Txt>
                  </View>
                  <Ionicons name="create-outline" size={18} color={c.muted} />
                </Pressable>
              ))}
            </Card>
          ))}
          <Txt variant="small" tone="muted">{tr('Press and hold a paper to remove it.')}</Txt>
        </>
      ) : null}
      {editing && q.data ? <EditPaper paper={editing} all={papers} staff={q.data.staff} timetableId={id} onClose={() => setEditing(null)} onSaved={refresh} /> : null}
    </Screen>
  )
}

const toMin = (t: string) => Number(t.slice(0, 2)) * 60 + Number(t.slice(3, 5))
const fromMin = (m: number) => `${String(Math.floor(m / 60) % 24).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`
const TIME = /^([01]\d|2[0-3]):[0-5]\d$/

function EditPaper({ paper, all, staff, timetableId, onClose, onSaved }: { paper: Saved; all: Saved[]; staff: { id: string; fullname: string }[]; timetableId: string; onClose: () => void; onSaved: () => void }) {
  const c = useColors()
  const [date, setDate] = useState(paper.date)
  const [startTime, setStart] = useState(paper.startTime)
  const [endTime, setEnd] = useState(paper.endTime)
  const [room, setRoom] = useState(paper.room ?? '')
  const [picked, setPicked] = useState<string[]>(paper.invigilatorIds)
  const [search, setSearch] = useState('')
  const group = all.filter((p) => p.id !== paper.id && p.subject.toLowerCase() === paper.subject.toLowerCase() && p.date === paper.date && p.startTime === paper.startTime)
  const [withGroup, setWithGroup] = useState(group.length > 0)
  const moved = date !== paper.date || startTime !== paper.startTime
  const valid = TIME.test(startTime) && TIME.test(endTime) && endTime > startTime

  const busy = useMemo(() => {
    const m = new Map<string, string>()
    if (!valid) return m
    for (const p of all) {
      if (p.id === paper.id || p.date !== date || !(p.startTime < endTime && startTime < p.endTime)) continue
      for (const x of p.invigilatorIds) m.set(x, p.className)
    }
    return m
  }, [all, paper.id, date, startTime, endTime, valid])

  const save = useMutation({
    mutationFn: async () => api.patch(`${BASE}/${timetableId}/papers/${paper.id}`, { date, startTime, endTime, room, invigilatorIds: picked, withGroup: withGroup && moved }),
    onSuccess: () => {
      onSaved()
      onClose()
    },
  })
  const shown = staff.filter((s) => !search || s.fullname.toLowerCase().includes(search.toLowerCase()))

  return (
    <Modal visible animationType="slide" onRequestClose={onClose}>
      <SafeAreaView style={{ flex: 1, backgroundColor: c.appBg }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: space(3), padding: space(4) }}>
          <Pressable onPress={onClose} hitSlop={8} accessibilityLabel={tr('Close')}>
            <Ionicons name="close" size={24} color={c.text} />
          </Pressable>
          <Txt variant="subtitle" weight="bold" style={{ flex: 1 }} numberOfLines={1}>{`${paper.subject} · ${paper.className}`}</Txt>
        </View>
        <ScrollView contentContainerStyle={{ padding: space(4), gap: space(3), paddingTop: 0 }} keyboardShouldPersistTaps="handled">
          <DateField label={tr('Date')} value={date} onChange={setDate} />
          <View style={{ flexDirection: 'row', gap: space(2) }}>
            <View style={{ flex: 1 }}>
              <Field
                label={tr('Starts')}
                value={startTime}
                maxLength={5}
                keyboardType="numbers-and-punctuation"
                onChangeText={(v) => {
                  const len = toMin(endTime) - toMin(startTime)
                  setStart(v)
                  if (TIME.test(v) && len > 0) setEnd(fromMin(toMin(v) + len))
                }}
              />
            </View>
            <View style={{ flex: 1 }}>
              <Field label={tr('Ends')} value={endTime} maxLength={5} keyboardType="numbers-and-punctuation" onChangeText={setEnd} />
            </View>
          </View>
          <Field label={tr('Room')} value={room} onChangeText={setRoom} placeholder={paper.className} />
          {group.length > 0 && moved ? (
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: space(2) }}>
              <Switch value={withGroup} onValueChange={setWithGroup} />
              <View style={{ flex: 1 }}>
                <Txt variant="small">{tr('Move the other classes sitting {{subject}} at the same time too', { subject: paper.subject })}</Txt>
                <Txt variant="small" tone="muted">{group.map((g) => g.className).join(', ')}</Txt>
              </View>
            </View>
          ) : null}
          <Txt variant="small" weight="medium" tone="muted">{`${tr('Invigilators')}${picked.length ? ` (${picked.length})` : ''}`}</Txt>
          <TextInput
            value={search}
            onChangeText={setSearch}
            placeholder={tr('Search staff')}
            placeholderTextColor={c.muted}
            style={{ borderWidth: 1, borderColor: c.border, backgroundColor: c.card, borderRadius: radius.md, paddingHorizontal: space(3), minHeight: 42, color: c.text }}
          />
          <Card style={{ gap: 0, paddingVertical: space(1) }}>
            {shown.map((s) => {
              const on = picked.includes(s.id)
              const elsewhere = busy.get(s.id)
              return (
                <Pressable
                  key={s.id}
                  onPress={() => setPicked(on ? picked.filter((x) => x !== s.id) : [...picked, s.id])}
                  accessibilityRole="checkbox"
                  accessibilityState={{ checked: on }}
                  style={{ flexDirection: 'row', alignItems: 'center', gap: space(2), paddingVertical: space(2), opacity: elsewhere && !on ? 0.6 : 1 }}
                >
                  <Ionicons name={on ? 'checkbox' : 'square-outline'} size={20} color={on ? c.primary : c.muted} />
                  <Txt style={{ flex: 1 }}>{s.fullname}</Txt>
                  {elsewhere ? <Txt variant="small" tone="warning">{tr('In {{class}} then', { class: elsewhere })}</Txt> : null}
                </Pressable>
              )
            })}
          </Card>
          {save.error ? <Notice tone="danger" text={errorText(save.error, 'Could not save')} /> : null}
          <Button title={tr('Save')} loading={save.isPending} disabled={!valid || !date} onPress={() => save.mutate()} />
        </ScrollView>
      </SafeAreaView>
    </Modal>
  )
}
