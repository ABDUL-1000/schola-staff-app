import { useState } from 'react'
import { Alert, TextInput, View } from 'react-native'
import { router, useLocalSearchParams } from 'expo-router'
import * as DocumentPicker from 'expo-document-picker'
import { File } from 'expo-file-system'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import * as XLSX from 'xlsx'
import { Ionicons } from '@expo/vector-icons'
import { errorText } from '@/core/api'
import { Badge, Button, Card, Loading, Notice, Screen, Txt, useColors } from '@/core/ui'
import { radius, space } from '@/core/theme'
import { Chips } from '@/features/teach/ui'
import { rtlStyle } from '@/core/rtl'
import { checkRow, headerKey, importStudents, markDuplicates, useImportSetup, type ImportResult, type Row, type RowData } from '@/features/form-class/api'

import { tr } from '@/core/i18n'
type Way = 'Type or paste' | 'Excel or CSV file'
const MAX_ROWS = 500

const GENDER = /^(m|male|boy|f|female|girl)$/i

/** One student per line: "First Last, Male" or "First Middle Last, F, 08031234567". Tabs from Excel work too. */
function parsePaste(text: string): Row[] {
  const lines = text.split(/\r?\n/).map((l) => l.trim()).filter(Boolean)
  if (!lines.length) return []
  // A pasted Excel block with a heading row: use the headings.
  const cells0 = lines[0].split('\t')
  if (cells0.length > 1 && cells0.some((h) => headerKey(h))) {
    const keys = cells0.map((h) => headerKey(h))
    return lines.slice(1).map((l, i) => {
      const data: RowData = {}
      l.split('\t').forEach((v, j) => {
        const k = keys[j]
        if (k) data[k] = v.trim()
      })
      return { line: i + 2, data, errors: checkRow(data) }
    })
  }
  return lines.map((l, i) => {
    const parts = l.split(/\t|,/).map((p) => p.trim()).filter(Boolean)
    const names = (parts.shift() ?? '').split(/\s+/).filter(Boolean)
    const data: RowData = {}
    if (names.length === 1) data.firstName = names[0]
    else if (names.length >= 2) {
      data.firstName = names[0]
      data.lastName = names[names.length - 1]
      if (names.length > 2) data.middleName = names.slice(1, -1).join(' ')
    }
    for (const p of parts) {
      if (!data.gender && GENDER.test(p)) data.gender = p
      else if (!data.guardianPhone && /^\+?[\d\s-]{7,}$/.test(p)) data.guardianPhone = p.replace(/\s+/g, '')
      else if (!data.guardianEmail && p.includes('@')) data.guardianEmail = p
      else if (!data.regNumber) data.regNumber = p
    }
    return { line: i + 1, data, errors: checkRow(data) }
  })
}

function parseSheet(bytes: ArrayBuffer): Row[] {
  const wb = XLSX.read(new Uint8Array(bytes), { type: 'array' })
  const ws = wb.Sheets[wb.SheetNames[0]]
  if (!ws) return []
  const json = XLSX.utils.sheet_to_json<Record<string, unknown>>(ws, { defval: '', raw: false })
  const rows: Row[] = []
  json.forEach((obj, i) => {
    const data: RowData = {}
    for (const [k, v] of Object.entries(obj)) {
      const key = headerKey(k)
      if (key) data[key] = String(v ?? '').trim()
    }
    if (!Object.values(data).some(Boolean)) return
    rows.push({ line: i + 2, data, errors: checkRow(data) })
  })
  return rows
}

const nameOf = (d: RowData) => [d.firstName, d.middleName, d.lastName].filter(Boolean).join(' ') || '(no name)'

