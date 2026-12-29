/**
 * One pure function per diagram type: (params, options) → SVG.
 * Black line art, strokes only, nothing written inside pictures.
 */
import type { ParamsOf } from './schema'
import { ANSWER, GUIDE, INK, LATIN_METRICS, MAX_W, SIZES, answerStyle, box, dot, icon, labelFor, line, seeded, text, textRun, textWidth, wrap } from './svg'
import type { RenderOptions, Rendered } from './svg'

/* ── picture_sum ───────────────────────────────────────────────────── */

export function pictureSum(p: ParamsOf<'picture_sum'>, o: RenderOptions): Rendered {
  const size = SIZES[p.iconSize]
  const gap = Math.round(size * 0.25)
  const sym = Math.max(26, Math.round(size * 0.8))
  const ans = answerStyle(o)
  const value = p.op === '+' ? p.a + p.b : p.a - p.b

  // A group of n pictures, at most perRow per row, the short last row centred.
  const group = (n: number) => {
    const cols = Math.max(1, Math.min(n, p.perRow))
    const rows = Math.max(1, Math.ceil(n / p.perRow))
    return { n, cols, rows, w: cols * size + (cols - 1) * gap, h: rows * size + (rows - 1) * gap }
  }
  const ga = group(p.a)
  const gb = group(p.b)
  const boxSize = Math.round(Math.max(size * 1.15, 40))
  const symW = sym * 0.9
  const height = Math.max(ga.h, gb.h, boxSize)
  const mid = height / 2
  let x = 0
  let body = ''
  const draw = (g: ReturnType<typeof group>, id: string) => {
    const top = mid - g.h / 2
    for (let i = 0; i < g.n; i++) {
      const row = Math.floor(i / p.perRow)
      const inRow = Math.min(p.perRow, g.n - row * p.perRow)
      const rowLeft = x + (g.w - (inRow * size + (inRow - 1) * gap)) / 2
      body += icon(id, rowLeft + (i % p.perRow) * (size + gap), top + row * (size + gap), size)
    }
    x += g.w
  }
  const symbol = (s: string) => {
    x += gap * 1.5
    body += text(s, x + symW / 2, mid + sym * 0.35, sym, { anchor: 'middle' })
    x += symW + gap * 1.5
  }
  draw(ga, p.icon)
  symbol(p.op === '+' ? '+' : '−')
  draw(gb, p.iconB ?? p.icon)
  symbol('=')
  if (p.answer === 'box' && ans.lines) body += box(x, mid - boxSize / 2, boxSize, boxSize, { width: 2 })
  else if (ans.lines) body += line(x, mid + sym * 0.4, x + boxSize, mid + sym * 0.4, { width: 2 })
  if (ans.show) body += text(String(value), x + boxSize / 2, mid + sym * 0.35, sym, { anchor: 'middle', colour: ans.colour })
  x += boxSize
  return wrap(body, x, height)
}

/* ── vertical_op ───────────────────────────────────────────────────── */

export function verticalOp(p: ParamsOf<'vertical_op'>, o: RenderOptions): Rendered {
  const F = 26
  const cw = 19
  const rowH = 34
  const ans = answerStyle(o)
  const results = p.items.map((it) => (it.op === '+' ? it.a + it.b : it.op === '-' ? it.a - it.b : it.a * it.b))
  const cols = Math.max(...p.items.map((it, i) => Math.max(String(it.a).length, String(it.b).length, String(results[i]).length)), p.header === 'HTU' ? 3 : p.header === 'TU' ? 2 : 1)
  const labelW = p.labels === 'none' ? 0 : p.labels === 'letter' ? 34 : 28
  const itemW = labelW + (cols + 1) * cw + 8
  const headH = p.header === 'none' ? 0 : 26
  const itemH = headH + rowH * 3 + 14
  const gapX = 34
  const gapY = 22
  const perRow = Math.min(p.perRow, Math.max(1, Math.floor((MAX_W + gapX) / (itemW + gapX))))
  let body = ''

  p.items.forEach((it, i) => {
    const x0 = (i % perRow) * (itemW + gapX)
    const y0 = Math.floor(i / perRow) * (itemH + gapY)
    const right = x0 + labelW + (cols + 1) * cw
    const digits = (n: number, baseline: number, colour = INK) => {
      const s = String(n)
      for (let k = 0; k < s.length; k++) body += text(s[s.length - 1 - k], right - cw / 2 - k * cw, baseline, F, { anchor: 'middle', colour })
    }
    if (labelW) body += text(labelFor(p.labels === 'letter' ? 'letter' : 'number', i), x0, y0 + headH + rowH * 0.8, 18)
    if (p.header !== 'none') {
      const heads = p.header === 'HTU' ? ['H', 'T', 'U'] : ['T', 'U']
      heads.forEach((h, k) => (body += text(h, right - cw / 2 - (heads.length - 1 - k) * cw, y0 + 18, 18, { anchor: 'middle', bold: true })))
    }
    const b1 = y0 + headH + rowH * 0.8
    const b2 = b1 + rowH
    digits(it.a, b1)
    digits(it.b, b2)
    body += text(it.op === '-' ? '−' : it.op, x0 + labelW + cw / 2, b2, F, { anchor: 'middle' })
    const lineL = x0 + labelW
    body += line(lineL, b2 + 9, right, b2 + 9, { width: 2 })
    const b3 = b2 + rowH + 4
    const worked = p.example && i === 0
    if (ans.lines || worked) {
      body += line(lineL, b3 + 9, right, b3 + 9, { width: 2 })
      body += line(lineL, b3 + 13, right, b3 + 13, { width: 2 })
    }
    if (worked) digits(results[i], b3)
    else if (ans.show) digits(results[i], b3, ans.colour)
  })
  const rows = Math.ceil(p.items.length / perRow)
  return wrap(body, Math.min(p.items.length, perRow) * (itemW + gapX) - gapX, rows * (itemH + gapY) - gapY)
}

