import { useEffect, useMemo, useRef, useState } from 'react'
import type { ComponentRef } from 'react'
import { Alert, FlatList, Platform, Pressable, TextInput, View } from 'react-native'
import { KeyboardAvoidingView } from 'react-native-keyboard-controller'
import { Stack, useLocalSearchParams } from 'expo-router'
import AsyncStorage from '@react-native-async-storage/async-storage'
import { Ionicons } from '@expo/vector-icons'
import { errorText } from '@/core/api'
import { useAuth } from '@/core/auth'
import { confirm } from '@/core/confirm'
import { NoteDialog } from '@/core/note-dialog'
import { Badge, Button, Card, Loading, Notice, Txt, useColors, useBottomSpace } from '@/core/ui'
import { fonts, radius, space } from '@/core/theme'
import { SHEET_STATUS, gradeFor, useSheet, useTertiaryAction } from '@/features/tertiary/api'
import type { Sheet } from '@/features/tertiary/api'

import { tr } from '@/core/i18n'
type Edit = { ca: string; exam: string; absent: boolean }
type Edits = Record<string, Edit>
type InputRef = ComponentRef<typeof TextInput>
const NUM_KEYBOARD = Platform.OS === 'ios' ? 'numbers-and-punctuation' : 'decimal-pad'
const toStr = (n: number | null) => (n === null ? '' : String(n))

/** One course's scores for a semester: lecturers enter and submit; the exam officer approves or returns. */
export default function TertiarySheetScreen() {
  const { courseId, semesterId, title } = useLocalSearchParams<{ courseId: string; semesterId: string; title?: string }>()
  const sheet = useSheet(courseId, semesterId)
  const c = useColors()

  if (sheet.isLoading) return <Loading label={tr('Loading the score sheet…')} />
  if (sheet.isError || !sheet.data)
    return (
      <View style={{ flex: 1, backgroundColor: c.appBg, padding: space(4), gap: space(3) }}>
        <Stack.Screen options={{ title: title || 'Score sheet' }} />
        <Notice tone="danger" text={errorText(sheet.error, "Couldn't load the score sheet")} />
        <Button title={tr('Try again')} variant="outline" onPress={() => void sheet.refetch()} />
      </View>
    )
  // Remount when the sheet's status changes (e.g. after submit), so edits start from what's saved.
  return <SheetEditor key={`${sheet.data.sheet.id}-${sheet.data.sheet.status}`} data={sheet.data} />
}

