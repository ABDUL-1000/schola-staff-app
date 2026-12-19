import { useState } from 'react'
import { Pressable, TextInput, View } from 'react-native'
import { router } from 'expo-router'
import { Ionicons } from '@expo/vector-icons'
import { errorText } from '@/core/api'
import { SelectField } from '@/core/picker'
import { Badge, Button, Card, Empty, Loading, Notice, Screen, Txt, useColors } from '@/core/ui'
import { fonts, radius, space } from '@/core/theme'
import { useTerms } from '@/features/grading/api'
import { useProfile } from '@/features/profile/api'
import { STATUS_FILTERS, isBursar, money, statusOf, useBalances, useClassFees, useFinanceClasses } from '@/features/fees/api'

import { tr } from '@/core/i18n'
type Mode = 'class' | 'school'

/** Student fees: the form teacher's class (read only) and, for bursars, every student. */
export default function FeesScreen() {
  const profile = useProfile()
  const terms = useTerms()
  const bursar = isBursar(profile.data)
  const [mode, setMode] = useState<Mode | null>(null)
  const [termPick, setTermPick] = useState<string | null>(null)
  const termId = termPick ?? terms.current?.id ?? null

  if (profile.isLoading || terms.isLoading) return <Loading />
  const current: Mode = mode ?? (bursar ? 'school' : 'class')

  return (
    <Screen edges={['bottom']}>
      {bursar ? (
        <View style={{ flexDirection: 'row', gap: space(2) }}>
          <Segment label={tr('All students')} on={current === 'school'} onPress={() => setMode('school')} />
          <Segment label={tr('My class')} on={current === 'class'} onPress={() => setMode('class')} />
        </View>
      ) : null}
      <Card>
        <SelectField label={tr('Term')} value={termId} options={terms.options} onChange={setTermPick} placeholder={tr('Choose a term')} />
      </Card>
      {!termId ? <Notice text={tr('Your school hasn\'t set up a term yet.')} /> : current === 'school' ? <SchoolFees termId={termId} /> : <ClassFeesView termId={termId} bursar={bursar} />}
    </Screen>
  )
}

function Segment({ label, on, onPress }: { label: string; on: boolean; onPress: () => void }) {
  const c = useColors()
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="tab"
      accessibilityState={{ selected: on }}
      style={{ flex: 1, minHeight: 40, borderRadius: radius.pill, alignItems: 'center', justifyContent: 'center', backgroundColor: on ? c.primary : c.card }}
    >
      <Txt weight="semibold" style={{ color: on ? c.white : c.text }}>
        {label}
      </Txt>
    </Pressable>
  )
}

function SearchBox({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  const c = useColors()
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: space(2), backgroundColor: c.card, borderRadius: radius.md, borderWidth: 1, borderColor: c.border, paddingHorizontal: space(3) }}>
      <Ionicons name="search" size={18} color={c.muted} />
      <TextInput
        value={value}
        onChangeText={onChange}
        placeholder={tr('Search name or reg. number')}
        placeholderTextColor={c.muted}
        autoCorrect={false}
        style={{ flex: 1, minHeight: 46, color: c.text, fontFamily: fonts.regular, fontSize: 16 }}
      />
      {value ? (
        <Pressable onPress={() => onChange('')} hitSlop={10} accessibilityLabel={tr('Clear search')}>
          <Ionicons name="close-circle" size={18} color={c.muted} />
        </Pressable>
      ) : null}
    </View>
  )
}

