import { useMemo, useRef, useState } from 'react'
import type { ComponentRef } from 'react'
import { Alert, Platform, ScrollView, TextInput, View } from 'react-native'
import { KeyboardAvoidingView } from 'react-native-keyboard-controller'
import { Stack, useLocalSearchParams } from 'expo-router'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { Ionicons } from '@expo/vector-icons'
import { api, errorText } from '@/core/api'
import type { APIError } from '@/core/api'
import { getCached } from '@/core/offline-cache'
import { enqueue, useOfflineQueue } from '@/core/offline-queue'
import { useAuth } from '@/core/auth'
import { shortDate } from '@/core/date-field'
import { Badge, Button, Card, Loading, Notice, Txt, useColors, useBottomSpace } from '@/core/ui'
import { fonts, radius, space } from '@/core/theme'
import { EMPTY, savedScores, sheetPath, sheetRules } from '@/features/grading/api'
import type { Gradebook, ScoreRow, Scores } from '@/features/grading/api'
import { useScoreDraft } from '@/features/grading/score-draft'

import { tr } from '@/core/i18n'
const MODE_LABEL = { MANUAL_ONLY: 'Typed scores', CBT_ONLY: '100% CBT', HYBRID: 'CBT + written' } as const
type InputRef = ComponentRef<typeof TextInput>
const NUM_KEYBOARD = Platform.OS === 'ios' ? 'numbers-and-punctuation' : 'decimal-pad'

