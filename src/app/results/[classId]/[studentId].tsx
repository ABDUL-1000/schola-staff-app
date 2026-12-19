import { useState } from 'react'
import { Alert, Pressable, ScrollView, TextInput, View } from 'react-native'
import { KeyboardAvoidingView } from 'react-native-keyboard-controller'
import { Stack, useLocalSearchParams } from 'expo-router'
import { useQueryClient } from '@tanstack/react-query'
import { Ionicons } from '@expo/vector-icons'
import { api, errorText } from '@/core/api'
import { sharePdf } from '@/core/pdf'
import { Badge, Button, Card, Loading, Notice, Txt, useColors, useBottomSpace } from '@/core/ui'
import { fonts, radius, space } from '@/core/theme'
import { DEFAULT_AFFECTIVE, DEFAULT_PSYCHOMOTOR, RATING_LABEL, isLocked, num, ordinal, reportCardHtml, useReportCard, useReportSheets } from '@/features/results/api'
import { rtlStyle } from '@/core/rtl'
import type { Ratings } from '@/features/results/api'

import { tr } from '@/core/i18n'
/** One student's report card, with the form teacher's conduct ratings and remark. */
export default function StudentResultScreen() {
  const { classId, studentId, termId, sheetId, title } = useLocalSearchParams<{ classId: string; studentId: string; termId: string; sheetId: string; title?: string }>()
  const c = useColors()
  // Room for the phone's buttons under the last thing (none while the keyboard is up).
  const bottomSpace = useBottomSpace(space(10))
  const qc = useQueryClient()
  const card = useReportCard(classId, studentId, termId)
  const sheets = useReportSheets(termId, classId)
  const sheet = sheets.data?.find((s) => s.id === sheetId) ?? null

  // The teacher's changes; until they edit, the saved values (or sensible starting ratings) show.
  const [affective, setAffective] = useState<Ratings | null>(null)
  const [psychomotor, setPsychomotor] = useState<Ratings | null>(null)
  const [remark, setRemark] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)
  const [sharing, setSharing] = useState(false)

  if (card.isLoading || sheets.isLoading) return <Loading label={tr('Loading the report card…')} />

  const rc = card.data
  const locked = isLocked(sheet)
  const aff = affective ?? sheet?.affectiveDomain ?? DEFAULT_AFFECTIVE
  const psy = psychomotor ?? sheet?.psychomotorDomain ?? DEFAULT_PSYCHOMOTOR
  const rem = remark ?? sheet?.formTeacherRemark ?? ''
  const dirty = affective !== null || psychomotor !== null || remark !== null

  const save = async () => {
    if (!sheet) return
    setSaving(true)
    try {
      await api.put(`/staff/grading/report-sheets/${sheet.id}/domains`, { affectiveDomain: aff, psychomotorDomain: psy, formTeacherRemark: rem.trim() })
      await Promise.all([qc.invalidateQueries({ queryKey: ['report-sheets', termId, classId] }), qc.invalidateQueries({ queryKey: ['report-card', classId, studentId] })])
      setAffective(null)
      setPsychomotor(null)
      setRemark(null)
      Alert.alert(tr('Saved'), tr('Ratings and remark are on the report card.'))
    } catch (e) {
      Alert.alert(tr('Couldn\'t save'), errorText(e))
    } finally {
      setSaving(false)
    }
  }

  const share = async () => {
    if (!rc) return
    setSharing(true)
    await sharePdf(reportCardHtml(rc), `${rc.student.fullname} report card`)
    setSharing(false)
  }

  const rs = rc?.reportSheet
  return (
    <KeyboardAvoidingView style={{ flex: 1, backgroundColor: c.appBg }} behavior="padding" automaticOffset>
      <Stack.Screen options={{ title: title || 'Report card' }} />
      <ScrollView contentContainerStyle={{ padding: space(4), gap: space(3), paddingBottom: bottomSpace }} keyboardShouldPersistTaps="handled">
        {card.isError ? <Notice tone="danger" text={errorText(card.error, "Couldn't load the report card")} /> : null}

        {rc ? (
          <>
            <Card>
              <Txt variant="small" tone="muted">
                {rc.term.name} {rc.term.sessionName ?? ''}
              </Txt>
              <View style={{ flexDirection: 'row', gap: space(2) }}>
                <Stat label={tr('Position')} value={`${rs?.classPositionFormatted ?? ordinal(rs?.classPosition ?? sheet?.classPosition)}${rs?.totalStudentsInClass ? ` / ${rs.totalStudentsInClass}` : ''}`} />
                <Stat label={tr('Average')} value={`${num(rs?.overallPercentage ?? sheet?.overallPercentage) ?? '–'}%`} />
                <Stat label={tr('Grade')} value={rs?.overallGrade ?? sheet?.overallGrade ?? '–'} />
              </View>
            </Card>

            <Card>
              <Txt weight="semibold">{tr('Subjects')}</Txt>
              {rc.subjects.length === 0 ? (
                <Txt tone="muted">{tr('No subject results yet.')}</Txt>
              ) : (
                rc.subjects.map((s, i) => (
                  <View key={i} style={{ flexDirection: 'row', alignItems: 'center', gap: space(2), paddingVertical: space(1.5), borderTopWidth: i ? 1 : 0, borderTopColor: c.border }}>
                    <View style={{ flex: 1 }}>
                      <Txt weight="medium">{s.subjectName}</Txt>
                      <Txt variant="small" tone="muted">
                        {tr('CA {{value}} · Exam {{value2}}{{value3}}', { value: num(s.caTotal) ?? 0, value2: num(s.examTotal) ?? 0, value3: s.subjectPositionFormatted ? ` · ${s.subjectPositionFormatted}` : '' })}
                      </Txt>
                    </View>
                    <Txt weight="semibold">{num(s.totalScore) ?? 0}</Txt>
                    <Badge label={s.grade || '–'} tone={s.grade?.startsWith('A') ? 'success' : s.grade?.startsWith('F') ? 'danger' : 'primary'} />
                  </View>
                ))
              )}
            </Card>

            <Button title={tr('Share report card (PDF)')} variant="outline" loading={sharing} icon={<Ionicons name="share-outline" size={18} color={c.text} />} onPress={() => void share()} />
          </>
        ) : null}

        {!sheet ? (
          <Notice text={tr('The school hasn\'t compiled this student\'s report sheet yet, so ratings and remarks can\'t be added.')} />
        ) : (
          <>
            {locked ? <Notice text={tr('These results are published and locked. Ask the school to reopen them to make changes.')} /> : null}
            <RatingCard title={tr('Conduct (affective)')} hint={tr('Character and behaviour, 1 (very poor) to 5 (excellent).')} ratings={aff} locked={locked} onChange={setAffective} />
            <RatingCard title={tr('Skills (psychomotor)')} hint={tr('Physical and practical skills, 1 to 5.')} ratings={psy} locked={locked} onChange={setPsychomotor} />
            <Card>
              <Txt weight="semibold">{tr('Your remark as form teacher')}</Txt>
              <TextInput
                value={rem}
                onChangeText={setRemark}
                editable={!locked}
                multiline
                placeholder={tr('e.g. A disciplined, hardworking student who leads well.')}
                placeholderTextColor={c.muted}
                style={[{ minHeight: 90, borderRadius: radius.md, borderWidth: 1, borderColor: c.border, padding: space(3), color: c.text, fontFamily: fonts.regular, fontSize: 15, textAlignVertical: 'top' }, rtlStyle(rem)]}
              />
            </Card>
            {!locked ? <Button title={tr('Save ratings and remark')} loading={saving} disabled={!dirty && !!sheet.affectiveDomain} onPress={() => void save()} /> : null}
          </>
        )}
      </ScrollView>
    </KeyboardAvoidingView>
  )
}

