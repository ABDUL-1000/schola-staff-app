import { useMemo, useState } from 'react'
import { View } from 'react-native'
import { SvgXml } from 'react-native-svg'
import { renderBlock } from './render'
import type { AnswerMode, DiagramBlock, DiagramQuestionFields } from './schema'
import { radius, space } from '@/core/theme'

/** A diagram block drawn by the shared renderer (the same drawing as the website, PDF and Word). */
export function DiagramView({ block, copy = 'student', answerMode }: { block: DiagramBlock; copy?: 'student' | 'teacher'; answerMode?: AnswerMode }) {
  const [w, setW] = useState(0)
  const r = useMemo(() => renderBlock(block, { copy, answerMode }), [block, copy, answerMode])
  // Never wider than its natural size, so small diagrams aren't blown up.
  const width = Math.min(w, r.width)
  return (
    <View onLayout={(e) => setW(e.nativeEvent.layout.width - space(4))} style={{ backgroundColor: '#fff', borderRadius: radius.md, padding: space(2) }}>
      {width > 0 ? <SvgXml xml={r.svg} width={width} height={(width * r.height) / r.width} /> : null}
    </View>
  )
}

/** The diagrams of a question, in order (its text is shown by the caller). */
export function QuestionDiagrams({ q, showAnswers }: { q: DiagramQuestionFields; showAnswers?: boolean }) {
  const blocks = (q.parts ?? []).flatMap((p) => (p.kind === 'diagram' ? [p.diagram] : []))
  if (!blocks.length) return null
  return (
    <View style={{ gap: space(2) }}>
      {blocks.map((b) => (
        <DiagramView key={b.id} block={b} copy={showAnswers ? 'teacher' : 'student'} answerMode={q.answerMode} />
      ))}
    </View>
  )
}
