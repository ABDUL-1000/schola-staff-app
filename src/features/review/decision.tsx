import { useState } from 'react'
import { Alert, View } from 'react-native'
import { Ionicons } from '@expo/vector-icons'
import { errorText } from '@/core/api'
import { confirm } from '@/core/confirm'
import { Button, Card, Field, Txt, useColors } from '@/core/ui'
import { space } from '@/core/theme'
import { ReviewThread } from '@/features/papers/ui'
import type { ReviewComment } from '@/features/papers/api'
import { useReviewAction, type ReviewKind } from './api'

import { tr } from '@/core/i18n'

/** Approve or return (with a comment) a paper or CBT exam, then the review trail with a comment box. */
export function DecisionPanel({ kind, id, canDecide, thread }: { kind: ReviewKind; id: string; canDecide: boolean; thread: ReviewComment[] }) {
  const c = useColors()
  const action = useReviewAction()
  const [note, setNote] = useState('')
  const [pending, setPending] = useState<'approve' | 'reject' | null>(null)

  const decide = async (which: 'approve' | 'reject') => {
    if (which === 'reject' && !note.trim()) return Alert.alert(tr('Add a comment'), tr('Tell the teacher what to fix before returning it.'))
    const ok =
      which === 'approve'
        ? await confirm(tr('Approve it?'), kind === 'cbt' ? tr('Students can sit it once it’s approved.') : tr('The teacher is told it’s approved.'), tr('Approve'), false)
        : await confirm(tr('Return it to the teacher?'), tr('They’ll see your comment and can fix it.'), tr('Return'))
    if (!ok) return
    setPending(which)
    try {
      const r = await action.mutateAsync({ kind, id, action: which, comment: note.trim() || undefined })
      setNote('')
      Alert.alert(r?.message || (which === 'approve' ? tr('Approved') : tr('Returned to the teacher')))
    } catch (e) {
      Alert.alert(tr('Something went wrong'), errorText(e))
    } finally {
      setPending(null)
    }
  }

  return (
    <>
      {canDecide ? (
        <Card>
          <Txt weight="semibold">{tr('Your decision')}</Txt>
          <Field
            label={tr('Comment for the teacher')}
            value={note}
            onChangeText={setNote}
            placeholder={tr('Needed when returning it')}
            multiline
            maxLength={2000}
            style={{ minHeight: 80, textAlignVertical: 'top', paddingTop: space(3) }}
          />
          <View style={{ flexDirection: 'row', gap: space(2) }}>
            <Button title={tr('Return')} variant="danger" style={{ flex: 1 }} loading={pending === 'reject'} disabled={!!pending} icon={<Ionicons name="close-circle-outline" size={16} color={c.white} />} onPress={() => void decide('reject')} />
            <Button title={tr('Approve')} style={{ flex: 1 }} loading={pending === 'approve'} disabled={!!pending} icon={<Ionicons name="checkmark-circle-outline" size={16} color={c.white} />} onPress={() => void decide('approve')} />
          </View>
        </Card>
      ) : null}
      <ReviewThread items={thread} onSend={(text) => action.mutateAsync({ kind, id, action: 'comments', comment: text })} />
    </>
  )
}
