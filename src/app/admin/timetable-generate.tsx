import { useMemo, useState } from 'react'
import { Pressable, ScrollView, View } from 'react-native'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Ionicons } from '@expo/vector-icons'
import { api, errorText, get } from '@/core/api'
import { confirm } from '@/core/confirm'
import { Badge, Button, Card, Loading, Notice, Screen, Txt, useColors } from '@/core/ui'
import { radius, space } from '@/core/theme'

import { tr } from '@/core/i18n'

type WeekDay = 'MONDAY' | 'TUESDAY' | 'WEDNESDAY' | 'THURSDAY' | 'FRIDAY' | 'SATURDAY' | 'SUNDAY'
interface Branch {
  id: string
  name: string
  isHQ?: boolean
}
interface Draft {
  classes: { id: string; name: string }[]
  days: WeekDay[]
  periods: { id: string; label: string; startTime: string; endTime: string; isBreak: boolean }[]
  dayPeriodIds: Partial<Record<WeekDay, string[]>>
  lessons: { classId: string; day: WeekDay; periodId: string; subject: string; teacher: string; locked: boolean }[]
}
interface Result {
  seed: number
  totalSlotsNeeded: number
  totalSlotsAllocated: number
  conflictsCount: number
  conflicts: { className: string; subjectName: string; staffName: string }[]
  statistics: { totalClasses: number }
  draft?: Draft
}

const DAY: Record<WeekDay, string> = { MONDAY: 'Monday', TUESDAY: 'Tuesday', WEDNESDAY: 'Wednesday', THURSDAY: 'Thursday', FRIDAY: 'Friday', SATURDAY: 'Saturday', SUNDAY: 'Sunday' }

/**
 * School admins: build the whole branch's timetable from the subjects each
 * teacher has. Each run is a different option; use the one you like.
 */
