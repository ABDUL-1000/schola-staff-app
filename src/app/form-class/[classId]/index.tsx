import { useEffect, useState } from 'react'
import { TextInput, View } from 'react-native'
import { router, useLocalSearchParams, useNavigation } from 'expo-router'
import { Ionicons } from '@expo/vector-icons'
import { errorText } from '@/core/api'
import { Badge, Button, Card, Empty, Loading, Notice, Screen, Txt, useColors } from '@/core/ui'
import { radius, space } from '@/core/theme'
import { useClassStudents, useFormClass } from '@/features/form-class/api'
import { StudentPhoto } from '@/features/form-class/student-photo'

import { tr } from '@/core/i18n'
/** A form teacher's class: the students in it, and buttons to add one or many. */
export default function FormClassScreen() {
  const { classId } = useLocalSearchParams<{ classId: string }>()
  const c = useColors()
  const nav = useNavigation()
  const [typed, setTyped] = useState('')
  const [search, setSearch] = useState('')
  const info = useFormClass(classId)
  const students = useClassStudents(classId, search)

  useEffect(() => {
    const t = setTimeout(() => setSearch(typed.trim()), 400)
    return () => clearTimeout(t)
  }, [typed])

  useEffect(() => {
    if (info.data?.name) nav.setOptions({ title: info.data.name })
  }, [info.data?.name, nav])

  const canEdit = info.data ? info.data.access !== 'exam_officer' : false
  const list = students.data ?? []

  return (
    <Screen edges={[]} refreshing={students.isRefetching} onRefresh={() => { void info.refetch(); void students.refetch() }}>
      {info.isLoading ? <Loading /> : info.error ? <Notice tone="danger" text={errorText(info.error, 'Could not open this class')} /> : null}

      {info.data ? (
        <Card style={{ gap: space(2) }}>
          <Txt variant="title">{info.data.name}</Txt>
          <Txt tone="muted">
            {tr('{{value}} student{{value2}}', { value: info.data._count?.students ?? list.length, value2: (info.data._count?.students ?? list.length) === 1 ? '' : 's' })}
          </Txt>
          {canEdit ? (
            <View style={{ flexDirection: 'row', gap: space(2), marginTop: space(1) }}>
              <Button title={tr('Add a student')} style={{ flex: 1 }} icon={<Ionicons name="person-add-outline" size={18} color="#fff" />} onPress={() => router.push(`/form-class/${classId}/add`)} />
              <Button title={tr('Add many')} variant="outline" style={{ flex: 1 }} icon={<Ionicons name="people-outline" size={18} color={c.primary} />} onPress={() => router.push(`/form-class/${classId}/import`)} />
            </View>
          ) : (
            <Txt variant="small" tone="muted">{tr('You can see this class but only its form teacher or an admin can add students.')}</Txt>
          )}
        </Card>
      ) : null}

      <View style={{ flexDirection: 'row', alignItems: 'center', gap: space(2), borderWidth: 1, borderColor: c.border, backgroundColor: c.card, borderRadius: radius.md, paddingHorizontal: space(3), minHeight: 46 }}>
        <Ionicons name="search" size={18} color={c.muted} />
        <TextInput
          value={typed}
          onChangeText={setTyped}
          placeholder={tr('Search by name or reg. number')}
          placeholderTextColor={c.muted}
          style={{ flex: 1, color: c.text, fontSize: 15 }}
          autoCorrect={false}
          returnKeyType="search"
          accessibilityLabel={tr('Search students')}
        />
      </View>

      {students.isLoading ? (
        <Loading />
      ) : students.error ? (
        <Notice tone="danger" text={errorText(students.error, 'Could not load the students')} />
      ) : !list.length ? (
        <Empty title={search ? tr('No match') : tr('No students yet')} text={search ? tr('Try another name or number.') : canEdit ? tr('Add your students one by one, or many at once from a list or Excel file.') : undefined} />
      ) : (
        list.map((s) => {
          const g = s.guardians?.[0]
          return (
            <Card key={s.id} style={{ flexDirection: 'row', alignItems: 'center', gap: space(3) }}>
              <StudentPhoto classId={classId} student={s} canEdit={canEdit} />
              <View style={{ flex: 1, gap: space(1) }}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: space(2) }}>
                  <Txt weight="semibold" style={{ flex: 1 }} numberOfLines={1}>{s.fullname}</Txt>
                  {s.status && s.status !== 'ACTIVE' ? <Badge label={s.status.toLowerCase()} tone="muted" /> : null}
                </View>
                <Txt variant="small" tone="muted">
                  {[s.regNumber, s.gender].filter(Boolean).join(' · ') || tr('No reg. number yet')}
                </Txt>
                {g ? (
                  <Txt variant="small" tone="muted" numberOfLines={1}>
                    {tr('Parent: {{join}}{{value}}', { join: [g.firstName, g.lastName].filter(Boolean).join(' '), value: g.phone ? ` · ${g.phone}` : '' })}
                  </Txt>
                ) : null}
              </View>
            </Card>
          )
        })
      )}
    </Screen>
  )
}