/** One subject's score sheet for a class: CA and exam scores, totals and grades. */
export default function ScoreSheetScreen() {
  const { classId, subjectId, termId, title } = useLocalSearchParams<{ classId: string; subjectId: string; termId: string; title?: string }>()
  const c = useColors()
  // Room for the phone's buttons under the last thing (none while the keyboard is up).
  const bottomSpace = useBottomSpace(space(4))
  const qc = useQueryClient()
  const { session } = useAuth()
  const path = sheetPath(termId, classId, subjectId)
  const sheet = useQuery({
    queryKey: ['gradebook', termId, classId, subjectId],
    // Offline: the last copy on this phone.
    queryFn: () => getCached<Gradebook>(path),
    // Never reload under the teacher's typing.
    refetchOnWindowFocus: false,
    refetchOnReconnect: false,
  })
  const gb = sheet.data
  const rules = useMemo(() => sheetRules(gb), [gb])
  const saved = useMemo(() => savedScores(gb), [gb])
  const draft = useScoreDraft({ staffId: session?.user.id, termId, classId, subjectId, saved, savedAt: gb?.lastSavedAt })

  // Scores saved offline and still waiting to be sent: show those, not the older saved ones.
  const queueKey = `scores:${termId}:${classId}:${subjectId}`
  const waiting = useOfflineQueue().pending.find((p) => p.key === queueKey)
  const queued = useMemo(() => {
    if (!waiting || !saved) return null
    const next: Scores = { ...saved }
    for (const u of waiting.body as ({ studentId: string } & ScoreRow)[]) {
      const { studentId, ...row } = u
      next[studentId] = rules.merge(saved[studentId], row)
    }
    return next
  }, [waiting, saved, rules])

  // What's on screen: the teacher's edits on top of the saved scores.
  const [edits, setEdits] = useState<Scores | null>(null)
  const scores: Scores = edits ?? queued ?? saved ?? {}
  const [rowError, setRowError] = useState<Record<string, string>>({})
  const [saving, setSaving] = useState(false)
  const [syncing, setSyncing] = useState(false)
  const locked = !!gb?.lock?.locked

  // Inputs in order, so "next" on the keyboard moves along the row, then down.
  const inputs = useRef(new Map<string, InputRef | null>())
  const order = (gb?.students ?? []).flatMap((s) => rules.inputs.filter((i) => i.editable).map((i) => `${s.studentId}:${i.field}`))
  const focusNext = (key: string) => {
    const i = order.indexOf(key)
    const next = i >= 0 ? order[i + 1] : undefined
    if (next) inputs.current.get(next)?.focus()
  }

  /** Returns false when the value is refused (over the column's maximum). */
  const change = (studentId: string, name: string, field: keyof ScoreRow, value: string): boolean => {
    if (locked) return false
    const current = scores[studentId] ?? EMPTY
    if (field !== 'teacherRemark') {
      const limit = rules.fieldMax(field, current)
      if (limit !== null && Number(value) > limit) {
        setRowError((e) => ({ ...e, [studentId]: `${rules.fieldLabel(field)} is out of ${limit}. ${value} isn't allowed for ${name}.` }))
        return false
      }
    }
    setRowError((e) => (e[studentId] ? { ...e, [studentId]: '' } : e))
    const next: Scores = { ...scores, [studentId]: { ...current, [field]: field === 'teacherRemark' ? value : Math.max(0, Number(value) || 0) } }
    setEdits(next)
    draft.recordEdit(next)
    return true
  }

  const restore = () => {
    if (!draft.offer || !saved) return
    const next: Scores = { ...saved }
    for (const id of Object.keys(saved)) {
      const d = draft.offer.scores[id]
      if (d) next[id] = rules.merge(saved[id], d)
    }
    setEdits(next)
    draft.recordEdit(next)
  }

  const save = async (allowIncomplete = false) => {
    if (!gb) return
    for (const s of gb.students) {
      const row = scores[s.studentId]
      if (!row) continue
      const problem = rules.problemIn({ ...EMPTY, ...row })
      if (problem) return Alert.alert(tr('Check the scores'), `${s.fullname}: ${problem}`)
    }
    if (!allowIncomplete) {
      const incomplete = gb.students.map((s) => ({ name: s.fullname, missing: rules.missingFor(scores[s.studentId]) })).filter((s) => s.missing.length)
      if (incomplete.length) {
        const lines = incomplete.slice(0, 6).map((s) => `• ${s.name}: ${s.missing.join(', ')}`)
        if (incomplete.length > 6) lines.push(`…and ${incomplete.length - 6} more`)
        return Alert.alert(
          tr('{{length}} student{{value}} missing scores', { length: incomplete.length, value: incomplete.length === 1 ? tr('has') : tr('s have') }),
          tr('{{join}} Fill them in, or save anyway if a score really is 0.', { join: lines.join('\n') }),
          [
            { text: 'Go back', style: 'cancel' },
            { text: 'Save anyway', onPress: () => void save(true) },
          ],
        )
      }
    }
    const updates = Object.entries(scores).map(([studentId, row]) => {
      const r = rules.toUpdate({ ...EMPTY, ...row })
      return { studentId, ...r, teacherRemark: rules.compute(r).remark }
    })
    setSaving(true)
    try {
      await api.post(path, updates)
      draft.clearAfterSave()
      await qc.invalidateQueries({ queryKey: ['gradebook', termId, classId, subjectId] })
      setEdits(null)
      Alert.alert(tr('Scores saved'), tr('Totals, grades and positions are updated.'))
    } catch (e) {
      if ((e as APIError).statusCode !== 0) {
        Alert.alert(tr('Couldn\'t save the scores'), errorText(e))
        return
      }
      // No internet: keep them on this phone and send them when the connection is back.
      await enqueue({ key: queueKey, label: `${title ?? 'Scores'} (${gb.students.length} students)`, method: 'post', url: path, body: updates })
      draft.clearAfterSave()
      setEdits(null)
      Alert.alert(tr('Saved on this phone'), tr('You\'re offline. The scores will be sent to the school when you\'re back online.'))
    } finally {
      setSaving(false)
    }
  }

  const syncCbt = async () => {
    if (draft.hasUnsaved) return Alert.alert(tr('Save first'), tr('Save your scores first, then bring in the CBT scores.'))
    setSyncing(true)
    try {
      const r = await api.post(`${path}/sync-cbt`)
      await qc.invalidateQueries({ queryKey: ['gradebook', termId, classId, subjectId] })
      Alert.alert(tr('CBT scores added'), (r.data?.message as string) || tr('Test and exam scores from CBT are in the sheet.'))
    } catch (e) {
      Alert.alert(tr('Couldn\'t add CBT scores'), errorText(e, 'No CBT attempts found.'))
    } finally {
      setSyncing(false)
    }
  }

  if (sheet.isLoading) return <Loading label={tr('Loading the score sheet…')} />
  if (sheet.isError || !gb)
    return (
      <View style={{ flex: 1, backgroundColor: c.appBg, padding: space(4), gap: space(3) }}>
        <Notice tone="danger" text={errorText(sheet.error, "Couldn't load the score sheet")} />
        <Button title={tr('Try again')} variant="outline" onPress={() => void sheet.refetch()} />
      </View>
    )

  return (
    <KeyboardAvoidingView style={{ flex: 1, backgroundColor: c.appBg }} behavior="padding" automaticOffset>
      <Stack.Screen options={{ title: title || 'Score sheet' }} />
      <ScrollView contentContainerStyle={{ padding: space(4), gap: space(3), paddingBottom: space(8) }} keyboardShouldPersistTaps="handled">
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: space(2), flexWrap: 'wrap' }}>
          <Txt variant="small" tone="muted" style={{ flex: 1 }}>
            {rules.summary} = 100
          </Txt>
          <Badge label={MODE_LABEL[rules.mode]} tone="muted" />
        </View>

        {gb.lock?.status === 'PUBLISHED' ? (
          <Notice
            tone={locked ? 'warning' : 'primary'}
            text={
              locked
                ? tr('These results were published{{value}} and are locked. If something is wrong, ask the school to reopen them.', { value: gb.lock.publishedAt ? tr('on {{value}}', { value: shortDate(gb.lock.publishedAt) }) : '' })
                : tr('The school reopened these results for corrections. Make your changes and save; the school publishes again.')
            }
          />
        ) : null}

        {draft.offer && !locked ? (
          <Card style={{ borderWidth: 1, borderColor: c.primary }}>
            <View style={{ flexDirection: 'row', gap: space(2) }}>
              <Ionicons name="time-outline" size={20} color={c.primary} />
              <View style={{ flex: 1 }}>
                <Txt weight="semibold">{tr('You have unsaved scores')}</Txt>
                <Txt variant="small" tone="muted">
                  {tr('{{students}} student{{value}}, last edited {{toLocaleString}}.', { students: draft.offer.students, value: draft.offer.students === 1 ? '' : 's', toLocaleString: new Date(draft.offer.editedAt).toLocaleString() })}
                </Txt>
                {draft.offer.outOfDate ? (
                  <Txt variant="small" tone="warning">
                    {tr('Scores were saved after this, maybe on another device. Restoring replaces them with these older entries.')}
                  </Txt>
                ) : null}
              </View>
            </View>
            <View style={{ flexDirection: 'row', gap: space(2) }}>
              <Button title={tr('Discard')} variant="outline" onPress={draft.discard} style={{ flex: 1 }} />
              <Button title={tr('Restore')} onPress={restore} style={{ flex: 1 }} />
            </View>
          </Card>
        ) : null}

        {gb.departments?.length ? (
          <Txt variant="small" tone="muted">
            {tr('Only {{list}} students take this subject, so only they are listed.', { list: gb.departments.join(', ') })}
          </Txt>
        ) : null}

        {rules.usesCbt && gb.config.cbtLinks && Object.keys(gb.config.cbtLinks).length ? (
          <Txt variant="small" tone="muted">
            {tr('From CBT: {{list}}', {
              list: Object.entries(gb.config.cbtLinks)
                .map(([slot, t]) => `${rules.columns.find((col) => col.slot === slot)?.name ?? slot} ← ${t}`)
                .join(' · '),
            })}
          </Txt>
        ) : null}

        {rules.usesCbt && !locked ? (
          <Button title={tr('Bring in CBT scores')} variant="outline" loading={syncing} icon={<Ionicons name="sync" size={18} color={c.text} />} onPress={() => void syncCbt()} />
        ) : null}

        {gb.students.length === 0 ? (
          <Notice text={tr('No students are enrolled in this class.')} />
        ) : (
          gb.students.map((s, idx) => {
            const row = scores[s.studentId] ?? EMPTY
            const res = rules.compute(row)
            return (
              <Card key={s.studentId}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: space(3) }}>
                  <Txt variant="small" tone="muted" style={{ width: 22 }}>
                    {idx + 1}.
                  </Txt>
                  <View style={{ flex: 1 }}>
                    <Txt weight="semibold" numberOfLines={1}>
                      {s.fullname}
                    </Txt>
                    {s.regNumber ? (
                      <Txt variant="small" tone="muted">
                        {s.regNumber}
                      </Txt>
                    ) : null}
                  </View>
                  <View style={{ alignItems: 'flex-end' }}>
                    <Txt variant="title">{res.total}</Txt>
                    <Badge label={res.grade} tone={res.total === 0 ? 'muted' : res.grade.startsWith('A') ? 'success' : res.grade.startsWith('F') ? 'danger' : 'primary'} />
                  </View>
                </View>

                <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space(2) }}>
                  {rules.groups.map((g) => (
                    <View key={g.slot} style={{ flexGrow: g.boxes.length, flexBasis: 76 * g.boxes.length, gap: 2 }}>
                      {g.boxes.length > 1 ? (
                        <Txt variant="small" weight="semibold" numberOfLines={1} style={{ textAlign: 'center' }}>
                          {g.name} · {rules.slotTotal(row, g.slot)}/{g.maxScore}
                        </Txt>
                      ) : null}
                      <View style={{ flexDirection: 'row', gap: space(1.5) }}>
                  {g.boxes.map((inp) => {
                    const key = `${s.studentId}:${inp.field}`
                    return (
                      <View key={inp.field} style={{ flex: 1, gap: 2 }}>
                        <Txt variant="small" tone="muted" numberOfLines={1} style={{ textAlign: 'center' }}>
                          {tr(inp.label)} /{inp.max}
                        </Txt>
                        <ScoreInput
                          ref={(r) => {
                            inputs.current.set(key, r)
                          }}
                          value={row[inp.field] as number}
                          editable={inp.editable && !locked}
                          onChange={(v) => change(s.studentId, s.fullname, inp.field, v)}
                          onNext={() => focusNext(key)}
                        />
                      </View>
                    )
                  })}
                      </View>
                    </View>
                  ))}
                </View>
                {rowError[s.studentId] ? (
                  <Txt variant="small" tone="danger">
                    {rowError[s.studentId]}
                  </Txt>
                ) : null}

                <TextInput
                  value={res.remark}
                  onChangeText={(t) => change(s.studentId, s.fullname, 'teacherRemark', t)}
                  editable={!locked}
                  placeholder={tr('Remark (fills in from the grade)')}
                  placeholderTextColor={c.muted}
                  style={{ minHeight: 40, borderRadius: radius.sm, borderWidth: 1, borderColor: c.border, paddingHorizontal: space(3), color: c.text, fontFamily: fonts.regular, fontSize: 14, opacity: locked ? 0.6 : 1 }}
                />
              </Card>
            )
          })
        )}
      </ScrollView>

      {!locked && gb.students.length > 0 ? (
        <View style={{ padding: space(3), paddingBottom: bottomSpace, backgroundColor: c.card, borderTopWidth: 1, borderTopColor: c.border, gap: space(2) }}>
          {waiting && !edits ? <Notice tone="primary" text={tr('Saved on this phone. They\'ll be sent to the school when you\'re back online.')} /> : null}
          {draft.status !== 'idle' ? (
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: space(1.5) }}>
              <Ionicons name={draft.status === 'local' ? 'cloud-offline-outline' : 'cloud-done-outline'} size={14} color={c.muted} />
              <Txt variant="small" tone="muted" style={{ flex: 1 }}>
                {draft.status === 'saving'
                  ? 'Backing up your draft…'
                  : draft.status === 'local'
                    ? 'Unsaved scores are kept on this phone.'
                    : 'Draft backed up. Press Save when you’re done.'}
              </Txt>
            </View>
          ) : null}
          <Button title={tr('Save scores')} loading={saving} icon={<Ionicons name="save-outline" size={18} color={c.white} />} onPress={() => void save()} />
        </View>
      ) : null}
    </KeyboardAvoidingView>
  )
}

/** A score box: keeps what's typed (e.g. "12.") until it's a number. */
function ScoreInput({ ref, value, editable, onChange, onNext }: { ref: (r: InputRef | null) => void; value: number; editable: boolean; onChange: (v: string) => boolean; onNext: () => void }) {
  const c = useColors()
  const [text, setText] = useState<string | null>(null)
  const shown = text ?? (value ? String(value) : '')
  return (
      <TextInput
        ref={ref}
        value={shown}
        editable={editable}
        onChangeText={(t) => {
          const clean = t.replace(/[^\d.]/g, '').replace(/(\..*)\./g, '$1')
          if (onChange(clean)) setText(clean)
        }}
        onBlur={() => setText(null)}
        keyboardType={NUM_KEYBOARD}
        returnKeyType="next"
        submitBehavior="submit"
        onSubmitEditing={onNext}
        selectTextOnFocus
        placeholder="0"
        placeholderTextColor={c.muted}
        style={{
          height: 44,
          borderRadius: radius.sm,
          borderWidth: 1,
          borderColor: c.border,
          backgroundColor: editable ? c.card : c.appBg,
          textAlign: 'center',
          color: c.text,
          fontFamily: fonts.semibold,
          fontSize: 16,
        }}
      />
  )
}