/** One student row: name, class or reg number, balance and status. */
function StudentRow({ name, sub, owing, paid, status, onPress }: { name: string; sub: string; owing: number; paid: number; status: string; onPress: () => void }) {
  const c = useColors()
  const st = statusOf(status)
  return (
    <Card onPress={onPress}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: space(3) }}>
        <View style={{ flex: 1, gap: 2 }}>
          <Txt weight="semibold" numberOfLines={1}>
            {name}
          </Txt>
          <Txt variant="small" tone="muted" numberOfLines={1}>
            {sub}
          </Txt>
          <Txt variant="small" tone="muted">
            {tr('Paid {{value}}', { value: money(paid) })}
          </Txt>
        </View>
        <View style={{ alignItems: 'flex-end', gap: 4 }}>
          <Txt weight="semibold" tone={owing > 0 ? 'danger' : 'default'}>
            {owing > 0 ? money(owing) : '₦0'}
          </Txt>
          <Badge label={st.label} tone={st.tone} />
        </View>
        <Ionicons name="chevron-forward" size={18} color={c.muted} />
      </View>
    </Card>
  )
}

function Summary({ items }: { items: [string, string, ('danger' | 'success' | 'default')?][] }) {
  const c = useColors()
  return (
    <View style={{ flexDirection: 'row', gap: space(2) }}>
      {items.map(([label, value, tone]) => (
        <View key={label} style={{ flex: 1, backgroundColor: c.card, borderRadius: radius.md, padding: space(3), alignItems: 'center' }}>
          <Txt weight="semibold" tone={tone ?? 'default'} numberOfLines={1}>
            {value}
          </Txt>
          <Txt variant="small" tone="muted">
            {label}
          </Txt>
        </View>
      ))}
    </View>
  )
}

// ----- form teacher: my class -----

function ClassFeesView({ termId, bursar }: { termId: string; bursar: boolean }) {
  const c = useColors()
  const [classId, setClassId] = useState<string | null>(null)
  const [search, setSearch] = useState('')
  const q = useClassFees(termId, classId)
  const data = q.data

  if (q.isLoading) return <Txt tone="muted">{tr('Loading…')}</Txt>
  if (q.isError)
    return (
      <>
        <Notice tone="danger" text={errorText(q.error, "Couldn't load your class fees")} />
        <Button title={tr('Try again')} variant="outline" onPress={() => void q.refetch()} />
      </>
    )
  if (!data?.className)
    return <Empty icon={<Ionicons name="people-outline" size={36} color={c.muted} />} title={tr('You\'re not a form teacher')} text={tr('Class fee status shows here for the class you lead.')} />

  const s = search.trim().toLowerCase()
  const rows = data.students.filter((r) => !s || r.fullname.toLowerCase().includes(s) || (r.regNumber ?? '').toLowerCase().includes(s))
  const billed = data.students.reduce((a, r) => a + r.totalBilled, 0)
  const paid = data.students.reduce((a, r) => a + r.totalPaid, 0)
  const owing = data.students.reduce((a, r) => a + r.outstandingBalance, 0)
  const fullyPaid = data.students.filter((r) => r.status === 'PAID').length

  return (
    <>
      {(data.classes?.length ?? 0) > 1 ? (
        <Card>
          <SelectField label={tr('Class')} value={data.classId ?? null} onChange={setClassId} options={(data.classes ?? []).map((cl) => ({ label: cl.name, value: cl.id }))} />
        </Card>
      ) : null}
      <Txt tone="muted">
        {tr('{{className}} · {{fullyPaid}} of {{length}} fully paid', { className: data.className, fullyPaid: fullyPaid, length: data.students.length })}
      </Txt>
      <Summary
        items={[
          ['Expected', money(billed)],
          ['Paid', money(paid), 'success'],
          ['Owing', money(owing), owing > 0 ? 'danger' : 'default'],
        ]}
      />
      <SearchBox value={search} onChange={setSearch} />
      {rows.length === 0 ? (
        <Txt tone="muted">{tr('No students match.')}</Txt>
      ) : (
        rows.map((r) => (
          <StudentRow
            key={r.studentId}
            name={r.fullname}
            sub={r.regNumber ?? data.className ?? ''}
            owing={r.outstandingBalance}
            paid={r.totalPaid}
            status={r.status}
            onPress={() =>
              // Bursars get the full statement (record payments); form teachers see the class view.
              bursar
                ? router.push({ pathname: '/fees/[studentId]', params: { studentId: r.studentId, termId } })
                : router.push({ pathname: '/fees/class/[studentId]', params: { studentId: r.studentId, termId, classId: data.classId ?? '' } })
            }
          />
        ))
      )}
    </>
  )
}