/* ── trace_row ─────────────────────────────────────────────────────── */

const TRACE_EM = { S: 48, M: 72, L: 96 } as const

export function traceRow(p: ParamsOf<'trace_row'>): Rendered {
  const em = TRACE_EM[p.size]
  const word = p.text.trim()
  const arabic = /[\u0600-\u06FF]/.test(word)
  // Guide heights (per 1000 of the letter size). Room below the baseline for g, y and Arabic tails.
  const m = arabic ? { asc: 720, x: 360, desc: 380 } : { asc: LATIN_METRICS.capHeight, x: LATIN_METRICS.xHeight, desc: Math.min(-LATIN_METRICS.descender, 260) }
  const s = em / 1000
  const top = m.asc * s + em * 0.12
  const bandH = top + m.desc * s + em * 0.1
  const unitW = Math.max(textWidth(word, em, true), textWidth(word, em))
  const gap = em * 0.45
  const total = p.copies + (p.model ? 1 : 0)
  const perRow = Math.max(1, Math.floor((MAX_W + gap) / (unitW + gap)))
  const rows = Math.ceil(total / perRow)
  const rowGap = em * 0.25
  const width = Math.min(total, perRow) * (unitW + gap) - gap
  const dotStroke = Math.max(1.6, em * 0.028)
  let body = ''
  for (let r = 0; r < rows; r++) {
    const baseline = r * (bandH + rowGap) + top
    // Writing guides: top line, dashed middle line, baseline.
    body += line(0, baseline - m.asc * s, width, baseline - m.asc * s, { colour: GUIDE, width: 1 })
    if (p.midline) body += line(0, baseline - m.x * s, width, baseline - m.x * s, { colour: GUIDE, width: 1, dash: '6 6' })
    if (p.baseline) body += line(0, baseline, width, baseline, { colour: GUIDE, width: 1.5 })
  }
  for (let i = 0; i < total; i++) {
    const r = Math.floor(i / perRow)
    const k = i % perRow
    const baseline = r * (bandH + rowGap) + top
    // Arabic rows run right to left, so the model is on the right.
    const cell = arabic ? width - (k + 1) * (unitW + gap) + gap : k * (unitW + gap)
    const isModel = p.model && i === 0
    const run = textRun(word, cell + unitW / 2, baseline, em, { anchor: 'middle', bold: isModel })
    if (!run.d) continue
    if (isModel) body += `<path d="${run.d}" fill="${INK}"/>`
    else {
      body += `<path d="${run.d}" fill="none" stroke="${INK}" stroke-width="${dotStroke.toFixed(2)}" stroke-linecap="round" stroke-linejoin="round" stroke-dasharray="0.1 ${(em * 0.075).toFixed(2)}"/>`
      if (p.startDot) for (const [sx, sy] of run.starts) body += dot(sx, sy, Math.max(2.5, em * 0.04), ANSWER)
    }
  }
  return wrap(body, width, rows * (bandH + rowGap) - rowGap)
}

/* ── match_pairs ───────────────────────────────────────────────────── */

/** Whether order is a shuffle of 0..n-1 with no item level with its own match. */
export function isDerangement(order: number[] | undefined, n: number): order is number[] {
  if (!order || order.length !== n) return false
  const seen = new Set(order)
  return seen.size === n && order.every((v, i) => v >= 0 && v < n && v !== i)
}

/** A shuffle with no item level with its match (the same seed gives the same shuffle). */
export function derange(n: number, seed: string): number[] {
  const rnd = seeded(seed)
  for (;;) {
    const a = Array.from({ length: n }, (_, i) => i)
    for (let i = n - 1; i > 0; i--) {
      const j = Math.floor(rnd() * (i + 1))
      ;[a[i], a[j]] = [a[j], a[i]]
    }
    if (isDerangement(a, n)) return a
  }
}