export default function GenerateTimetableScreen() {
  const c = useColors()
  const qc = useQueryClient()
  const branches = useQuery({
    queryKey: ['admin', 'branches'],
    queryFn: async () => {
      const d = await get<Branch[] | { branches: Branch[] }>('/staff/admin/branches')
      return Array.isArray(d) ? d : d.branches
    },
  })
  const [picked, setPicked] = useState('')
  // Opens on the main branch.
  const list = branches.data ?? []
  const branchId = picked || (list.find((b) => b.isHQ) ?? list.at(0))?.id || ''

  const classes = useQuery({
    queryKey: ['admin', 'classes', branchId],
    queryFn: async () => (await get<{ classes: { id: string; name: string }[] }>('/staff/admin/classes', { branchId, page: 1, limit: 500 })).classes,
    enabled: !!branchId,
  })
  const classIds = useMemo(() => (classes.data ?? []).map((x) => x.id), [classes.data])

  const [option, setOption] = useState<Result | null>(null)
  const [optionNo, setOptionNo] = useState(0)
  const [classId, setClassId] = useState('')
  const [saved, setSaved] = useState('')

  const pickBranch = (id: string) => {
    setPicked(id)
    setOption(null)
    setOptionNo(0)
  }

  const run = useMutation({
    mutationFn: async (body: { commit: boolean; seed?: number }) =>
      (await api.post('/staff/admin/timetable/generate', { branchId, classIds, clearExistingUnlocked: true, ...body })).data.data as Result,
  })

  const makeOption = () => {
    setSaved('')
    run.mutate(
      { commit: false },
      {
        onSuccess: (r) => {
          setOption(r)
          setOptionNo((n) => n + 1)
          if (!r.draft?.classes.some((x) => x.id === classId)) setClassId(r.draft?.classes[0]?.id ?? '')
        },
      },
    )
  }

  const applyOption = async () => {
    if (!option) return
    const ok = await confirm(
      tr('Use this timetable?'),
      tr('The current lessons of all {{n}} classes are replaced by this option. Locked lessons stay.', { n: classIds.length }),
      tr('Use it'),
      false,
    )
    if (!ok) return
    run.mutate(
      { commit: true, seed: option.seed },
      {
        onSuccess: (r) => {
          setSaved(tr('Timetable saved: {{n}} lessons across {{c}} class(es).', { n: r.totalSlotsAllocated, c: r.statistics.totalClasses }))
          setOption(null)
          setOptionNo(0)
          void qc.invalidateQueries({ queryKey: ['timetable'] })
          void qc.invalidateQueries({ queryKey: ['admin'] })
        },
      },
    )
  }

  const draft = option?.draft
  const periodById = new Map((draft?.periods ?? []).map((p) => [p.id, p]))
  const lessonAt = new Map((draft?.lessons ?? []).filter((l) => l.classId === classId).map((l) => [`${l.day}_${l.periodId}`, l]))
  const previewing = run.isPending && !run.variables.commit
  const saving = run.isPending && run.variables.commit

  const chip = (key: string, label: string, active: boolean, onPress: () => void) => (
    <Pressable
      key={key}
      onPress={onPress}
      accessibilityRole="button"
      accessibilityState={{ selected: active }}
      style={{ paddingHorizontal: space(3), paddingVertical: space(1.5), borderRadius: radius.pill, borderWidth: 1, borderColor: active ? c.primary : c.border, backgroundColor: active ? c.primary : c.card }}
    >
      <Txt variant="small" weight="medium" style={{ color: active ? c.white : c.text }}>{label}</Txt>
    </Pressable>
  )

  return (
    <Screen edges={['bottom']}>
      <Txt tone="muted">
        {tr('Built from the subjects each teacher has been given in each class, with no teacher or class in two places at once. Each run gives a different option. Periods nothing fits in stay free.')}
      </Txt>

      {branches.isLoading ? <Loading /> : branches.error ? <Notice tone="danger" text={errorText(branches.error, 'Could not load the branches')} /> : null}
      {(branches.data?.length ?? 0) > 1 ? (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: space(2) }}>
          {(branches.data ?? []).map((b) => chip(b.id, b.name, b.id === branchId, () => pickBranch(b.id)))}
        </ScrollView>
      ) : null}
      {classes.data ? <Txt variant="small" tone="muted">{tr('{{n}} classes in this branch', { n: classIds.length })}</Txt> : null}

      {saved ? <Notice tone="success" text={saved} /> : null}
      {run.error ? <Notice tone="danger" text={errorText(run.error, 'Could not generate the timetable')} /> : null}

      {option ? (
        <Card style={{ gap: space(2) }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: space(2), flexWrap: 'wrap' }}>
            <Badge label={tr('Option {{n}}', { n: optionNo })} />
            <Txt variant="small" tone="muted">{tr('{{a}} of {{b}} lessons placed', { a: option.totalSlotsAllocated, b: option.totalSlotsNeeded })}</Txt>
            {option.conflictsCount ? <Badge tone="warning" label={tr('{{n}} couldn’t fit', { n: option.conflictsCount })} /> : null}
          </View>
          {draft && draft.classes.length > 1 ? (
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: space(1.5) }}>
              {draft.classes.map((x) => chip(x.id, x.name, x.id === classId, () => setClassId(x.id)))}
            </ScrollView>
          ) : null}
        </Card>
      ) : null}

      {draft
        ? draft.days.map((day) => (
            <Card key={day} style={{ gap: space(2) }}>
              <Txt weight="semibold">{tr(DAY[day])}</Txt>
              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: space(1.5) }}>
                {(draft.dayPeriodIds[day] ?? []).map((pid) => {
                  const p = periodById.get(pid)
                  if (!p) return null
                  if (p.isBreak) {
                    return (
                      <View key={pid} style={{ width: 22, borderRadius: radius.sm, backgroundColor: c.warningSoft, alignItems: 'center', justifyContent: 'center' }}>
                        <Txt variant="small" style={{ fontSize: 9, color: c.warning }}>{p.label.slice(0, 1)}</Txt>
                      </View>
                    )
                  }
                  const l = lessonAt.get(`${day}_${pid}`)
                  return (
                    <View key={pid} style={{ width: 96, minHeight: 56, padding: space(1.5), borderRadius: radius.sm, borderWidth: 1, borderColor: l ? c.primary : c.border, backgroundColor: l ? c.primarySoft : c.appBg }}>
                      <Txt variant="small" tone="muted" style={{ fontSize: 10 }}>{p.startTime}</Txt>
                      {l ? (
                        <>
                          <Txt variant="small" weight="semibold" numberOfLines={1}>{l.subject}{l.locked ? ' 🔒' : ''}</Txt>
                          <Txt variant="small" tone="muted" numberOfLines={1} style={{ fontSize: 10 }}>{l.teacher}</Txt>
                        </>
                      ) : (
                        <Txt variant="small" tone="muted" style={{ fontStyle: 'italic' }}>{tr('Free')}</Txt>
                      )}
                    </View>
                  )
                })}
              </ScrollView>
            </Card>
          ))
        : null}

      {option?.conflictsCount ? (
        <Card style={{ gap: space(1) }}>
          <Txt weight="semibold">{tr('Lessons that couldn’t fit')}</Txt>
          {option.conflicts.slice(0, 30).map((x, i) => (
            <Txt key={i} variant="small" tone="muted">{`${x.className} · ${x.subjectName} (${x.staffName})`}</Txt>
          ))}
          <Txt variant="small" tone="muted">{tr('Try another option, lower the periods a week, or free the teacher up.')}</Txt>
        </Card>
      ) : null}

      <Button
        title={option ? tr('Generate another option') : tr('Generate an option')}
        variant={option ? 'outline' : 'primary'}
        loading={previewing}
        disabled={!branchId || !classIds.length || run.isPending}
        icon={<Ionicons name={option ? 'refresh' : 'sparkles-outline'} size={18} color={option ? c.primary : c.white} />}
        onPress={makeOption}
      />
      {option ? <Button title={tr('Use this timetable')} loading={saving} disabled={run.isPending} onPress={() => void applyOption()} /> : null}
    </Screen>
  )
}
