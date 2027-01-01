import { useEffect, useRef, useState } from 'react'
import { router, useLocalSearchParams, useNavigation } from 'expo-router'
import { errorText } from '@/core/api'
import { Button, Card, Loading, Notice, Screen, Txt } from '@/core/ui'
import { space } from '@/core/theme'
import { keyToSlot, slotKey, useSaveSlots, useTeachingSlots } from '@/features/class-subjects/api'
import { SlotPicker } from '@/features/class-subjects/slot-picker'

import { tr } from '@/core/i18n'

/** Pick the periods a subject takes in a class, from the ones free for the class and its teacher. */
export default function SubjectPeriodsScreen() {
  const p = useLocalSearchParams<{ classId: string; subjectId: string; staffId: string; assignmentId: string; name?: string; teacher?: string }>()
  const nav = useNavigation()
  const slots = useTeachingSlots(p.staffId, p.classId, p.subjectId)
  const save = useSaveSlots(p.staffId, p.classId)
  const [value, setValue] = useState<Set<string>>(new Set())
  const seeded = useRef(false)
  const [error, setError] = useState('')

  useEffect(() => {
    if (p.name) nav.setOptions({ title: tr('{{name}} periods', { name: p.name }) })
  }, [p.name, nav])

  // Start from the periods the subject already has.
  useEffect(() => {
    if (!slots.data || seeded.current) return
    seeded.current = true
    setValue(new Set(slots.data.days.flatMap((d) => d.periods.filter((x) => x.kind === 'mine').map(slotKey))))
  }, [slots.data])

  const onSave = () => {
    setError('')
    save.mutate(
      { assignmentId: p.assignmentId, slots: [...value].map(keyToSlot) },
      { onSuccess: () => router.back(), onError: (e) => setError(errorText(e, 'Could not save the periods')) },
    )
  }

  return (
    <Screen edges={['bottom']} refreshing={slots.isRefetching} onRefresh={() => void slots.refetch()}>
      <Card style={{ gap: space(1) }}>
        <Txt weight="semibold">{p.name}</Txt>
        {p.teacher ? <Txt variant="small" tone="muted">{p.teacher}</Txt> : null}
        <Txt variant="small" tone="muted">{tr('Tap the green periods to give them to this subject. Grey ones are taken by the class or the teacher.')}</Txt>
      </Card>

      {slots.isLoading ? (
        <Loading label={tr('Loading the timetable…')} />
      ) : slots.error ? (
        <Notice tone="danger" text={errorText(slots.error, 'Could not load the timetable')} />
      ) : slots.data && !slots.data.days.some((d) => d.periods.length) ? (
        <Notice text={tr('This branch has no periods yet. Set the bell schedule on the timetable first.')} />
      ) : slots.data ? (
        <Card>
          <SlotPicker data={slots.data} value={value} onChange={setValue} />
        </Card>
      ) : null}

      {error ? <Notice tone="danger" text={error} /> : null}
      <Button title={tr('Save periods')} loading={save.isPending} disabled={!slots.data} onPress={onSave} />
    </Screen>
  )
}