export function matchPairs(p: ParamsOf<'match_pairs'>, o: RenderOptions, id: string): Rendered {
  const n = p.pairs.length
  const order = isDerangement(p.order, n) ? p.order : derange(n, id)
  const pic = 44
  const F = 22
  const rowH = 60
  const itemW = (x: { icon?: string; text?: string }) => (x.icon ? pic : textWidth(x.text ?? '', F))
  const leftW = Math.max(...p.pairs.map((q) => itemW(q.left)))
  const rightW = Math.max(...p.pairs.map((q) => itemW(q.right)))
  const dotL = leftW + 18
  const dotR = dotL + 170
  const rightX = dotR + 18
  const draw = (x: { icon?: string; text?: string }, left: number, mid: number, alignRight: boolean, colW: number) => {
    if (x.icon) return icon(x.icon, alignRight ? left + colW - pic : left, mid - pic / 2, pic)
    return text(x.text ?? '', alignRight ? left + colW : left, mid + F * 0.35, F, { anchor: alignRight ? 'end' : 'start' })
  }
  let body = ''
  p.pairs.forEach((q, row) => {
    const mid = row * rowH + rowH / 2
    body += draw(q.left, 0, mid, true, leftW) + dot(dotL, mid, 4.5)
    body += dot(dotR, mid, 4.5) + draw(p.pairs[order[row]].right, rightX, mid, false, rightW)
  })
  if (o.copy === 'teacher') {
    // The answer: each left item joined to the row where its match was printed.
    p.pairs.forEach((_, i) => {
      const row = order.indexOf(i)
      body += line(dotL, i * rowH + rowH / 2, dotR, row * rowH + rowH / 2, { colour: ANSWER, width: 2 })
    })
  }
  return wrap(body, rightX + rightW, n * rowH)
}

/* ── picture_label ─────────────────────────────────────────────────── */

export function pictureLabel(p: ParamsOf<'picture_label'>, o: RenderOptions): Rendered {
  const size = Math.round(SIZES[p.iconSize] * 1.5)
  const ans = answerStyle(o)
  const F = 22
  const boxW = 26
  const longest = Math.max(4, ...p.items.map((it) => Array.from(it.answer).length))
  const cellW = Math.max(size * 1.9, p.boxes ? longest * boxW + 16 : 130)
  const perRow = Math.min(p.perRow, Math.max(1, Math.floor(MAX_W / cellW)))
  const cellH = size + 42
  let body = ''
  p.items.forEach((it, i) => {
    const cx = (i % perRow) * cellW + cellW / 2
    const y0 = Math.floor(i / perRow) * cellH
    body += icon(it.icon, cx - size / 2, y0, size)
    const lineY = y0 + size + 28
    if (p.boxes) {
      const letters = Array.from(it.answer.trim() || '    ')
      const left = cx - (letters.length * boxW) / 2
      letters.forEach((ch, k) => {
        if (ans.lines) body += box(left + k * boxW, lineY - boxW + 4, boxW, boxW, { width: 1.5 })
        if (ans.show && ch.trim()) body += text(ch, left + k * boxW + boxW / 2, lineY - 3, F, { anchor: 'middle', colour: ans.colour })
      })
    } else {
      if (ans.lines) body += line(cx - cellW * 0.38, lineY, cx + cellW * 0.38, lineY, { width: 1.5 })
      if (ans.show) body += text(it.answer, cx, lineY - 6, F, { anchor: 'middle', colour: ans.colour })
    }
  })
  const rows = Math.ceil(p.items.length / perRow)
  return wrap(body, Math.min(p.items.length, perRow) * cellW, rows * cellH)
}

/* ── answer_lines ──────────────────────────────────────────────────── */

export function answerLines(p: ParamsOf<'answer_lines'>, o: RenderOptions): Rendered {
  const ans = answerStyle(o)
  // Say-it questions print nothing to write on.
  if ((o.answerMode ?? 'write') === 'oral_answer') return wrap('', 0, 0, 0)
  const F = 18
  const colW = p.columns === 2 ? (MAX_W - 30) / 2 : MAX_W
  const labelW = p.labels === 'none' ? 0 : 34
  const perCol = Math.ceil(p.count / p.columns)
  const rowH = ans.lines ? p.gap : Math.max(28, F * 1.6)
  let body = ''
  for (let i = 0; i < p.count; i++) {
    const col = p.columns === 2 ? Math.floor(i / perCol) : 0
    const row = p.columns === 2 ? i % perCol : i
    const x0 = col * (colW + 30)
    const y = row * rowH + rowH - 6
    if (labelW) body += text(labelFor(p.labels, i), x0, y - 4, F)
    if (ans.lines) body += line(x0 + labelW, y, x0 + colW, y, { width: 1.2 })
    const a = p.answers[i] as string | undefined
    if (ans.show && a) body += text(a, x0 + labelW + 6, y - 6, F, { colour: ans.colour })
  }
  return wrap(body, p.columns === 2 ? MAX_W : colW, perCol * rowH)
}
