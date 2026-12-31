import { useMemo, useState } from 'react'
import { SelectField } from '@/core/picker'
import type { Option } from '@/core/picker'
import { useSessions } from '@/features/grading/api'

import { tr } from '@/core/i18n'

/**
 * One "Period" picker for lists of quizzes, exams and question papers (the web
 * portal has the same filter): a term, a whole session, or all sessions.
 * Starts on the current term (or the current session with `wholeSession`).
 * `ready` is false until the sessions load, so a list waits instead of showing
 * every session's items first.
 *
 * Values: "t:<termId>", "s:<sessionId>", "all".
 */
export function usePeriod(opts: { wholeSession?: boolean } = {}) {
  const q = useSessions()
  const [picked, setPicked] = useState<string | null>(null)
  const { options, initial } = useMemo(() => {
    const sessions = q.data ?? []
    const cur = sessions.flatMap((s) => (s.terms ?? []).map((t) => ({ t, s }))).find((x) => x.t.isCurrent)
    const curSession = cur?.s ?? sessions.find((s) => s.isCurrent) ?? sessions.at(0)
    const out: Option[] = []
    for (const s of sessions) {
      out.push({ value: `s:${s.id}`, label: tr('Whole session · {{name}}', { name: s.name }), hint: s.id === curSession?.id ? tr('Current session') : undefined })
      for (const t of s.terms ?? []) out.push({ value: `t:${t.id}`, label: `${t.name} · ${s.name}`, hint: t.id === cur?.t.id ? tr('Current term') : undefined })
    }
    out.push({ value: 'all', label: tr('All sessions') })
    const first = !opts.wholeSession && cur ? `t:${cur.t.id}` : curSession ? `s:${curSession.id}` : 'all'
    return { options: out, initial: first }
  }, [q.data, opts.wholeSession])

  const ready = q.isFetched
  const value = picked ?? (ready ? initial : 'all')
  const [kind, id] = value.split(':')
  const params: { termId?: string; sessionId?: string } = kind === 't' ? { termId: id } : kind === 's' ? { sessionId: id } : {}
  return { value, setValue: setPicked, options, params, ready }
}

export function PeriodField({ period }: { period: ReturnType<typeof usePeriod> }) {
  return <SelectField label={tr('Period')} value={period.value} options={period.options} onChange={period.setValue} searchable={period.options.length > 8} />
}
