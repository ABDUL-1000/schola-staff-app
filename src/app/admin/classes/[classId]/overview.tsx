import { useState } from 'react'
import { Pressable, Switch, View } from 'react-native'
import { useLocalSearchParams } from 'expo-router'
import { Ionicons } from '@expo/vector-icons'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { api, errorText, get } from '@/core/api'
import { DateField } from '@/core/date-field'
import { Badge, Button, Card, Empty, Loading, Notice, Screen, Txt, useColors } from '@/core/ui'
import { naira } from '@/features/pay/api'
import { radius, space } from '@/core/theme'

import { tr } from '@/core/i18n'

type PaperState = 'draft' | 'submitted' | 'approved' | 'returned'
interface PaperInfo {
  id: string
  source: 'PAPER' | 'CBT'
  state: PaperState
  title: string
  by: string | null
}
interface Overview {
  term: { id: string; name: string } | null
  deadline: { examDue: string | null; testDue: string | null } | null
  subjects: {
    subjectId: string
    name: string
    teacher: { id: string; fullname: string } | null
    exam: PaperInfo | null
    test: PaperInfo | null
    practice: { count: number; last: string | null; by: string[] }
  }[]
  fees: {
    feesSet: boolean
    students: { studentId: string; fullname: string; regNumber: string | null; billed: number; paid: number; owing: number; status: string }[]
    totals: { billed: number; paid: number; owing: number; paidCount: number; owingCount: number }
  } | null
}