/** Add many students to the form teacher's class from a typed list or an Excel/CSV file. */
export default function ImportStudentsScreen() {
  const { classId } = useLocalSearchParams<{ classId: string }>()
  const c = useColors()
  const qc = useQueryClient()
  const setup = useImportSetup(classId)
  const [way, setWay] = useState<Way>('Type or paste')
  const [text, setText] = useState('')
  const [rows, setRows] = useState<Row[]>([])
  const [fileName, setFileName] = useState('')
  const [reading, setReading] = useState(false)
  const [result, setResult] = useState<ImportResult | null>(null)

  const good = rows.filter((r) => !r.errors.length)
  const bad = rows.filter((r) => r.errors.length)

  const show = (parsed: Row[], from: string) => {
    if (!parsed.length) return Alert.alert(tr('No students found'), from === 'file' ? tr('Use the headings firstName, lastName, gender (and the others you need) in the first row.') : tr('Type one student per line, like: Chinedu Okeke, Male'))
    if (parsed.length > MAX_ROWS) return Alert.alert(tr('Too many rows'), tr('Add up to {{MAX_ROWS}} students at a time.', { MAX_ROWS: MAX_ROWS }))
    setResult(null)
    setRows(markDuplicates(parsed))
  }

  const pickFile = async () => {
    const res = await DocumentPicker.getDocumentAsync({
      type: ['application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', 'application/vnd.ms-excel', 'text/csv', 'text/comma-separated-values', 'application/csv', 'text/plain'],
      copyToCacheDirectory: true,
    })
    if (res.canceled || !res.assets[0]) return
    const a = res.assets[0]
    if (!/\.(xlsx|xls|csv)$/i.test(a.name)) return Alert.alert(tr('Wrong file'), tr('Choose an Excel (.xlsx, .xls) or CSV file.'))
    if (a.size && a.size > 5 * 1024 * 1024) return Alert.alert(tr('File too big'), tr('Choose a file under 5MB.'))
    setReading(true)
    try {
      const bytes = await new File(a.uri).arrayBuffer()
      setFileName(a.name)
      show(parseSheet(bytes), 'file')
    } catch (e) {
      Alert.alert(tr('Could not read the file'), errorText(e, 'Try saving it again as .xlsx'))
    } finally {
      setReading(false)
    }
  }

  const send = useMutation({
    mutationFn: () => importStudents(classId, good.map((r) => r.data)),
    onSuccess: (res) => {
      void qc.invalidateQueries({ queryKey: ['form-class', classId] })
      setResult(res)
      // Keep only the rows the server refused, with its reasons, so they can be fixed and sent again.
      const sent = good
      const refused = new Map((res.errors ?? []).map((e) => [e.row, e.error]))
      setRows(
        sent
          .map((r, i) => {
            const why = refused.get(i + 1)
            return why ? { ...r, errors: [why] } : null
          })
          .filter((r): r is Row => !!r)
          .concat(bad),
      )
      if (!res.errors?.length) {
        setText('')
        setFileName('')
      }
    },
    onError: (e) => Alert.alert(tr('Could not add the students'), errorText(e)),
  })

  if (setup.isLoading) return <Screen edges={[]}><Loading /></Screen>
  if (setup.error) return <Screen edges={[]}><Notice tone="danger" text={errorText(setup.error, 'Could not open this class')} /></Screen>
  if (!setup.data?.regFormat.saved) {
    return (
      <Screen edges={[]}>
        <Notice text={tr('Your school has not set how reg. numbers look yet. Ask an admin to set it (Settings → Reg. numbers on the school website), then you can add many students at once.')} />
        <Button title={tr('Add one student instead')} variant="outline" onPress={() => router.replace(`/form-class/${classId}/add`)} />
      </Screen>
    )
  }

  return (
    <Screen edges={[]}>
      {result ? (
        <Notice
          tone={result.failedCount ? 'warning' : 'success'}
          text={tr('{{importedCount}} student{{value}} added.{{value2}} Their sign-in details are on each student\'s page on the school website.', { importedCount: result.importedCount, value: result.importedCount === 1 ? '' : 's', value2: result.failedCount ? tr('{{failedCount}} could not be added; see why below.', { failedCount: result.failedCount }) : '' })}
        />
      ) : null}

      <Card style={{ gap: space(2) }}>
        <Txt variant="small" tone="muted">
          {tr('New reg. numbers look like')}{' '}<Txt variant="small" weight="semibold">{setup.data.regFormat.example}</Txt>. {"Type a student's existing number to keep it."}
        </Txt>
        <Chips options={['Type or paste', 'Excel or CSV file'] as Way[]} value={way} onChange={setWay} wrap />
      </Card>

      {way === 'Type or paste' ? (
        <Card style={{ gap: space(2) }}>
          <Txt weight="semibold">{tr('One student per line')}</Txt>
          <Txt variant="small" tone="muted">{"Name, gender, then the parent's phone if you have it. You can also paste rows copied from Excel with a heading row."}</Txt>
          <TextInput
            value={text}
            onChangeText={setText}
            multiline
            placeholder={tr('Chinedu Emeka Okeke, Male, 08031234567 Aisha Bello, F')}
            placeholderTextColor={c.muted}
            autoCapitalize="words"
            autoCorrect={false}
            textAlignVertical="top"
            accessibilityLabel={tr('Students, one per line')}
            style={[{ minHeight: 160, borderWidth: 1, borderColor: c.border, borderRadius: radius.md, backgroundColor: c.card, color: c.text, padding: space(3), fontSize: 15 }, rtlStyle(text)]}
          />
          <Button title={tr('Check the list')} variant="outline" disabled={!text.trim()} onPress={() => show(parsePaste(text), 'paste')} />
        </Card>
      ) : (
        <Card style={{ gap: space(2) }}>
          <Txt weight="semibold">{tr('Excel or CSV file')}</Txt>
          <Txt variant="small" tone="muted">
            {tr('First row headings: firstName, lastName, gender, and if you have them middleName, regNumber, dateOfBirth (2012-04-15), guardianName, guardianPhone, guardianEmail. "Surname", "Sex" and "DOB" work too.')}
          </Txt>
          <Button title={fileName ? tr('Choose another file') : tr('Choose file')} variant="outline" loading={reading} icon={<Ionicons name="document-attach-outline" size={18} color={c.primary} />} onPress={() => void pickFile()} />
          {fileName ? <Txt variant="small" tone="muted" numberOfLines={1}>{fileName}</Txt> : null}
        </Card>
      )}

      {rows.length ? (
        <>
          <View style={{ flexDirection: 'row', gap: space(2), flexWrap: 'wrap' }}>
            <Badge label={tr('{{length}} ready', { length: good.length })} tone="success" />
            {bad.length ? <Badge label={tr('{{length}} need fixing', { length: bad.length })} tone="danger" /> : null}
          </View>
          {bad.length ? <Notice text={tr('Rows that need fixing are left out. Correct them in your list or file and check again.')} /> : null}
          {rows.map((r, i) => (
            <Card key={`${r.line}-${i}`} style={{ gap: space(1), borderColor: r.errors.length ? c.danger : undefined }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: space(2) }}>
                <Ionicons name={r.errors.length ? 'alert-circle' : 'checkmark-circle'} size={18} color={r.errors.length ? c.danger : c.success} />
                <Txt weight="semibold" style={{ flex: 1 }} numberOfLines={1}>{nameOf(r.data)}</Txt>
                <Txt variant="small" tone="muted">{tr('Row {{line}}', { line: r.line })}</Txt>
              </View>
              <Txt variant="small" tone="muted">
                {[r.data.gender, r.data.regNumber, r.data.dateOfBirth, r.data.guardianPhone].filter(Boolean).join(' · ') || ' '}
              </Txt>
              {r.errors.map((e) => (
                <Txt key={e} variant="small" style={{ color: c.danger }}>{e}</Txt>
              ))}
            </Card>
          ))}
          <Button
            title={tr('Add {{length}} student{{value}}', { length: good.length, value: good.length === 1 ? '' : 's' })}
            disabled={!good.length}
            loading={send.isPending}
            onPress={() => send.mutate()}
          />
        </>
      ) : null}

      {result && !rows.length ? <Button title={tr('Back to the class')} variant="ghost" onPress={() => router.back()} /> : null}
    </Screen>
  )
}