function SheetEditor({ data }: { data: Sheet }) {
  const c = useColors()
  // Room for the phone's buttons under the last thing (none while the keyboard is up).
  const bottomSpace = useBottomSpace(space(4))
  const { session } = useAuth()
  const path = `/sheets/${data.course.id}/${data.semester.id}`
  const draftKey = `schola:tertiary-draft:v1:${session?.user.id ?? 'me'}:${data.course.id}:${data.semester.id}`

  const initial = useMemo<Edits>(() => Object.fromEntries(data.rows.map((r) => [r.studentId, { ca: toStr(r.ca), exam: toStr(r.exam), absent: r.absent }])), [data.rows])
  const [edits, setEdits] = useState<Edits>(initial)
  const [caMax, setCaMax] = useState(String(data.sheet.caMax))
  const [search, setSearch] = useState('')
  const [offer, setOffer] = useState<{ edits: Edits; caMax: string; at: number } | null>(null)
  const [note, setNote] = useState<null | 'return' | 'reopen'>(null)
  const ca = Number(caMax) || 0
  const examMax = 100 - ca
  const dirty = JSON.stringify(edits) !== JSON.stringify(initial) || ca !== data.sheet.caMax

  const save = useTertiaryAction<object, { saved: number }>('put', () => path)
  const submit = useTertiaryAction('post', () => `${path}/submit`)
  const decide = useTertiaryAction<{ action: 'approve' | 'return'; note?: string }>('post', () => `${path}/decide`)
  const busy = save.isPending || submit.isPending || decide.isPending

  // Unsaved scores are kept on this phone, and offered back next time.
  useEffect(() => {
    if (!data.canEdit) return
    void AsyncStorage.getItem(draftKey).then((raw) => {
      if (!raw) return
      try {
        const d = JSON.parse(raw) as { edits: Edits; caMax: string; at: number }
        if (JSON.stringify(d.edits) !== JSON.stringify(initial) || Number(d.caMax) !== data.sheet.caMax) setOffer(d)
      } catch {
        void AsyncStorage.removeItem(draftKey)
      }
    })
  }, [draftKey, data.canEdit, data.sheet.caMax, initial])
  useEffect(() => {
    if (!data.canEdit || !dirty) return
    const t = setTimeout(() => void AsyncStorage.setItem(draftKey, JSON.stringify({ edits, caMax, at: Date.now() })), 600)
    return () => clearTimeout(t)
  }, [edits, caMax, dirty, draftKey, data.canEdit])

  const invalid = (v: string, max: number) => v !== '' && (Number.isNaN(Number(v)) || Number(v) < 0 || Number(v) > max)
  const result = (e: Edit) => {
    if (e.absent) return { total: 0, ...gradeFor(data.bands, 0) }
    if (e.ca === '' && e.exam === '') return null
    const total = Math.round((Number(e.ca) || 0) + (Number(e.exam) || 0))
    return { total, ...gradeFor(data.bands, total) }
  }
  const badRow = data.rows.find((r) => invalid(edits[r.studentId].ca, ca) || invalid(edits[r.studentId].exam, examMax))
  const entered = data.rows.filter((r) => result(edits[r.studentId])).length
  const set = (id: string, patch: Partial<Edit>) => setEdits((e) => ({ ...e, [id]: { ...e[id], ...patch } }))

  const payload = () => ({
    caMax: ca,
    examMax,
    scores: data.rows.map((r) => {
      const e = edits[r.studentId]
      return { studentId: r.studentId, ca: e.ca === '' ? null : Number(e.ca), exam: e.exam === '' ? null : Number(e.exam), absent: e.absent }
    }),
  })
  const check = () => {
    if (ca < 0 || ca > 100) {
      Alert.alert(tr('Check the CA mark'), tr('CA must be out of a number between 0 and 100.'))
      return false
    }
    if (badRow) {
      Alert.alert(tr('Check the scores'), tr('{{name}}: CA can\'t be more than {{ca}} and exam can\'t be more than {{examMax}}.', { name: badRow.name, ca: ca, examMax: examMax }))
      return false
    }
    return true
  }
  const doSave = async (quiet = false) => {
    if (!check()) return false
    try {
      await save.mutateAsync(payload())
      await AsyncStorage.removeItem(draftKey)
      if (!quiet) Alert.alert(tr('Scores saved'), tr('{{entered}} of {{length}} students have scores.', { entered: entered, length: data.rows.length }))
      return true
    } catch (e) {
      Alert.alert(tr('Couldn\'t save the scores'), errorText(e))
      return false
    }
  }
  const doSubmit = async () => {
    if (!check()) return
    // Every student needs a score or "absent" before submitting (the server checks too).
    const missing = data.rows.filter((r) => !result(edits[r.studentId]))
    if (missing.length) {
      const names = missing.slice(0, 5).map((r) => `• ${r.name} (${r.matricNumber})`)
      if (missing.length > 5) names.push(`…and ${missing.length - 5} more`)
      Alert.alert(tr('{{length}} student{{value}} no score', { length: missing.length, value: missing.length === 1 ? tr('has') : tr('s have') }), ['Enter their scores, or mark them absent, before submitting:', ...names].join('\n'))
      return
    }
    const ok = await confirm(tr('Submit these scores?'), tr('The exam officer will check and approve them. You can\'t change them after submitting unless they\'re returned.'), tr('Submit'), false)
    if (!ok) return
    if (dirty && !(await doSave(true))) return
    try {
      await submit.mutateAsync({})
      Alert.alert(tr('Scores submitted'), tr('The exam officer will review them.'))
    } catch (e) {
      Alert.alert(tr('Couldn\'t submit'), errorText(e))
    }
  }
  const doDecide = async (action: 'approve' | 'return', reason?: string) => {
    try {
      await decide.mutateAsync({ action, note: reason })
      setNote(null)
      Alert.alert(action === 'approve' ? tr('Approved') : tr('Returned to the lecturer'), action === 'approve' ? tr('{{code}} scores are approved.', { code: data.course.code }) : tr('They can correct the scores and submit again.'))
    } catch (e) {
      Alert.alert(tr('Something went wrong'), errorText(e))
    }
  }

  // "Next" on the keyboard: CA → exam → next student's CA.
  const inputs = useRef(new Map<string, InputRef | null>())
  const s = search.trim().toLowerCase()
  const rows = s ? data.rows.filter((r) => r.name.toLowerCase().includes(s) || r.matricNumber.toLowerCase().includes(s)) : data.rows
  const order = rows.flatMap((r) => [`${r.studentId}:ca`, `${r.studentId}:exam`])
  const focusNext = (k: string) => inputs.current.get(order[order.indexOf(k) + 1] ?? '')?.focus()
  const st = SHEET_STATUS[data.sheet.status]

  const header = (
    <View style={{ gap: space(3), marginBottom: space(3) }}>
      <View style={{ gap: 2 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: space(2), flexWrap: 'wrap' }}>
          <Txt variant="title" style={{ flexShrink: 1 }}>
            {data.course.title}
          </Txt>
          <Badge label={st.label} tone={st.tone} />
        </View>
        <Txt variant="small" tone="muted">
          {tr('{{name}} · {{creditUnits}} units · {{value}}', { name: data.semester.name, creditUnits: data.course.creditUnits, value: data.lecturers.map((l) => `${l.name}${l.isCoordinator ? ' (coordinator)' : ''}`).join(', ') || tr('No lecturer allocated') })}
        </Txt>
      </View>

      {data.sheet.status === 'DRAFT' && data.sheet.returnNote ? <Notice text={tr('Returned by the exam officer: {{returnNote}}', { returnNote: data.sheet.returnNote })} /> : null}
      {data.sheet.status === 'SUBMITTED' && !data.canApprove ? <Notice tone="primary" text={tr('Submitted{{value}}. Waiting for the exam officer.', { value: data.sheet.submittedBy ? tr('by {{submittedBy}}', { submittedBy: data.sheet.submittedBy }) : '' })} /> : null}
      {data.sheet.status === 'APPROVED' ? <Notice tone="success" text={tr('Approved{{value}}.{{value2}}', { value: data.sheet.approvedBy ? tr('by {{approvedBy}}', { approvedBy: data.sheet.approvedBy }) : '', value2: data.semester.resultsReleased ? tr('Students can see these results.') : '' })} /> : null}
      {data.canEdit && !data.canSubmit && data.sheet.status === 'DRAFT' ? <Txt variant="small" tone="muted">{tr('The course coordinator submits these scores to the exam officer.')}</Txt> : null}

      {offer ? (
        <Card style={{ borderWidth: 1, borderColor: c.primary }}>
          <View style={{ flexDirection: 'row', gap: space(2) }}>
            <Ionicons name="time-outline" size={20} color={c.primary} />
            <View style={{ flex: 1 }}>
              <Txt weight="semibold">{tr('You have unsaved scores')}</Txt>
              <Txt variant="small" tone="muted">
                {tr('Last edited {{toLocaleString}} on this phone.', { toLocaleString: new Date(offer.at).toLocaleString() })}
              </Txt>
            </View>
          </View>
          <View style={{ flexDirection: 'row', gap: space(2) }}>
            <Button
              title={tr('Discard')}
              variant="outline"
              style={{ flex: 1 }}
              onPress={() => {
                setOffer(null)
                void AsyncStorage.removeItem(draftKey)
              }}
            />
            <Button
              title={tr('Restore')}
              style={{ flex: 1 }}
              onPress={() => {
                // Only students still on the sheet.
                setEdits((cur) => Object.fromEntries(Object.keys(cur).map((id) => [id, offer.edits[id] ?? cur[id]])))
                setCaMax(offer.caMax)
                setOffer(null)
              }}
            />
          </View>
        </Card>
      ) : null}

      <Card style={{ flexDirection: 'row', alignItems: 'center', gap: space(3) }}>
        <Txt>{tr('CA out of')}</Txt>
        <TextInput
          value={caMax}
          onChangeText={(t) => setCaMax(t.replace(/[^\d]/g, '').slice(0, 3))}
          editable={data.canEdit}
          keyboardType="number-pad"
          selectTextOnFocus
          style={{ width: 56, height: 40, borderRadius: radius.sm, borderWidth: 1, borderColor: ca > 100 ? c.danger : c.border, textAlign: 'center', color: c.text, fontFamily: fonts.semibold, fontSize: 16, backgroundColor: data.canEdit ? c.card : c.appBg }}
        />
        <Txt tone="muted" style={{ flex: 1 }}>
          {tr('Exam out of {{max}}', { max: Math.max(0, examMax) })}
        </Txt>
        <Txt variant="small" tone="muted">
          {entered}/{data.rows.length}
        </Txt>
      </Card>

      {data.rows.length > 8 ? (
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: space(2), backgroundColor: c.card, borderRadius: radius.md, borderWidth: 1, borderColor: c.border, paddingHorizontal: space(3) }}>
          <Ionicons name="search" size={18} color={c.muted} />
          <TextInput
            value={search}
            onChangeText={setSearch}
            placeholder={tr('Find a student or matric no.')}
            placeholderTextColor={c.muted}
            autoCorrect={false}
            style={{ flex: 1, minHeight: 46, color: c.text, fontFamily: fonts.regular, fontSize: 16 }}
          />
        </View>
      ) : null}
    </View>
  )

  return (
    <KeyboardAvoidingView style={{ flex: 1, backgroundColor: c.appBg }} behavior="padding" automaticOffset>
      <Stack.Screen options={{ title: data.course.code }} />
      <FlatList
        data={rows}
        keyExtractor={(r) => r.studentId}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={{ padding: space(4), paddingBottom: space(8) }}
        ItemSeparatorComponent={() => <View style={{ height: space(3) }} />}
        ListHeaderComponent={header}
        ListEmptyComponent={<Notice text={data.rows.length ? tr('No student matches.') : tr('No students yet. Students appear here once their course registration is approved.')} />}
        renderItem={({ item: r, index }) => {
          const e = edits[r.studentId]
          const res = result(e)
          return (
            <Card>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: space(3) }}>
                <Txt variant="small" tone="muted" style={{ width: 26 }}>
                  {data.rows.indexOf(r) + 1 || index + 1}.
                </Txt>
                <View style={{ flex: 1 }}>
                  <Txt weight="semibold" numberOfLines={1}>
                    {r.name}
                  </Txt>
                  <Txt variant="small" tone="muted" numberOfLines={1}>
                    {r.matricNumber}
                    {r.isCarryover ? ' · carry-over' : ''}
                  </Txt>
                </View>
                <View style={{ alignItems: 'flex-end', minWidth: 44 }}>
                  <Txt variant="title">{res ? res.total : '—'}</Txt>
                  {res ? <Badge label={res.grade} tone={res.fail ? 'danger' : 'success'} /> : null}
                </View>
              </View>
              <View style={{ flexDirection: 'row', gap: space(2), alignItems: 'flex-end' }}>
                <ScoreBox
                  label={tr('CA /{{ca}}', { ca: ca })}
                  value={e.ca}
                  bad={invalid(e.ca, ca)}
                  editable={data.canEdit && !e.absent}
                  inputRef={(x) => inputs.current.set(`${r.studentId}:ca`, x)}
                  onChange={(v) => set(r.studentId, { ca: v })}
                  onNext={() => focusNext(`${r.studentId}:ca`)}
                />
                <ScoreBox
                  label={tr('Exam /{{max}}', { max: Math.max(0, examMax) })}
                  value={e.exam}
                  bad={invalid(e.exam, examMax)}
                  editable={data.canEdit && !e.absent}
                  inputRef={(x) => inputs.current.set(`${r.studentId}:exam`, x)}
                  onChange={(v) => set(r.studentId, { exam: v })}
                  onNext={() => focusNext(`${r.studentId}:exam`)}
                />
                <Pressable
                  disabled={!data.canEdit}
                  onPress={() => set(r.studentId, { absent: !e.absent })}
                  accessibilityRole="checkbox"
                  accessibilityState={{ checked: e.absent, disabled: !data.canEdit }}
                  accessibilityLabel={tr('{{name}} absent', { name: r.name })}
                  style={{ height: 44, paddingHorizontal: space(3), borderRadius: radius.sm, borderWidth: 1, borderColor: e.absent ? c.danger : c.border, backgroundColor: e.absent ? c.dangerSoft : c.card, flexDirection: 'row', alignItems: 'center', gap: 4, opacity: data.canEdit ? 1 : 0.6 }}
                >
                  <Ionicons name={e.absent ? 'checkbox' : 'square-outline'} size={16} color={e.absent ? c.danger : c.muted} />
                  <Txt variant="small" tone={e.absent ? 'danger' : 'muted'}>
                    {tr('Absent')}
                  </Txt>
                </Pressable>
              </View>
              {invalid(e.ca, ca) || invalid(e.exam, examMax) ? (
                <Txt variant="small" tone="danger">
                  {tr('CA is out of {{ca}} and exam is out of {{examMax}}.', { ca: ca, examMax: examMax })}
                </Txt>
              ) : null}
            </Card>
          )
        }}
      />

      {data.canEdit || data.canSubmit || data.canApprove || data.canReopen ? (
        <View style={{ padding: space(3), paddingBottom: bottomSpace, backgroundColor: c.card, borderTopWidth: 1, borderTopColor: c.border, gap: space(2) }}>
          {data.canEdit && dirty ? (
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: space(1.5) }}>
              <Ionicons name="phone-portrait-outline" size={14} color={c.muted} />
              <Txt variant="small" tone="muted" style={{ flex: 1 }}>
                {tr('Unsaved scores are kept on this phone. Press Save when you’re done.')}
              </Txt>
            </View>
          ) : null}
          <View style={{ flexDirection: 'row', gap: space(2) }}>
            {data.canEdit ? (
              <Button title={tr('Save')} variant={data.canSubmit ? 'outline' : 'primary'} loading={save.isPending} disabled={busy || !dirty} onPress={() => void doSave()} style={{ flex: 1 }} />
            ) : null}
            {data.canSubmit ? <Button title={tr('Submit')} loading={submit.isPending} disabled={busy || !data.rows.length} onPress={() => void doSubmit()} style={{ flex: 1 }} /> : null}
            {data.canApprove ? (
              <>
                <Button title={tr('Return')} variant="outline" disabled={busy} onPress={() => setNote('return')} style={{ flex: 1 }} />
                <Button title={tr('Approve')} loading={decide.isPending} disabled={busy} onPress={() => void doDecide('approve')} style={{ flex: 1 }} />
              </>
            ) : null}
            {data.canReopen ? <Button title={tr('Reopen for correction')} variant="outline" disabled={busy} onPress={() => setNote('reopen')} style={{ flex: 1 }} /> : null}
          </View>
        </View>
      ) : null}

      <NoteDialog
        open={note !== null}
        title={note === 'reopen' ? tr('Reopen approved results?') : tr('Return to the lecturer')}
        message={note === 'reopen' ? tr('They go back to the lecturer for correction. Students keep seeing released results until they’re approved again.') : tr('Say what needs to change.')}
        placeholder={note === 'reopen' ? tr('Reason') : tr('What needs to change')}
        confirmText={note === 'reopen' ? tr('Reopen') : tr('Return')}
        loading={decide.isPending}
        onClose={() => setNote(null)}
        onSubmit={(t) => void doDecide('return', t)}
      />
    </KeyboardAvoidingView>
  )
}

function ScoreBox({ label, value, bad, editable, inputRef, onChange, onNext }: { label: string; value: string; bad: boolean; editable: boolean; inputRef: (r: InputRef | null) => void; onChange: (v: string) => void; onNext: () => void }) {
  const c = useColors()
  return (
    <View style={{ flex: 1, gap: 2 }}>
      <Txt variant="small" tone="muted" style={{ textAlign: 'center' }}>
        {label}
      </Txt>
      <TextInput
        ref={inputRef}
        value={value}
        editable={editable}
        onChangeText={(t) => onChange(t.replace(/[^\d.]/g, '').replace(/(\..*)\./g, '$1'))}
        keyboardType={NUM_KEYBOARD}
        returnKeyType="next"
        submitBehavior="submit"
        onSubmitEditing={onNext}
        selectTextOnFocus
        placeholder="—"
        placeholderTextColor={c.muted}
        style={{ height: 44, borderRadius: radius.sm, borderWidth: 1, borderColor: bad ? c.danger : c.border, backgroundColor: editable ? c.card : c.appBg, textAlign: 'center', color: c.text, fontFamily: fonts.semibold, fontSize: 16 }}
      />
    </View>
  )
}
