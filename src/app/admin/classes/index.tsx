import { useState } from 'react'
import { Pressable, TextInput, View } from 'react-native'
import { router, type Href } from 'expo-router'
import { Ionicons } from '@expo/vector-icons'
import { errorText } from '@/core/api'
import { Card, Empty, Loading, Notice, Screen, Txt, useColors } from '@/core/ui'
import { radius, space } from '@/core/theme'
import { useAdminClasses } from '@/features/class-subjects/api'

import { tr } from '@/core/i18n'

/** School admins: every class, to set its subjects, teachers and periods. */
export default function AdminClassesScreen() {
  const c = useColors()
  const [q, setQ] = useState('')
  const classes = useAdminClasses()
  const s = q.trim().toLowerCase()
  const list = (classes.data ?? []).filter((cl) => !s || cl.name.toLowerCase().includes(s) || cl.branch?.name.toLowerCase().includes(s))
  const manyBranches = new Set((classes.data ?? []).map((cl) => cl.branchId)).size > 1

  return (
    <Screen edges={['bottom']} refreshing={classes.isRefetching} onRefresh={() => void classes.refetch()}>
      <Txt tone="muted">{tr('Pick a class to set its subjects and teachers. Periods are optional: pick them now, or set the timetable up later.')}</Txt>

      <View style={{ flexDirection: 'row', alignItems: 'center', gap: space(2), borderWidth: 1, borderColor: c.border, backgroundColor: c.card, borderRadius: radius.md, paddingHorizontal: space(3), minHeight: 46 }}>
        <Ionicons name="search" size={18} color={c.muted} />
        <TextInput
          value={q}
          onChangeText={setQ}
          placeholder={tr('Search classes')}
          placeholderTextColor={c.muted}
          style={{ flex: 1, color: c.text, fontSize: 15 }}
          autoCorrect={false}
          accessibilityLabel={tr('Search classes')}
        />
      </View>

      {classes.isLoading ? (
        <Loading />
      ) : classes.error ? (
        <Notice tone="danger" text={errorText(classes.error, 'Could not load the classes')} />
      ) : !list.length ? (
        <Empty title={s ? tr('No match') : tr('No classes yet')} />
      ) : (
        list.map((cl) => (
          <Card key={cl.id} onPress={() => router.push(`/admin/classes/${cl.id}` as Href)} style={{ flexDirection: 'row', alignItems: 'center', gap: space(3) }}>
            <View style={{ width: 40, height: 40, borderRadius: radius.md, backgroundColor: c.primarySoft, alignItems: 'center', justifyContent: 'center' }}>
              <Ionicons name="folder-outline" size={20} color={c.primary} />
            </View>
            <View style={{ flex: 1 }}>
              <Txt weight="semibold">{cl.name}</Txt>
              <Txt variant="small" tone="muted">
                {[manyBranches ? cl.branch?.name : null, cl._count?.students != null ? tr('{{n}} students', { n: cl._count.students }) : null].filter(Boolean).join(' · ')}
              </Txt>
              {cl.staffing ? (
                <Txt variant="small" tone={cl.staffing.subjects && !cl.staffing.noTeacher ? 'success' : 'warning'} numberOfLines={2}>
                  {!cl.staffing.subjects
                    ? tr('No subjects yet')
                    : !cl.staffing.noTeacher
                      ? tr('All subjects have teachers')
                      : cl.staffing.noTeacherSubjects?.length
                        ? tr('No teacher yet: {{list}}', { list: cl.staffing.noTeacherSubjects.join(', ') })
                        : tr('{{n}} subjects need a teacher', { n: cl.staffing.noTeacher })}
                </Txt>
              ) : null}
              {cl.fees ? (
                <Pressable
                  onPress={() => router.push({ pathname: '/admin/classes/[classId]/overview', params: { classId: cl.id, tab: 'fees' } } as unknown as Href)}
                  hitSlop={6}
                  accessibilityRole="button"
                >
                  <Txt variant="small" tone={!cl.fees.feesSet ? 'warning' : cl.fees.owingCount ? 'danger' : 'success'}>
                    {cl.fees.feesSet
                      ? tr('Fees: {{p}} paid · {{o}} owing', { p: cl.fees.paidCount, o: cl.fees.owingCount })
                      : tr('Fees not set for {{term}}', { term: cl.fees.termName })}
                  </Txt>
                </Pressable>
              ) : null}
            </View>
            <Ionicons name="chevron-forward" size={18} color={c.muted} />
          </Card>
        ))
      )}
    </Screen>
  )
}
