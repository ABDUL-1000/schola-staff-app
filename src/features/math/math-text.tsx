import { useMemo } from 'react'
import { View } from 'react-native'
import type { StyleProp, TextStyle } from 'react-native'
import { SvgXml } from 'react-native-svg'
import { useQuery } from '@tanstack/react-query'
import { post } from '@/core/api'
import { rowFor } from '@/core/rtl'
import { Txt, useColors } from '@/core/ui'

/**
 * Question text with equations, as the web and Exam Centre show it:
 *  - `$x^2 + 1$` is an equation in the line, `$$ ... $$` one on its own line;
 *  - chemistry: `$\ce{2H2 + O2 -> 2H2O}$`;
 *  - a money sign like "$5" stays text.
 * Equations are drawn by the server (MathJax) and shown as SVG.
 */

type Part = { kind: 'text'; value: string } | { kind: 'math'; value: string; display: boolean }

function findInlineClose(text: string, from: number) {
  for (let j = from; j < text.length; j++) {
    if (text[j] === '\\') {
      j++
      continue
    }
    if (text[j] === '$') return j
    if (text[j] === '\n') return -1
  }
  return -1
}

/** Split text into plain text and equations (pandoc's rule: `$` hugging non-space on both ends). Same as the web. */
export function splitMath(text: string): Part[] {
  const out: Part[] = []
  let buf = ''
  let i = 0
  while (i < text.length) {
    const ch = text[i]
    if (ch === '\\' && text[i + 1] === '$') {
      buf += '$'
      i += 2
      continue
    }
    if (ch === '$') {
      const display = text[i + 1] === '$'
      const open = display ? 2 : 1
      const close = display ? text.indexOf('$$', i + 2) : findInlineClose(text, i + 1)
      const body = close > -1 ? text.slice(i + open, close) : ''
      const ok = close > -1 && body.trim() !== '' && (display || (!/^\s/.test(body) && !/\s$/.test(body) && !/^\d/.test(text[close + 1] ?? '')))
      if (ok) {
        if (buf) out.push({ kind: 'text', value: buf })
        buf = ''
        out.push({ kind: 'math', value: body.trim(), display })
        i = close + open
        continue
      }
    }
    buf += ch
    i++
  }
  if (buf) out.push({ kind: 'text', value: buf })
  return out
}

export const hasMath = (text: string | null | undefined) => !!text && splitMath(text).some((p) => p.kind === 'math')

type Drawn = { svg: string; w: number; h: number; d: number } | null
const drawn = new Map<string, Drawn>()
const keyOf = (tex: string, display: boolean) => `${display ? 'D' : 'I'}${tex}`

/** Draw these equations (cached for the session). */
export function useEquations(items: { tex: string; display: boolean }[]) {
  const missing = items.filter((it) => !drawn.has(keyOf(it.tex, it.display)))
  const sig = missing.map((m) => keyOf(m.tex, m.display)).join('\u0000')
  const q = useQuery({
    queryKey: ['equations', sig],
    enabled: missing.length > 0,
    staleTime: Infinity,
    gcTime: 60 * 60 * 1000,
    retry: 1,
    queryFn: async () => {
      const out = await post<Drawn[]>('/staff/question-tools/render-math', { items: missing })
      missing.forEach((m, i) => drawn.set(keyOf(m.tex, m.display), out[i] ?? null))
      return true
    },
  })
  return { ready: !missing.length || q.isSuccess, failed: q.isError, get: (tex: string, display: boolean) => drawn.get(keyOf(tex, display)) }
}

/** Text with equations. `size` is the font size (equations scale to it). */
export function MathText({ text, size = 16, style, color }: { text: string; size?: number; style?: StyleProp<TextStyle>; color?: string }) {
  const c = useColors()
  const ink = color ?? c.text
  const parts = useMemo(() => splitMath(text ?? ''), [text])
  const maths = parts.filter((p): p is Extract<Part, { kind: 'math' }> => p.kind === 'math').map((p) => ({ tex: p.value, display: p.display }))
  const eq = useEquations(maths)
  // Arabic text: words and equations flow from the right.
  const row = rowFor(text)

  if (!maths.length) return <Txt style={[{ fontSize: size, lineHeight: Math.round(size * 1.45), color: ink }, style]}>{text}</Txt>

  // MathJax sizes in ex; about half the font size.
  const ex = size * 0.45
  const items: React.ReactNode[] = []
  let k = 0
  const word = (w: string, gap: boolean) =>
    items.push(
      <Txt key={k++} style={[{ fontSize: size, lineHeight: Math.round(size * 1.45), color: ink, [row.gapSide]: gap ? size * 0.28 : 0 }, style]}>
        {w}
      </Txt>,
    )
  let gap = false
  for (const p of parts) {
    if (p.kind === 'text') {
      p.value.split('\n').forEach((line, li) => {
        if (li > 0) {
          items.push(<View key={k++} style={{ width: '100%', height: 0 }} />)
          gap = false
        }
        for (const m of line.matchAll(/(\s*)(\S+)/g)) {
          word(m[2], gap || !!m[1])
          gap = false
        }
        if (/\s$/.test(line)) gap = true
      })
      continue
    }
    const d = eq.get(p.value, p.display)
    if (!d) {
      // Not drawn (yet, or offline): show what was typed.
      word(eq.ready ? p.value : '…', gap)
      gap = false
      continue
    }
    const w = d.w * ex
    const h = d.h * ex
    const node = (
      // Rows line up at the bottom; the text baseline sits about 0.38 × size above that,
      // and the equation hangs d below its own baseline.
      <View key={k++} style={{ [row.gapSide]: gap ? size * 0.28 : 0, transform: [{ translateY: d.d * ex - size * 0.38 }] }}>
        <SvgXml xml={d.svg} width={w} height={h} color={ink} />
      </View>
    )
    if (p.display) {
      items.push(<View key={k++} style={{ width: '100%', height: 0 }} />)
      items.push(
        <View key={k++} style={{ width: '100%', alignItems: 'center', marginVertical: size * 0.3 }}>
          <SvgXml xml={d.svg} width={w} height={h} color={ink} />
        </View>,
      )
      items.push(<View key={k++} style={{ width: '100%', height: 0 }} />)
    } else items.push(node)
    gap = false
  }
  return <View style={{ flexDirection: row.direction, flexWrap: 'wrap', alignItems: 'flex-end', rowGap: 2 }}>{items}</View>
}
