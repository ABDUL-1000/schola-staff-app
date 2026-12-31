import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { errorText, get } from '@/core/api'
import { Notice, Screen } from '@/core/ui'
import { CalendarView, gridRange } from '@/features/calendar/calendar-view'
import type { CalendarItem } from '@/features/calendar/calendar-view'

/** The school calendar: term dates, holidays and events for staff. */
export default function CalendarScreen() {
  const [month, setMonth] = useState(() => new Date())
  const { from, to } = gridRange(month)
  const q = useQuery({
    queryKey: ['calendar', from, to],
    queryFn: () => get<{ items: CalendarItem[] }>('/staff/calendar', { from, to }),
    placeholderData: (prev) => prev,
  })
  return (
    <Screen edges={['bottom']} refreshing={q.isRefetching} onRefresh={() => void q.refetch()}>
      {q.error ? <Notice tone="danger" text={errorText(q.error, "Couldn't load the calendar")} /> : null}
      <CalendarView month={month} onMonthChange={setMonth} items={q.data?.items ?? []} loading={q.isFetching && !q.isRefetching} />
    </Screen>
  )
}
