import { useEffect, useState } from 'react'
import { Pressable, View } from 'react-native'
import { router, useLocalSearchParams, useNavigation, type Href } from 'expo-router'
import { Ionicons } from '@expo/vector-icons'
import { errorText } from '@/core/api'
import { confirm } from '@/core/confirm'
import { OptionSheet } from '@/core/picker'
import { Button, Card, Empty, Loading, Notice, Screen, Txt, useColors } from '@/core/ui'
import { radius, space } from '@/core/theme'
import { useBranchSubjects, useBranchTeachers, useClassSubjects, useSaveClassSubjects, type ClassSubject } from '@/features/class-subjects/api'

import { tr } from '@/core/i18n'

const NO_TEACHER = '__none__'

/** One class's subjects: who teaches each, and (optionally) its periods on the timetable. */
export default function AdminClassSubjectsScreen() {
  const { classId } = useLocalSearchParams<{ classId: string }>()
  const c = useColors()
  const nav = useNavigation()
  const data = useClassSubjects(classId)
  const branchId = data.data?.class.branchId
  const allSubjects = useBranchSubjects(branchId)
  const teachers = useBranchTeachers(branchId)
  const save = useSaveClassSubjects(classId)
  const [teacherFor, setTeacherFor] = useState<ClassSubject | null>(null)
  const [adding, setAdding] = useState(false)
  const [note, setNote] = useState<{ tone: 'success' | 'danger'; text: string } | null>(null)

  useEffect(() => {
    if (data.data?.class.name) nav.setOptions({ title: data.data.class.name })
  }, [data.data?.class.name, nav])

  const subjects = data.data?.subjects ?? []
  const current = () => subjects.map((s) => ({ subjectId: s.subjectId, staffId: s.teacher?.id ?? null }))

  const run = (list: { subjectId: string; staffId: string | null }[], done: string, replace?: boolean) => {
    setNote(null)
    save.mutate({ subjects: list, replace }, {
      onSuccess: () => setNote({ tone: 'success', text: done }),
      onError: (e) => setNote({ tone: 'danger', text: errorText(e, 'Could not save') }),
    })
  }

  const setTeacher = async (s: ClassSubject, staffId: string | null) => {
    const list = current().map((x) => (x.subjectId === s.subjectId ? { ...x, staffId } : x))
    // One teacher per subject per class: ask before replacing the current one.
    if (s.teacher && staffId) {
      const name = teachers.data?.find((t) => t.id === staffId)?.fullname ?? tr('the new teacher')
      const ok = await confirm(
        tr('Replace {{old}}?', { old: s.teacher.fullname }),
        tr('{{subject}} in this class is taught by {{old}}. A subject has one teacher per class, so {{new}} will take it over, with its lessons on the timetable.', { subject: s.name, old: s.teacher.fullname, new: name }),
        tr('Replace'),
        false,
      )
      if (!ok) return
      run(list, tr('Teacher replaced'), true)
      return
    }
    run(list, tr('Teacher saved'))
  }
  const addSubject = (subjectId: string) => {
    run([...current(), { subjectId, staffId: null }], tr('Subject added'))
  }
  const remove = async (s: ClassSubject) => {
    const ok = await confirm(
      tr('Remove {{name}}?', { name: s.name }),
      tr('{{name}} will be taken off this class, with its periods on the timetable.', { name: s.name }),
      tr('Remove'),
    )
    if (ok) run(current().filter((x) => x.subjectId !== s.subjectId), tr('Subject removed'))
  }

  const taken = new Set(subjects.map((s) => s.subjectId))
  const addable = (allSubjects.data ?? []).filter((s) => !taken.has(s.id))

  return (
    <Screen edges={['bottom']} refreshing={data.isRefetching} onRefresh={() => void data.refetch()}>
      {data.isLoading ? <Loading /> : data.error ? <Notice tone="danger" text={errorText(data.error, 'Could not open this class')} /> : null}
      {note ? <Notice tone={note.tone} text={note.text} /> : null}

      {data.data ? (
        <>
          <View style={{ flexDirection: 'row', gap: space(2) }}>
            <Button
              title={tr('Question papers')}
              variant="outline"
              style={{ flex: 1 }}
              icon={<Ionicons name="document-text-outline" size={16} color={c.primary} />}
              onPress={() => router.push({ pathname: '/admin/classes/[classId]/overview', params: { classId, tab: 'questions' } } as unknown as Href)}
            />
            <Button
              title={tr('School fees')}
              variant="outline"
              style={{ flex: 1 }}
              icon={<Ionicons name="wallet-outline" size={16} color={c.primary} />}
              onPress={() => router.push({ pathname: '/admin/classes/[classId]/overview', params: { classId, tab: 'fees' } } as unknown as Href)}
            />
          </View>

          <Txt tone="muted">{tr('Tap a teacher to change them. Periods are optional: pick them now, or set the timetable up later.')}</Txt>

          {!subjects.length ? <Empty title={tr('No subjects yet')} text={tr('Add the subjects this class offers.')} /> : null}

          {subjects.map((s) => (
            <Card key={s.subjectId} style={{ gap: space(2) }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: space(2) }}>
                <Ionicons name="book-outline" size={20} color={c.primary} />
                <Txt weight="semibold" style={{ flex: 1 }}>{s.name}</Txt>
                <Pressable onPress={() => void remove(s)} hitSlop={8} accessibilityRole="button" accessibilityLabel={tr('Remove {{name}}', { name: s.name })}>
                  <Ionicons name="trash-outline" size={20} color={c.danger} />
                </Pressable>
              </View>
              <View style={{ flexDirection: 'row', gap: space(2) }}>
                <Pressable
                  onPress={() => setTeacherFor(s)}
                  disabled={save.isPending}
                  accessibilityRole="button"
                  style={({ pressed }) => [
                    { flex: 1, flexDirection: 'row', alignItems: 'center', gap: space(2), borderWidth: 1, borderColor: c.border, borderRadius: radius.md, paddingHorizontal: space(3), minHeight: 42 },
                    pressed && { backgroundColor: c.appBg },
                  ]}
                >
                  <Ionicons name="person-outline" size={16} color={c.muted} />
                  <Txt numberOfLines={1} tone={s.teacher ? 'default' : 'muted'} style={{ flex: 1 }}>{s.teacher?.fullname ?? tr('No teacher')}</Txt>
                  <Ionicons name="chevron-down" size={16} color={c.muted} />
                </Pressable>
                <Pressable
                  disabled={!s.teacher}
                  onPress={() =>
                    s.teacher &&
                    router.push({
                      pathname: '/admin/classes/[classId]/periods',
                      params: { classId, subjectId: s.subjectId, staffId: s.teacher.id, assignmentId: s.assignmentId, name: s.name, teacher: s.teacher.fullname },
                    } as unknown as Href)
                  }
                  accessibilityRole="button"
                  accessibilityLabel={tr('Periods')}
                  style={({ pressed }) => [
                    { flexDirection: 'row', alignItems: 'center', gap: space(1.5), borderWidth: 1, borderColor: s.periods ? c.primary : c.border, backgroundColor: s.periods ? c.primarySoft : 'transparent', borderRadius: radius.md, paddingHorizontal: space(3), minHeight: 42, opacity: s.teacher ? 1 : 0.5 },
                    pressed && { opacity: 0.7 },
                  ]}
                >
                  <Ionicons name="time-outline" size={16} color={s.periods ? c.primary : c.muted} />
                  <Txt variant="small" weight="medium" style={{ color: s.periods ? c.primary : c.text }}>
                    {s.periods ? tr('{{n}}/wk', { n: s.periods }) : tr('Periods')}
                  </Txt>
                </Pressable>
              </View>
            </Card>
          ))}

          <Button
            title={tr('Add a subject')}
            variant="outline"
            loading={save.isPending}
            disabled={!addable.length && !allSubjects.isLoading}
            icon={<Ionicons name="add" size={18} color={c.primary} />}
            onPress={() => setAdding(true)}
          />
        </>
      ) : null}

      <OptionSheet
        open={!!teacherFor}
        title={teacherFor ? tr('Who teaches {{name}}?', { name: teacherFor.name }) : ''}
        searchable
        value={teacherFor?.teacher?.id ?? NO_TEACHER}
        options={[{ label: tr('No teacher yet'), value: NO_TEACHER }, ...(teachers.data ?? []).map((t) => ({ label: t.fullname, value: t.id }))]}
        onPick={(v) => {
          const s = teacherFor
          setTeacherFor(null)
          if (s && v !== (s.teacher?.id ?? NO_TEACHER)) void setTeacher(s, v === NO_TEACHER ? null : v)
        }}
        onClose={() => setTeacherFor(null)}
      />

      <OptionSheet
        open={adding}
        title={tr('Add a subject')}
        searchable
        options={addable.map((s) => ({ label: s.name, value: s.id }))}
        onPick={(v) => {
          setAdding(false)
          addSubject(v)
        }}
        onClose={() => setAdding(false)}
      />
    </Screen>
  )
}
