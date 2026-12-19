import { useMemo, useState } from 'react'
import { Alert, Pressable, TextInput, View } from 'react-native'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { Ionicons } from '@expo/vector-icons'
import { api, errorText, get } from '@/core/api'
import { confirm } from '@/core/confirm'
import { shortDate } from '@/core/date-field'
import { SelectField } from '@/core/picker'
import { Badge, Button, Card, Empty, Field, Notice, Screen, Txt, useColors } from '@/core/ui'
import { fonts, radius, space } from '@/core/theme'
import { useAuth } from '@/core/auth'
import { rtlStyle } from '@/core/rtl'
import { useStaffClasses } from '@/features/grading/api'

import { tr } from '@/core/i18n'
interface Announcement {
  id: string
  title: string
  content: string
  target: string
  createdAt: string
  createdBy?: string | null
}

/** School announcements, and posting to the school or a class. */
export default function AnnouncementsScreen() {
  const c = useColors()
  const qc = useQueryClient()
  const { session } = useAuth()
  const q = useQuery({ queryKey: ['announcements'], queryFn: () => get<Announcement[] | { announcements: Announcement[] }>('/staff/announcements') })
  const list = Array.isArray(q.data) ? q.data : (q.data?.announcements ?? [])
  const classes = useStaffClasses()
  const myClasses = useMemo(() => {
    const m = new Map<string, string>()
    for (const s of classes.data?.subjectAssignments ?? []) if (s.class?.id) m.set(s.class.id, s.class.name)
    for (const s of classes.data?.managedClasses ?? []) if (s.class?.id) m.set(s.class.id, s.class.name)
    return [...m.entries()].map(([id, name]) => ({ id, name }))
  }, [classes.data])
  const targets = [
    { label: 'Whole school', value: 'ALL' },
    { label: 'All students', value: 'STUDENTS' },
    { label: 'Staff only', value: 'STAFF' },
    { label: 'Parents only', value: 'GUARDIANS' },
    ...myClasses.map((cl) => ({ label: `Class: ${cl.name}`, value: `CLASS:${cl.id}` })),
  ]
  const targetLabel = (t: string) => (t.startsWith('CLASS:') ? (myClasses.find((cl) => `CLASS:${cl.id}` === t)?.name ?? 'Class') : (targets.find((x) => x.value === t)?.label ?? t))

  const [writing, setWriting] = useState(false)
  const [title, setTitle] = useState('')
  const [content, setContent] = useState('')
  const [target, setTarget] = useState('ALL')
  const [busy, setBusy] = useState(false)

  const publish = async () => {
    if (!title.trim() || !content.trim()) return
    setBusy(true)
    try {
      await api.post('/staff/announcements', { title: title.trim(), content: content.trim(), target })
      await qc.invalidateQueries({ queryKey: ['announcements'] })
      setTitle('')
      setContent('')
      setTarget('ALL')
      setWriting(false)
    } catch (e) {
      Alert.alert(tr('Couldn\'t publish it'), errorText(e))
    } finally {
      setBusy(false)
    }
  }

  const remove = async (a: Announcement) => {
    if (!(await confirm(tr('Delete this announcement?'), tr('It will be removed for everyone who could see it.'), tr('Delete')))) return
    try {
      await api.delete(`/staff/announcements/${a.id}`)
      await qc.invalidateQueries({ queryKey: ['announcements'] })
    } catch (e) {
      Alert.alert(tr('Couldn\'t delete it'), errorText(e))
    }
  }

  return (
    <Screen edges={['bottom']} refreshing={q.isRefetching} onRefresh={() => void q.refetch()}>
      {writing ? (
        <Card style={{ gap: space(3) }}>
          <Txt weight="semibold">{tr('New announcement')}</Txt>
          <Field label={tr('Title')} value={title} onChangeText={setTitle} placeholder={tr('e.g. Class test on Friday')} />
          <SelectField label={tr('Who sees it')} value={target} onChange={setTarget} options={targets} />
          <View style={{ gap: space(1.5) }}>
            <Txt variant="small" weight="medium" tone="muted">
              {tr('Message')}
            </Txt>
            <TextInput
              value={content}
              onChangeText={setContent}
              multiline
              placeholder={tr('Write your announcement…')}
              placeholderTextColor={c.muted}
              style={[{ minHeight: 110, borderRadius: radius.md, borderWidth: 1, borderColor: c.border, backgroundColor: c.card, padding: space(3), color: c.text, fontFamily: fonts.regular, fontSize: 16, textAlignVertical: 'top' }, rtlStyle(content)]}
            />
          </View>
          <View style={{ flexDirection: 'row', gap: space(2) }}>
            <Button title={tr('Cancel')} variant="outline" style={{ flex: 1 }} onPress={() => setWriting(false)} />
            <Button title={tr('Publish')} style={{ flex: 1 }} loading={busy} disabled={!title.trim() || !content.trim()} onPress={() => void publish()} />
          </View>
        </Card>
      ) : (
        <Button title={tr('New announcement')} icon={<Ionicons name="add" size={20} color={c.white} />} onPress={() => setWriting(true)} />
      )}

      {q.isLoading ? (
        <Txt tone="muted">{tr('Loading…')}</Txt>
      ) : q.isError ? (
        <Notice tone="danger" text={errorText(q.error, "Couldn't load announcements")} />
      ) : list.length === 0 ? (
        <Empty icon={<Ionicons name="megaphone-outline" size={36} color={c.muted} />} title={tr('No announcements')} text={tr('School announcements show here.')} />
      ) : (
        list.map((a) => (
          <Card key={a.id}>
            <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: space(2) }}>
              <View style={{ flex: 1, gap: 4 }}>
                <Txt weight="semibold">{a.title}</Txt>
                <Badge label={targetLabel(a.target)} tone="primary" />
              </View>
              {session?.user.id && a.createdBy === session.user.id ? (
                <Pressable onPress={() => void remove(a)} hitSlop={10} accessibilityLabel={tr('Delete announcement')}>
                  <Ionicons name="trash-outline" size={20} color={c.danger} />
                </Pressable>
              ) : null}
            </View>
            <Txt>{a.content}</Txt>
            <Txt variant="small" tone="muted">
              {shortDate(a.createdAt)}
            </Txt>
          </Card>
        ))
      )}
    </Screen>
  )
}