function Stat({ label, value }: { label: string; value: string }) {
  const c = useColors()
  return (
    <View style={{ flex: 1, alignItems: 'center', backgroundColor: c.primarySoft, borderRadius: radius.md, paddingVertical: space(2.5) }}>
      <Txt variant="title" tone="primary">
        {value}
      </Txt>
      <Txt variant="small" tone="muted">
        {label}
      </Txt>
    </View>
  )
}

/** Each trait with 1–5 buttons. */
function RatingCard({ title, hint, ratings, locked, onChange }: { title: string; hint: string; ratings: Ratings; locked: boolean; onChange: (r: Ratings) => void }) {
  const c = useColors()
  return (
    <Card>
      <Txt weight="semibold">{title}</Txt>
      <Txt variant="small" tone="muted">
        {hint}
      </Txt>
      {Object.entries(ratings).map(([trait, value]) => (
        <View key={trait} style={{ gap: space(1.5), paddingTop: space(1.5) }}>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
            <Txt weight="medium">{trait}</Txt>
            <Txt variant="small" tone="muted">
              {RATING_LABEL[value] ?? ''}
            </Txt>
          </View>
          <View style={{ flexDirection: 'row', gap: space(1.5) }}>
            {[1, 2, 3, 4, 5].map((n) => {
              const on = n === value
              return (
                <Pressable
                  key={n}
                  disabled={locked}
                  onPress={() => onChange({ ...ratings, [trait]: n })}
                  accessibilityRole="button"
                  accessibilityLabel={`${trait}: ${n}, ${RATING_LABEL[n]}`}
                  accessibilityState={{ selected: on }}
                  style={{ flex: 1, height: 38, borderRadius: radius.sm, alignItems: 'center', justifyContent: 'center', backgroundColor: on ? c.primary : c.appBg, opacity: locked && !on ? 0.5 : 1 }}
                >
                  <Txt weight="semibold" style={{ color: on ? c.white : c.text }}>
                    {n}
                  </Txt>
                </Pressable>
              )
            })}
          </View>
        </View>
      ))}
    </Card>
  )
}
