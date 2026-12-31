import { View } from 'react-native'
import { router } from 'expo-router'
import { Ionicons } from '@expo/vector-icons'
import { errorText } from '@/core/api'
import { Badge, Button, Card, Empty, Notice, Screen, Txt, useColors } from '@/core/ui'
import { space } from '@/core/theme'
import { PAPER_STATE, PAPER_TYPE_LABEL, questionCount, useMyPapers } from '@/features/papers/api'
import { PeriodField, usePeriod } from '@/features/period'

import { tr } from '@/core/i18n'

/** The teacher's written question papers: drafts, ones waiting for the exam officer, approved and returned. */
export default function PapersScreen() {
  const c = useColors()
  const period = usePeriod()
  const q = useMyPapers(period.params, period.ready)
  const papers = q.data?.papers ?? []
  return (
    <Screen edges={['bottom']} refreshing={q.isRefetching} onRefresh={() => void q.refetch()}>
      <Txt tone="muted">{tr('Set a written test or exam paper. Send it to the exam officer for approval, then print it from the web portal.')}</Txt>
      <Button title={tr('New question paper')} icon={<Ionicons name="add" size={18} color={c.white} />} onPress={() => router.push('/papers/new')} />
      <PeriodField period={period} />
      {q.isLoading || !period.ready ? (
        <Txt tone="muted">{tr('Loading…')}</Txt>
      ) : q.isError ? (
        <>
          <Notice tone="danger" text={errorText(q.error, "Couldn't load your question papers")} />
          <Button title={tr('Try again')} variant="outline" onPress={() => void q.refetch()} />
        </>
      ) : !papers.length ? (
        <Empty icon={<Ionicons name="document-text-outline" size={36} color={c.muted} />} title={tr('No question papers yet')} text={tr('Create one, then type the questions or upload them from Word.')} />
      ) : (
        papers.map((p) => {
          const st = PAPER_STATE[p.status]
          const n = questionCount(p.sections ?? [])
          return (
            <Card key={p.id} onPress={() => router.push({ pathname: '/papers/[id]', params: { id: p.id } })}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: space(3) }}>
                <View style={{ width: 44, height: 44, borderRadius: 12, backgroundColor: c.primarySoft, alignItems: 'center', justifyContent: 'center' }}>
                  <Ionicons name="document-text-outline" size={20} color={c.primary} />
                </View>
                <View style={{ flex: 1, gap: 2 }}>
                  <Txt weight="semibold" numberOfLines={1}>
                    {p.title}
                  </Txt>
                  <Txt variant="small" tone="muted" numberOfLines={1}>
                    {[tr(PAPER_TYPE_LABEL[p.type] ?? p.type), p.subject?.name, p.class?.name].filter(Boolean).join(' · ')}
                  </Txt>
                  <Txt variant="small" tone="muted">
                    {p.attachmentUrl && !n ? tr('Attached file') : tr('{{n}} questions', { n })}
                    {p._count?.comments ? ` · ${tr('{{n}} comments', { n: p._count.comments })}` : ''}
                  </Txt>
                </View>
                <View style={{ alignItems: 'flex-end', gap: 4 }}>
                  <Badge label={tr(st.label)} tone={st.tone} />
                  <Ionicons name="chevron-forward" size={18} color={c.muted} />
                </View>
              </View>
            </Card>
          )
        })
      )}
    </Screen>
  )
}