// ----- bursar: every student -----

function SchoolFees({ termId }: { termId: string }) {
  const c = useColors()
  const classes = useFinanceClasses(true)
  const [classId, setClassId] = useState('')
  const [status, setStatus] = useState('')
  const [search, setSearch] = useState('')
  const [page, setPage] = useState(1)
  const q = useBalances({ termId, classId, status, search, page }, true)
  const d = q.data

  return (
    <>
      <View style={{ flexDirection: 'row', gap: space(2) }}>
        <View style={{ flex: 1 }}>
          <SelectField
            label={tr('Class')}
            value={classId}
            onChange={(v) => {
              setClassId(v)
              setPage(1)
            }}
            options={[{ label: 'All classes', value: '' }, ...(classes.data ?? []).map((cl) => ({ label: cl.name, value: cl.id }))]}
          />
        </View>
        <View style={{ flex: 1 }}>
          <SelectField
            label={tr('Status')}
            value={status}
            onChange={(v) => {
              setStatus(v)
              setPage(1)
            }}
            options={STATUS_FILTERS}
          />
        </View>
      </View>
      <SearchBox
        value={search}
        onChange={(v) => {
          setSearch(v)
          setPage(1)
        }}
      />

      {d?.summary ? (
        <>
          <Summary
            items={[
              ['Expected', money(d.summary.totalDue)],
              ['Collected', money(d.summary.totalPaid), 'success'],
              ['Owing', money(d.summary.outstanding), d.summary.outstanding > 0 ? 'danger' : 'default'],
            ]}
          />
          <Txt variant="small" tone="muted">
            {tr('{{paidCount}} paid · {{partialCount}} part paid · {{owingCount}} owing · {{noBillCount}} no bill{{value}}', { paidCount: d.summary.paidCount, partialCount: d.summary.partialCount, owingCount: d.summary.owingCount, noBillCount: d.summary.noBillCount, value: d.summary.overdueCount ? tr('· {{overdueCount}} overdue', { overdueCount: d.summary.overdueCount }) : '' })}
          </Txt>
        </>
      ) : null}

      {q.isLoading ? (
        <Txt tone="muted">{tr('Loading…')}</Txt>
      ) : q.isError ? (
        <>
          <Notice tone="danger" text={errorText(q.error, "Couldn't load student fees")} />
          <Button title={tr('Try again')} variant="outline" onPress={() => void q.refetch()} />
        </>
      ) : !d?.students.length ? (
        <Empty icon={<Ionicons name="cash-outline" size={36} color={c.muted} />} title={tr('No students match')} text={tr('Change the filters, or set up the term\'s fees on the web.')} />
      ) : (
        <>
          {d.students.map((r) => (
            <StudentRow
              key={r.studentId}
              name={r.fullname}
              sub={[r.className ?? 'No class', r.regNumber].filter(Boolean).join(' · ')}
              owing={Math.max(0, r.balance)}
              paid={r.paid}
              status={r.overdue && r.status !== 'PAID' ? 'OVERDUE' : r.status}
              onPress={() => router.push({ pathname: '/fees/[studentId]', params: { studentId: r.studentId, termId } })}
            />
          ))}
          {d.pagination.totalPages > 1 ? (
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: space(2) }}>
              <Button title={tr('Previous')} variant="outline" disabled={!d.pagination.hasPrevPage} onPress={() => setPage((p) => p - 1)} style={{ flex: 1 }} />
              <Txt tone="muted">
                {d.pagination.page} / {d.pagination.totalPages}
              </Txt>
              <Button title={tr('Next')} variant="outline" disabled={!d.pagination.hasNextPage} onPress={() => setPage((p) => p + 1)} style={{ flex: 1 }} />
            </View>
          ) : null}
        </>
      )}
    </>
  )
}
