import { useState } from 'react'
import { View } from 'react-native'
import { router } from 'expo-router'
import { Ionicons } from '@expo/vector-icons'
import { errorText } from '@/core/api'
import { Badge, Button, Card, Empty, Notice, Screen, Txt, useColors } from '@/core/ui'
import { space } from '@/core/theme'
import { PAPER_TYPE_LABEL, questionCount } from '@/features/papers/api'
import { KIND_LABEL, kindOf } from '@/features/teach/api'
import { Chips } from '@/features/teach/ui'
import { useReviewCbts, useReviewMetrics, useReviewPapers, type Queue } from '@/features/review/api'
import { PeriodField, usePeriod } from '@/features/period'

import { tr } from '@/core/i18n'
type Tab = 'papers' | 'cbt'
const QUEUE_LABEL: Record<Queue, string> = { PENDING: 'Waiting', APPROVED: 'Approved', REJECTED: 'Returned' }
const QUEUE_TONE = { PENDING: 'warning', APPROVED: 'success', REJECTED: 'danger' } as const

/** Exam officer: written papers and CBT tests/exams waiting for approval, plus the ones already approved or returned. */
export default function ReviewScreen() {
  const c = useColors()
  const [tab, setTab] = useState<Tab>('papers')
  const [queue, setQueue] = useState<Queue>('PENDING')
  const metrics = useReviewMetrics()
  // Whole current session, so papers waiting from earlier terms still show.
  const period = usePeriod({ wholeSession: true })
  const papers = useReviewPapers(queue, period.params, period.ready && tab === 'papers')
  const cbts = useReviewCbts(queue, period.params, period.ready && tab === 'cbt')
  const list = tab === 'papers' ? papers : cbts
  const m = metrics.data
  const counts = m ? (tab === 'papers' ? m.papers : m.cbt) : null
  const countOf = (q: Queue) => (counts ? (q === 'PENDING' ? counts.pending : q === 'APPROVED' ? counts.approved : counts.rejected) : null)

  return (
    <Screen
      edges={['bottom']}
      refreshing={list.isRefetching}
      onRefresh={() => {
        void list.refetch()
        void metrics.refetch()
      }}
    >
      <Chips
        options={['papers', 'cbt'] as Tab[]}
        value={tab}
        onChange={setTab}
        label={(t) => (t === 'papers' ? `${tr('Question papers')}${m ? ` (${m.papers.pending})` : ''}` : `${tr('CBT')}${m ? ` (${m.cbt.pending})` : ''}`)}
        wrap
      />
      <Chips options={['PENDING', 'APPROVED', 'REJECTED'] as Queue[]} value={queue} onChange={setQueue} label={(q) => `${tr(QUEUE_LABEL[q])}${countOf(q) != null ? ` · ${countOf(q)}` : ''}`} wrap />

      <PeriodField period={period} />
      {list.isLoading || !period.ready ? (
        <Txt tone="muted">{tr('Loading…')}</Txt>
      ) : list.isError ? (
        <>
          <Notice tone="danger" text={errorText(list.error, "Couldn't load the review queue")} />
          <Button title={tr('Try again')} variant="outline" onPress={() => void list.refetch()} />
        </>
      ) : tab === 'papers' ? (
        !papers.data?.papers.length ? (
          <Empty icon={<Ionicons name="checkmark-done-outline" size={36} color={c.muted} />} title={queue === 'PENDING' ? tr('Nothing waiting') : tr('Nothing here')} />
        ) : (
          papers.data.papers.map((p) => (
            <Card key={p.id} onPress={() => router.push({ pathname: '/review/paper/[id]', params: { id: p.id } })}>
              <Row
                icon="document-text-outline"
                title={p.title}
                line1={[tr(PAPER_TYPE_LABEL[p.type] ?? p.type), p.subject?.name, p.class?.name].filter(Boolean).join(' · ')}
                line2={`${tr('By {{name}}', { name: p.teacher?.fullname ?? '' })} · ${p.attachmentUrl && !questionCount(p.sections ?? []) ? tr('Attached file') : tr('{{n}} questions', { n: questionCount(p.sections ?? []) })}`}
                badge={tr(QUEUE_LABEL[queue])}
                tone={QUEUE_TONE[queue]}
              />
            </Card>
          ))
        )
      ) : !cbts.data?.exams.length ? (
        <Empty icon={<Ionicons name="checkmark-done-outline" size={36} color={c.muted} />} title={queue === 'PENDING' ? tr('Nothing waiting') : tr('Nothing here')} />
      ) : (
        cbts.data.exams.map((x) => (
          <Card key={x.id} onPress={() => router.push({ pathname: '/review/cbt/[id]', params: { id: x.id } })}>
            <Row
              icon="desktop-outline"
              title={x.title}
              line1={[tr(KIND_LABEL[kindOf(x.type)]), x.subject?.name, x.class?.name].filter(Boolean).join(' · ')}
              line2={`${tr('By {{name}}', { name: x.teacher?.fullname ?? '' })} · ${tr('{{n}} questions', { n: x._count?.questions ?? 0 })}`}
              badge={tr(QUEUE_LABEL[queue])}
              tone={QUEUE_TONE[queue]}
            />
          </Card>
        ))
      )}
    </Screen>
  )
}

function Row({ icon, title, line1, line2, badge, tone }: { icon: React.ComponentProps<typeof Ionicons>['name']; title: string; line1: string; line2: string; badge: string; tone: 'warning' | 'success' | 'danger' }) {
  const c = useColors()
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: space(3) }}>
      <View style={{ width: 44, height: 44, borderRadius: 12, backgroundColor: c.primarySoft, alignItems: 'center', justifyContent: 'center' }}>
        <Ionicons name={icon} size={20} color={c.primary} />
      </View>
      <View style={{ flex: 1, gap: 2 }}>
        <Txt weight="semibold" numberOfLines={1}>
          {title}
        </Txt>
        <Txt variant="small" tone="muted" numberOfLines={1}>
          {line1}
        </Txt>
        <Txt variant="small" tone="muted" numberOfLines={1}>
          {line2}
        </Txt>
      </View>
      <View style={{ alignItems: 'flex-end', gap: 4 }}>
        <Badge label={badge} tone={tone} />
        <Ionicons name="chevron-forward" size={18} color={c.muted} />
      </View>
    </View>
  )
}