const STATE: Record<PaperState | 'none', { label: string; tone: 'success' | 'primary' | 'warning' | 'muted' | 'danger' }> = {
  approved: { label: 'Approved', tone: 'success' },
  submitted: { label: 'Handed in', tone: 'primary' },
  returned: { label: 'Sent back', tone: 'warning' },
  draft: { label: 'Still a draft', tone: 'muted' },
  none: { label: 'Not started', tone: 'danger' },
}
const FEE: Record<string, { label: string; tone: 'success' | 'warning' | 'danger' | 'muted' }> = {
  PAID: { label: 'Paid', tone: 'success' },
  PARTIAL: { label: 'Part paid', tone: 'warning' },
  UNPAID: { label: 'Not paid', tone: 'danger' },
  OVERDUE: { label: 'Overdue', tone: 'danger' },
  NOT_BILLED: { label: 'No bill', tone: 'muted' },
}
const fmt = (d: string | null | undefined) => (d ? new Date(d).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' }) : '')

/** School admins: one class's question papers (exam, test, practice) and school fees this term. */
export default function ClassOverviewScreen() {
  const c = useColors()
  const params = useLocalSearchParams<{ classId: string; tab?: string }>()
  const classId = params.classId
  const [tab, setTab] = useState<'questions' | 'fees'>(params.tab === 'fees' ? 'fees' : 'questions')
  const q = useQuery({
    queryKey: ['class-overview', 'staff', classId],
    queryFn: () => get<Overview>(`/staff/admin/classes/${classId}/overview`),
    enabled: !!classId,
  })
  const d = q.data

  const seg = (k: 'questions' | 'fees', label: string) => (
    <Pressable
      key={k}
      onPress={() => setTab(k)}
      accessibilityRole="tab"
      accessibilityState={{ selected: tab === k }}
      style={{ flex: 1, paddingVertical: space(2), borderRadius: radius.sm, backgroundColor: tab === k ? c.primary : 'transparent', alignItems: 'center' }}
    >
      <Txt variant="small" weight="semibold" style={{ color: tab === k ? c.white : c.text }}>
        {label}
      </Txt>
    </Pressable>
  )

  return (
    <Screen edges={['bottom']} refreshing={q.isRefetching} onRefresh={() => void q.refetch()}>
      <View style={{ flexDirection: 'row', padding: space(1), borderRadius: radius.md, borderWidth: 1, borderColor: c.border, backgroundColor: c.card }}>
        {seg('questions', tr('Question papers'))}
        {seg('fees', tr('School fees'))}
      </View>
      {q.isLoading ? <Loading /> : null}
      {q.error ? <Notice tone="danger" text={errorText(q.error, 'Could not load the class')} /> : null}
      {d && !d.term ? <Notice text={tr('Create an academic session and term first.')} /> : null}
      {d?.term ? (tab === 'questions' ? <Questions d={d} /> : <Fees d={d} />) : null}
    </Screen>
  )
}

function Questions({ d }: { d: Overview }) {
  const c = useColors()
  const [editing, setEditing] = useState(false)
  const subjects = d.subjects
  const count = (k: 'exam' | 'test', s: PaperState) => subjects.filter((x) => x[k]?.state === s).length
  const missing = (k: 'exam' | 'test') => subjects.filter((x) => !x[k] || x[k].state === 'draft' || x[k].state === 'returned').length
  const practiced = subjects.filter((x) => x.practice.count > 0).length

  return (
    <>
      <Card style={{ gap: space(2) }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: space(2) }}>
          <Ionicons name="alarm-outline" size={20} color={c.primary} />
          <Txt weight="semibold" style={{ flex: 1 }}>
            {tr('Submission deadline')}
          </Txt>
          <Pressable onPress={() => setEditing((v) => !v)} hitSlop={8} accessibilityRole="button">
            <Txt variant="small" tone="primary" weight="semibold">
              {editing ? tr('Close') : d.deadline?.examDue || d.deadline?.testDue ? tr('Change') : tr('Set deadline')}
            </Txt>
          </Pressable>
        </View>
        <Txt variant="small" tone="muted">
          {d.deadline?.testDue || d.deadline?.examDue
            ? [d.deadline.testDue ? tr('Tests: {{d}}', { d: fmt(d.deadline.testDue) }) : null, d.deadline.examDue ? tr('Exams: {{d}}', { d: fmt(d.deadline.examDue) }) : null].filter(Boolean).join(' · ')
            : tr('No deadline set for {{term}}. Set one so teachers know when papers are due.', { term: d.term?.name ?? '' })}
        </Txt>
        {editing && d.term ? <DeadlineForm termId={d.term.id} current={d.deadline} onDone={() => setEditing(false)} /> : null}
      </Card>

      <View style={{ flexDirection: 'row', gap: space(2) }}>
        {[
          { label: tr('Tests approved'), value: `${count('test', 'approved')}/${subjects.length}`, warn: missing('test') > 0 },
          { label: tr('Exams approved'), value: `${count('exam', 'approved')}/${subjects.length}`, warn: missing('exam') > 0 },
          { label: tr('Set practice'), value: `${practiced}/${subjects.length}`, warn: false },
        ].map((m) => (
          <Card key={m.label} style={{ flex: 1, gap: 2, paddingVertical: space(2.5) }}>
            <Txt variant="title" weight="bold" tone={m.warn ? 'warning' : 'default'}>
              {m.value}
            </Txt>
            <Txt variant="small" tone="muted">
              {m.label}
            </Txt>
          </Card>
        ))}
      </View>

      {!subjects.length ? <Empty title={tr('No subjects yet')} text={tr('Add the subjects this class offers.')} /> : null}
      {subjects.map((s) => (
        <Card key={s.subjectId} style={{ gap: space(2) }}>
          <View>
            <Txt weight="semibold">{s.name}</Txt>
            <Txt variant="small" tone={s.teacher ? 'muted' : 'warning'}>
              {s.teacher?.fullname ?? tr('No teacher yet')}
            </Txt>
          </View>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: space(2) }}>
            <Txt variant="small" tone="muted">
              {tr('Test')}
            </Txt>
            <Badge label={tr(STATE[s.test?.state ?? 'none'].label)} tone={STATE[s.test?.state ?? 'none'].tone} />
            <Txt variant="small" tone="muted">
              {tr('Exam')}
            </Txt>
            <Badge label={tr(STATE[s.exam?.state ?? 'none'].label)} tone={STATE[s.exam?.state ?? 'none'].tone} />
          </View>
          <Txt variant="small" tone={s.practice.count ? 'success' : 'muted'}>
            {s.practice.count
              ? tr('{{n}} practice quizzes · last {{d}}', { n: s.practice.count, d: fmt(s.practice.last) })
              : tr('No practice quizzes yet')}
          </Txt>
        </Card>
      ))}
    </>
  )
}

