import { useState } from 'react'
import { Image, Pressable, View } from 'react-native'
import { Ionicons } from '@expo/vector-icons'
import { Button, Card, Field, Txt, useColors } from '@/core/ui'
import { radius, space } from '@/core/theme'
import { MathText } from '@/features/math/math-text'
import type { PaperSection, ReviewComment } from './api'
import { QuestionDiagrams } from '@/features/diagram-blocks/diagram-view'

import { tr } from '@/core/i18n'

/** A paper's sections and questions, numbered straight through. `onEdit` adds an edit button to each question; `onAdd` a button under each section. */
export function PaperView({
  sections,
  onEdit,
  onAdd,
  onEditSection,
  showAnswers = true,
}: {
  sections: PaperSection[]
  onEdit?: (si: number, qi: number) => void
  onAdd?: (si: number) => void
  onEditSection?: (si: number) => void
  showAnswers?: boolean
}) {
  const c = useColors()
  // Questions are numbered straight through the paper.
  const starts = sections.map((_, si) => sections.slice(0, si).reduce((sum, s) => sum + s.questions.length, 0))
  return (
    <>
      {sections.map((s, si) => (
        <Card key={`${si}-${s.title}`}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: space(2) }}>
            <Txt weight="semibold" style={{ flex: 1 }}>
              {s.title}
            </Txt>
            {onEditSection ? (
              <Pressable onPress={() => onEditSection(si)} hitSlop={8} accessibilityRole="button" accessibilityLabel={tr('Edit section')}>
                <Ionicons name="settings-outline" size={18} color={c.muted} />
              </Pressable>
            ) : null}
          </View>
          {s.instructions ? (
            <Txt variant="small" tone="muted" style={{ fontStyle: 'italic' }}>
              {s.instructions}
            </Txt>
          ) : null}
          {!s.questions.length ? <Txt tone="muted">{tr('No questions in this section yet.')}</Txt> : null}
          {s.questions.map((q, qi) => {
            const n = starts[si] + qi + 1
            const options = q.options ?? []
            return (
              <View key={qi} style={{ gap: space(2), paddingTop: space(2), borderTopWidth: qi ? 1 : 0, borderTopColor: c.border }}>
                <View style={{ flexDirection: 'row', gap: space(2), alignItems: 'flex-start' }}>
                  <View style={{ flex: 1 }}>
                    <MathText text={`${n}. ${q.text}`} />
                  </View>
                  {q.marks != null ? (
                    <Txt variant="small" tone="muted">
                      [{q.marks}]
                    </Txt>
                  ) : null}
                  {onEdit ? (
                    <Pressable onPress={() => onEdit(si, qi)} hitSlop={8} accessibilityRole="button" accessibilityLabel={tr('Edit question')}>
                      <Ionicons name="create-outline" size={20} color={c.primary} />
                    </Pressable>
                  ) : null}
                </View>
                <QuestionDiagrams q={q} showAnswers={showAnswers} />
                {(q.images ?? []).map((src) => (
                  <Image key={src} source={{ uri: src }} resizeMode="contain" style={{ width: '100%', height: 170, borderRadius: radius.md, backgroundColor: '#fff' }} />
                ))}
                {options.map((o, oi) => {
                  const right = showAnswers && !!q.answer && o === q.answer
                  return (
                    <View key={oi} style={{ flexDirection: 'row', gap: space(2) }}>
                      <Txt variant="small" weight={right ? 'semibold' : 'regular'} style={{ color: right ? c.success : c.muted }}>
                        ({String.fromCharCode(97 + oi)})
                      </Txt>
                      <View style={{ flex: 1 }}>
                        <MathText text={o} size={14} color={right ? c.success : c.text} />
                      </View>
                      {right ? <Ionicons name="checkmark-circle" size={16} color={c.success} /> : null}
                    </View>
                  )
                })}
                {showAnswers && !options.length && q.answer ? (
                  <View style={{ backgroundColor: c.primarySoft, borderRadius: radius.md, padding: space(2) }}>
                    <Txt variant="small" weight="semibold" tone="primary">
                      {tr('Marking guide')}
                    </Txt>
                    <MathText text={q.answer} size={13} />
                  </View>
                ) : null}
              </View>
            )
          })}
          {onAdd ? <Button title={tr('Add a question here')} variant="ghost" icon={<Ionicons name="add" size={16} color={c.primary} />} onPress={() => onAdd(si)} /> : null}
        </Card>
      ))}
    </>
  )
}

const ACTION: Record<ReviewComment['action'], { icon: React.ComponentProps<typeof Ionicons>['name']; label: string; tone: 'primary' | 'muted' | 'success' | 'danger' | 'warning' }> = {
  SUBMITTED: { icon: 'cloud-upload-outline', label: 'sent it for review', tone: 'primary' },
  COMMENT: { icon: 'chatbubble-outline', label: 'commented', tone: 'muted' },
  APPROVED: { icon: 'checkmark-circle-outline', label: 'approved it', tone: 'success' },
  REJECTED: { icon: 'close-circle-outline', label: 'returned it', tone: 'danger' },
  CHANGES_REQUESTED: { icon: 'close-circle-outline', label: 'asked for changes', tone: 'warning' },
}

/** The review trail between teacher and exam officer, oldest first, with an optional reply box. */
export function ReviewThread({ items, onSend, placeholder }: { items: ReviewComment[]; onSend?: (text: string) => Promise<unknown>; placeholder?: string }) {
  const c = useColors()
  const [text, setText] = useState('')
  const [sending, setSending] = useState(false)
  const send = async () => {
    if (!text.trim() || !onSend) return
    setSending(true)
    try {
      await onSend(text.trim())
      setText('')
    } finally {
      setSending(false)
    }
  }
  const toneColor = { primary: c.primary, muted: c.muted, success: c.success, danger: c.danger, warning: c.warning }
  return (
    <Card>
      <Txt weight="semibold">{tr('Review history')}</Txt>
      {!items.length ? <Txt tone="muted">{tr('Nothing yet.')}</Txt> : null}
      {items.map((it) => {
        const a = ACTION[it.action] ?? ACTION.COMMENT
        return (
          <View key={it.id} style={{ flexDirection: 'row', gap: space(2) }}>
            <Ionicons name={a.icon} size={18} color={toneColor[a.tone]} style={{ marginTop: 2 }} />
            <View style={{ flex: 1, gap: 2 }}>
              <Txt variant="small">
                <Txt variant="small" weight="semibold">
                  {it.authorName}
                </Txt>{' '}
                {tr(a.label)}
              </Txt>
              {it.comment ? <Txt>{it.comment}</Txt> : null}
              <Txt variant="small" tone="muted">
                {new Date(it.createdAt).toLocaleString()}
              </Txt>
            </View>
          </View>
        )
      })}
      {onSend ? (
        <>
          <Field label={tr('Write a comment')} value={text} onChangeText={setText} placeholder={placeholder} multiline maxLength={2000} style={{ minHeight: 70, textAlignVertical: 'top', paddingTop: space(3) }} />
          <Button title={tr('Send')} variant="outline" disabled={!text.trim()} loading={sending} onPress={() => void send()} />
        </>
      ) : null}
    </Card>
  )
}