function DeadlineForm({ termId, current, onDone }: { termId: string; current: Overview['deadline']; onDone: () => void }) {
  const qc = useQueryClient()
  const [testDue, setTestDue] = useState(current?.testDue?.slice(0, 10) ?? '')
  const [examDue, setExamDue] = useState(current?.examDue?.slice(0, 10) ?? '')
  const [notify, setNotify] = useState(true)
  const save = useMutation({
    mutationFn: async () => (await api.put('/staff/admin/paper-deadline', { termId, testDue: testDue || null, examDue: examDue || null, notify })).data as { message: string },
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['class-overview'] })
      onDone()
    },
  })
  return (
    <View style={{ gap: space(3) }}>
      <DateField label={tr('Tests due')} value={testDue || null} onChange={setTestDue} />
      <DateField label={tr('Exams due')} value={examDue || null} onChange={setExamDue} />
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: space(2) }}>
        <Switch value={notify} onValueChange={setNotify} />
        <Txt variant="small" style={{ flex: 1 }}>
          {tr('Remind teachers whose papers are not in yet')}
        </Txt>
      </View>
      {save.error ? <Notice tone="danger" text={errorText(save.error, 'Could not save')} /> : null}
      <Button title={tr('Save deadline')} loading={save.isPending} onPress={() => save.mutate()} />
    </View>
  )
}

function Fees({ d }: { d: Overview }) {
  const [filter, setFilter] = useState<'all' | 'owing' | 'paid'>('all')
  const c = useColors()
  const fees = d.fees
  if (!fees) return null
  if (!fees.feesSet) return <Notice text={tr('School fees aren’t set for {{term}}. Set the fees for this class’s level on the school web (Finance → Fee structures), then you’ll see who has paid and who is owing here.', { term: d.term?.name ?? '' })} />
  const list = fees.students.filter((s) => (filter === 'all' ? true : filter === 'paid' ? s.status === 'PAID' : s.owing > 0))
  return (
    <>
      <View style={{ flexDirection: 'row', gap: space(2) }}>
        <Card style={{ flex: 1, gap: 2, paddingVertical: space(2.5) }}>
          <Txt weight="bold" tone="success">
            {naira(fees.totals.paid)}
          </Txt>
          <Txt variant="small" tone="muted">
            {tr('{{n}} paid in full', { n: fees.totals.paidCount })}
          </Txt>
        </Card>
        <Card style={{ flex: 1, gap: 2, paddingVertical: space(2.5) }}>
          <Txt weight="bold" tone="danger">
            {naira(fees.totals.owing)}
          </Txt>
          <Txt variant="small" tone="muted">
            {tr('{{n}} owing', { n: fees.totals.owingCount })}
          </Txt>
        </Card>
      </View>
      <View style={{ flexDirection: 'row', gap: space(2) }}>
        {(
          [
            ['all', tr('All')],
            ['owing', tr('Owing')],
            ['paid', tr('Paid')],
          ] as const
        ).map(([k, label]) => (
          <Pressable
            key={k}
            onPress={() => setFilter(k)}
            style={{ paddingHorizontal: space(3), paddingVertical: space(1.5), borderRadius: radius.pill, borderWidth: 1, borderColor: filter === k ? c.primary : c.border, backgroundColor: filter === k ? c.primary : c.card }}
          >
            <Txt variant="small" weight="medium" style={{ color: filter === k ? c.white : c.text }}>
              {label}
            </Txt>
          </Pressable>
        ))}
      </View>
      {!list.length ? <Empty title={tr('No students here')} /> : null}
      {list.map((s) => (
        <Card key={s.studentId} style={{ flexDirection: 'row', alignItems: 'center', gap: space(3) }}>
          <View style={{ flex: 1 }}>
            <Txt weight="semibold" numberOfLines={1}>
              {s.fullname}
            </Txt>
            <Txt variant="small" tone="muted">
              {`${naira(s.paid)} / ${naira(s.billed)}${s.owing > 0 ? ` · ${tr('owes {{n}}', { n: naira(s.owing) })}` : ''}`}
            </Txt>
          </View>
          <Badge label={tr(FEE[s.status]?.label ?? s.status)} tone={FEE[s.status]?.tone ?? 'muted'} />
        </Card>
      ))}
    </>
  )
}
