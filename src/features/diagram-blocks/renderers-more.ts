/**
 * Renderers for the stage 4 types: (params, options, id) → SVG.
 * Same rules as renderers.ts: black line art, strokes only, nothing written inside pictures,
 * answers only where the copy and answer mode allow (teacher's copy in blue).
 */
import type { ParamsOf } from './schema'
import { GUIDE, INK, MAX_W, SIZES, answerStyle, box, dottedPath, icon, line, seeded, strokePath, text, textWidth, wrap } from './svg'
import type { RenderOptions, Rendered } from './svg'

const r1 = (n: number) => Math.round(n * 10) / 10

/** Indices 0..n-1 in a repeatable random order (from the block id). */
function shuffled(n: number, seed: string): number[] {
  const rnd = seeded(seed)
  const a = Array.from({ length: n }, (_, i) => i)
  for (let i = n - 1; i > 0; i--) {
    const j = Math.floor(rnd() * (i + 1))
    ;[a[i], a[j]] = [a[j], a[i]]
  }
  return a
}

/** Up to `count` positions out of 1..n-1 (the first is always shown), the same each time for a block. */
export function pickHidden(n: number, count: number, seed: string): number[] {
  return shuffled(Math.max(0, n - 1), seed)
    .slice(0, Math.min(count, n - 1))
    .map((i) => i + 1)
    .sort((a, b) => a - b)
}

/** A number in words (British style, as taught in Nigeria): 21 → twenty-one, 105 → one hundred and five. */
export function numberInWords(n: number): string {
  const ones = ['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve', 'thirteen', 'fourteen', 'fifteen', 'sixteen', 'seventeen', 'eighteen', 'nineteen']
  const tens = ['', '', 'twenty', 'thirty', 'forty', 'fifty', 'sixty', 'seventy', 'eighty', 'ninety']
  if (n < 20) return ones[n]
  if (n < 100) return tens[Math.floor(n / 10)] + (n % 10 ? `-${ones[n % 10]}` : '')
  if (n < 1000) return `${ones[Math.floor(n / 100)]} hundred${n % 100 ? ` and ${numberInWords(n % 100)}` : ''}`
  return 'one thousand'
}

/** Tally sticks for n, in groups of five (four and a slash). Returns the SVG and its width. */
function tallies(n: number, x: number, top: number, h: number, style: 'plain' | 'gate' | 'bundle' = 'gate', colour = INK): { svg: string; w: number } {
  const gap = 9
  let svg = ''
  if (n <= 0) return { svg, w: 0 }
  if (style === 'bundle' && n === 10) {
    // Ten sticks tied together.
    for (let i = 0; i < 10; i++) svg += line(x + i * 5, top, x + i * 5, top + h, { colour, width: 2 })
    svg += box(x - 4, top + h * 0.42, 53, h * 0.16, { colour, width: 2, rx: 3 })
    return { svg, w: 49 }
  }
  if (style !== 'gate') {
    for (let i = 0; i < n; i++) svg += line(x + i * gap, top, x + i * gap, top + h, { colour, width: 2 })
    return { svg, w: (n - 1) * gap + 2 }
  }
  // Gates: four sticks, the fifth across them, then a space before the next group.
  const groupW = 3 * gap + 18
  let end = x
  for (let i = 0; i < n; i++) {
    const g = Math.floor(i / 5)
    const k = i % 5
    const gx = x + g * groupW
    if (k === 4) {
      svg += line(gx - 4, top + h * 0.78, gx + 3 * gap + 4, top + h * 0.22, { colour, width: 2 })
      end = Math.max(end, gx + 3 * gap + 4)
    } else {
      svg += line(gx + k * gap, top, gx + k * gap, top + h, { colour, width: 2 })
      end = Math.max(end, gx + k * gap)
    }
  }
  return { svg, w: end - x + 2 }
}

/* ── trace_lines ───────────────────────────────────────────────────── */

const BAND = { S: 40, M: 56, L: 72 } as const

/** Path for a pattern between x0 and x1, from the top line t to the baseline b. */
function patternPath(kind: ParamsOf<'trace_lines'>['pattern'], x0: number, x1: number, t: number, b: number): string {
  const h = b - t
  const mid = (t + b) / 2
  const P = h * 0.8
  let d = ''
  switch (kind) {
    case 'straight':
      return `M${r1(x0)} ${r1(mid)}L${r1(x1)} ${r1(mid)}`
    case 'standing':
      for (let x = x0; x <= x1; x += P * 0.55) d += `M${r1(x)} ${r1(t)}L${r1(x)} ${r1(b)}`
      return d
    case 'slant':
      for (let x = x0; x + h * 0.5 <= x1; x += P * 0.55) d += `M${r1(x)} ${r1(b)}L${r1(x + h * 0.5)} ${r1(t)}`
      return d
    case 'curve':
      // Humps: ∩∩∩
      d = `M${r1(x0)} ${r1(b)}`
      for (let x = x0; x + P <= x1; x += P) d += `Q${r1(x + P / 2)} ${r1(2 * t - b)} ${r1(x + P)} ${r1(b)}`
      return d
    case 'zigzag':
      d = `M${r1(x0)} ${r1(b)}`
      for (let x = x0, up = true; x + P / 2 <= x1; x += P / 2, up = !up) d += `L${r1(x + P / 2)} ${r1(up ? t : b)}`
      return d
    case 'wave': {
      const amp = h / 2
      d = `M${r1(x0)} ${r1(mid)}`
      for (let x = x0, up = true; x + P / 2 <= x1; x += P / 2, up = !up) d += `Q${r1(x + P / 4)} ${r1(up ? mid - amp * 2 : mid + amp * 2)} ${r1(x + P / 2)} ${r1(mid)}`
      return d
    }
    case 'loops':
      d = `M${r1(x0)} ${r1(b)}`
      for (let x = x0; x + P <= x1; x += P) d += `C${r1(x + P * 0.9)} ${r1(b)} ${r1(x + P * 0.85)} ${r1(t)} ${r1(x + P * 0.55)} ${r1(t)}C${r1(x + P * 0.25)} ${r1(t)} ${r1(x + P * 0.3)} ${r1(b)} ${r1(x + P)} ${r1(b)}`
      return d
    case 'circles': {
      const r = h / 2
      for (let x = x0; x + 2 * r <= x1; x += 2 * r + h * 0.35) d += `M${r1(x)} ${r1(mid)}a${r1(r)} ${r1(r)} 0 1 0 ${r1(2 * r)} 0a${r1(r)} ${r1(r)} 0 1 0 ${r1(-2 * r)} 0`
      return d
    }
  }
}

export function traceLines(p: ParamsOf<'trace_lines'>): Rendered {
  const H = BAND[p.size]
  const gap = 20
  const W = MAX_W
  const dotW = Math.max(2.2, H * 0.06)
  let body = ''
  for (let r = 0; r < p.rows; r++) {
    const t = r * (H + gap)
    const b = t + H
    body += line(0, t, W, t, { colour: GUIDE, width: 1 }) + line(0, b, W, b, { colour: GUIDE, width: 1.5 })
    const split = p.model ? H * 2.2 : 0
    if (p.model) body += strokePath(patternPath(p.pattern, 4, split, t + 3, b - 3), dotW * 1.1)
    body += dottedPath(patternPath(p.pattern, p.model ? split + H * 0.45 : 4, W - 4, t + 3, b - 3), dotW, H * 0.12)
  }
  return wrap(body, W, p.rows * (H + gap) - gap)
}

/* ── trace_shape ───────────────────────────────────────────────────── */

const SHAPE_PX = { S: 110, M: 160, L: 220 } as const

export function traceShape(p: ParamsOf<'trace_shape'>): Rendered {
  const s = SHAPE_PX[p.size]
  const gap = 28
  const perRow = Math.max(1, Math.floor((MAX_W + gap) / (s + gap)))
  let body = ''
  for (let i = 0; i < p.count; i++) body += icon(p.icon, (i % perRow) * (s + gap), Math.floor(i / perRow) * (s + gap), s, INK, { strokePx: 3, dotGap: 9 })
  const rows = Math.ceil(p.count / perRow)
  return wrap(body, Math.min(p.count, perRow) * (s + gap) - gap, rows * (s + gap) - gap)
}

/* ── picture_subtract ──────────────────────────────────────────────── */

export function pictureSubtract(p: ParamsOf<'picture_subtract'>, o: RenderOptions): Rendered {
  const size = SIZES[p.iconSize]
  const gap = Math.round(size * 0.3)
  const ans = answerStyle(o)
  const perRow = Math.min(p.perRow, Math.max(1, Math.floor((MAX_W + gap) / (size + gap))))
  let body = ''
  for (let i = 0; i < p.total; i++) {
    const x = (i % perRow) * (size + gap)
    const y = Math.floor(i / perRow) * (size + gap)
    body += icon(p.icon, x, y, size)
    // Worked example: the ones taken away are crossed out.
    if (p.crossOut && i >= p.total - p.take) body += line(x - 2, y - 2, x + size + 2, y + size + 2, { width: 2.5 }) + line(x + size + 2, y - 2, x - 2, y + size + 2, { width: 2.5 })
  }
  const rows = Math.ceil(p.total / perRow)
  const F = 26
  const y = rows * (size + gap) + F
  const expr = `${p.total} − ${p.take} =`
  const ew = textWidth(expr, F)
  body += text(expr, 0, y, F)
  const lx = ew + 12
  if (ans.lines) body += line(lx, y + 4, lx + 70, y + 4, { width: 2 })
  if (ans.show) body += text(String(p.total - p.take), lx + 35, y, F, { anchor: 'middle', colour: ans.colour })
  return wrap(body, Math.max(Math.min(p.total, perRow) * (size + gap) - gap, lx + 70), y + 8)
}

/* ── count_objects ─────────────────────────────────────────────────── */

export function countObjects(p: ParamsOf<'count_objects'>, o: RenderOptions, id: string): Rendered {
  const size = SIZES[p.iconSize]
  const ans = answerStyle(o)
  const boxS = 52
  let body = ''
  let w: number
  let h: number
  if (p.layout === 'row') {
    const gap = Math.round(size * 0.3)
    const perRow = Math.max(1, Math.floor((MAX_W - boxS - 30 + gap) / (size + gap)))
    for (let i = 0; i < p.count; i++) body += icon(p.icon, (i % perRow) * (size + gap), Math.floor(i / perRow) * (size + gap), size)
    w = Math.min(p.count, perRow) * (size + gap) - gap
    h = Math.ceil(p.count / perRow) * (size + gap) - gap
  } else {
    // Scattered: a loose grid with each picture nudged a little, the same every time for this block.
    const cell = size * 1.55
    const cols = Math.min(Math.max(2, Math.ceil(Math.sqrt(p.count * 1.8))), Math.floor((MAX_W - boxS - 30) / cell))
    const rows = Math.ceil((p.count * 1.4) / cols)
    const rnd = seeded(`${id}-scatter`)
    const spots = shuffled(cols * rows, id)
      .slice(0, p.count)
      .map((c) => [(c % cols) * cell + (rnd() - 0.5) * size * 0.4, Math.floor(c / cols) * cell + (rnd() - 0.5) * size * 0.4])
    // Start at the top-left edge, whichever cells were picked.
    const minX = Math.min(...spots.map((q) => q[0]))
    const minY = Math.min(...spots.map((q) => q[1]))
    for (const [x, y] of spots) body += icon(p.icon, x - minX, y - minY, size)
    w = Math.max(...spots.map((q) => q[0])) - minX + size
    h = Math.max(...spots.map((q) => q[1])) - minY + size
  }
  const bx = w + 30
  const by = h / 2 - boxS / 2
  if (ans.lines) body += box(bx, by, boxS, boxS, { width: 2 })
  if (ans.show) body += text(String(p.count), bx + boxS / 2, by + boxS * 0.72, 30, { anchor: 'middle', colour: ans.colour })
  return wrap(body, bx + boxS, Math.max(h, boxS))
}

/* ── tally_sum ─────────────────────────────────────────────────────── */

export function tallySum(p: ParamsOf<'tally_sum'>, o: RenderOptions): Rendered {
  const ans = answerStyle(o)
  const F = 32
  const colW = 96
  const rowH = 118
  const boxS = 50
  let body = ''
  p.items.forEach((it, i) => {
    const y0 = i * rowH
    const base = y0 + 38
    const worked = p.example && i === 0
    const cols = [0, colW, colW * 2, colW * 3]
    body += text(String(it.a), cols[0] + colW / 2, base, F, { anchor: 'middle' })
    body += text('+', cols[1] - 0, base, F, { anchor: 'middle' })
    body += text(String(it.b), cols[1] + colW / 2, base, F, { anchor: 'middle' })
    body += text('=', cols[2] - 0, base, F, { anchor: 'middle' })
    const bx = cols[2] + colW / 2 - boxS / 2
    if (ans.lines || worked) body += box(bx, base - boxS + 10, boxS, boxS, { width: 2 })
    if (worked) body += text(String(it.a + it.b), bx + boxS / 2, base, F, { anchor: 'middle' })
    else if (ans.show) body += text(String(it.a + it.b), bx + boxS / 2, base, F, { anchor: 'middle', colour: ans.colour })
    // Under each number: the tallies (worked example, or to count), or an empty box to draw them in.
    const top = base + 16
    const under = (n: number, cx: number) => {
      if (worked || p.under === 'tallies') {
        const t = tallies(n, 0, top, 38)
        body += `<g transform="translate(${r1(cx - t.w / 2)} 0)">${t.svg}</g>`
      } else if (ans.lines) body += box(cx - 36, top, 72, 42, { width: 1.5 })
    }
    under(it.a, cols[0] + colW / 2)
    under(it.b, cols[1] + colW / 2)
    if (worked) {
      const t = tallies(it.a + it.b, 0, top, 38)
      body += `<g transform="translate(${r1(bx + boxS / 2 - t.w / 2)} 0)">${t.svg}</g>`
    }
  })
  return wrap(body, colW * 3, p.items.length * rowH - 14)
}

/* ── tally_count ───────────────────────────────────────────────────── */

export function tallyCount(p: ParamsOf<'tally_count'>, o: RenderOptions): Rendered {
  const ans = answerStyle(o)
  const H = 44
  const rowH = 70
  const F = 28
  let body = ''
  let width = 0
  p.rows.forEach((groups, r) => {
    const top = r * rowH
    let x = 0
    groups.forEach((n, g) => {
      if (g > 0) x += 40
      const t = tallies(n, x, top, H, p.style)
      body += t.svg
      x += t.w
    })
    x += 22
    body += text('=', x, top + H * 0.75, F)
    x += 30
    if (ans.lines) body += line(x, top + H, x + 70, top + H, { width: 2 })
    if (ans.show) body += text(String(groups.reduce((a, b) => a + b, 0)), x + 35, top + H * 0.85, F, { anchor: 'middle', colour: ans.colour })
    width = Math.max(width, x + 70)
  })
  return wrap(body, width, p.rows.length * rowH - (rowH - H))
}

/* ── tens_units ────────────────────────────────────────────────────── */

export function tensUnits(p: ParamsOf<'tens_units'>, o: RenderOptions): Rendered {
  const ans = answerStyle(o)
  const F = 24
  const rowH = p.bundles ? 70 : 46
  const blank = 54
  const rows: { n: number; worked: boolean }[] = [...(p.example ? [{ n: 10, worked: true }] : []), ...p.numbers.map((n) => ({ n, worked: false }))]
  let body = ''
  let width = 0
  rows.forEach(({ n, worked }, i) => {
    const base = i * rowH + 30
    let x = 0
    const slot = (value: number) => {
      if (ans.lines || worked) body += line(x, base + 4, x + blank, base + 4, { width: 1.5 })
      if (worked) body += text(String(value), x + blank / 2, base, F, { anchor: 'middle' })
      else if (ans.show) body += text(String(value), x + blank / 2, base, F, { anchor: 'middle', colour: ans.colour })
      x += blank + 8
    }
    slot(Math.floor(n / 10))
    body += text('ten', x, base, F)
    x += textWidth('ten', F) + 14
    slot(n % 10)
    const tail = `units = ${n}`
    body += text(tail, x, base, F)
    x += textWidth(tail, F)
    if (p.bundles) {
      // Bundles of ten and loose sticks for the number.
      x += 24
      for (let k = 0; k < Math.floor(n / 10); k++) {
        const t = tallies(10, x, base - 36, 46, 'bundle')
        body += t.svg
        x += t.w + 14
      }
      const t = tallies(n % 10, x, base - 36, 46, 'plain')
      body += t.svg
      x += t.w
    }
    width = Math.max(width, x)
  })
  return wrap(body, width, rows.length * rowH - rowH + 38)
}

/* ── times_table ───────────────────────────────────────────────────── */

export function timesTable(p: ParamsOf<'times_table'>, o: RenderOptions): Rendered {
  const ans = answerStyle(o)
  const F = 22
  const rowH = 36
  const n = p.upTo
  const perCol = Math.ceil(n / 2)
  const colW = (MAX_W - 40) / 2
  const read = p.mode === 'read'
  const pad = read ? 14 : 0
  let body = ''
  for (let i = 1; i <= n; i++) {
    const col = i > perCol ? 1 : 0
    const row = (i - 1) % perCol
    const x = pad + col * (colW + 40)
    const base = pad + row * rowH + 26
    const lhs = `${p.table} × ${i} =`
    body += text(lhs, x, base, F)
    const ax = x + textWidth(`${p.table} × 12 =`, F) + 12
    if (read) body += text(String(p.table * i), ax, base, F)
    else {
      if (ans.lines) body += line(ax, base + 4, ax + 70, base + 4, { width: 1.5 })
      if (ans.show) body += text(String(p.table * i), ax + 6, base, F, { colour: ans.colour })
    }
  }
  const h = perCol * rowH + pad * 2
  if (read) body += box(0, 0, MAX_W, h, { width: 2 }) + line(MAX_W / 2, 0, MAX_W / 2, h, { width: 1.5 })
  return wrap(body, MAX_W, h)
}

/* ── number_words ──────────────────────────────────────────────────── */

export function numberWords(p: ParamsOf<'number_words'>, o: RenderOptions): Rendered {
  const ans = answerStyle(o)
  const F = 22
  const rowH = 40
  const cols = p.columns
  const colW = cols === 2 ? (MAX_W - 30) / 2 : MAX_W
  const perCol = Math.ceil(p.numbers.length / cols)
  const numW = Math.max(...p.numbers.map((n) => textWidth(String(n), F))) + 16
  let body = ''
  p.numbers.forEach((n, i) => {
    const col = Math.floor(i / perCol)
    const x = col * (colW + 30)
    const base = (i % perCol) * rowH + 28
    body += text(String(n), x + numW - 16, base, F, { anchor: 'end' })
    if (ans.lines) body += line(x + numW, base + 4, x + colW, base + 4, { width: 1.2 })
    if (ans.show) body += text(numberInWords(n), x + numW + 6, base, F, { colour: ans.colour })
  })
  return wrap(body, cols === 2 ? MAX_W : colW, perCol * rowH)
}

/* ── number_grid ───────────────────────────────────────────────────── */

export function gridHidden(p: ParamsOf<'number_grid'>, id: string) {
  return pickHidden(p.length, p.hidden, `${id}-grid`)
}

export function numberGrid(p: ParamsOf<'number_grid'>, o: RenderOptions, id: string): Rendered {
  const ans = answerStyle(o)
  const values = Array.from({ length: p.length }, (_, i) => p.start + i * p.step)
  const F = 22
  const cw = Math.max(54, ...values.map((v) => textWidth(String(v), F) + 18))
  const ch = 46
  const cols = Math.min(p.columns, Math.max(1, Math.floor(MAX_W / cw)))
  const hidden = new Set(gridHidden(p, id))
  let body = ''
  values.forEach((v, i) => {
    const x = (i % cols) * cw
    const y = Math.floor(i / cols) * (ch + 10)
    body += box(x, y, cw, ch, { width: 1.5 })
    if (!hidden.has(i)) body += text(String(v), x + cw / 2, y + ch * 0.68, F, { anchor: 'middle' })
    else if (ans.show) body += text(String(v), x + cw / 2, y + ch * 0.68, F, { anchor: 'middle', colour: ans.colour })
  })
  const rows = Math.ceil(values.length / cols)
  return wrap(body, Math.min(values.length, cols) * cw, rows * (ch + 10) - 10)
}

/* ── number_line ───────────────────────────────────────────────────── */

export function lineBlanks(p: ParamsOf<'number_line'>, id: string) {
  return pickHidden(Math.floor((p.to - p.from) / p.step) + 1, p.blanks, `${id}-line`)
}

export function numberLine(p: ParamsOf<'number_line'>, o: RenderOptions, id: string): Rendered {
  const ans = answerStyle(o)
  const n = Math.floor((p.to - p.from) / p.step) + 1
  const W = MAX_W - 20
  const left = 22
  const right = W - 22
  const dx = n > 1 ? (right - left) / (n - 1) : 0
  const y = 24
  const F = n > 14 ? 15 : 19
  const blanks = new Set(lineBlanks(p, id))
  let body = line(0, y, W, y, { width: 2 })
  // Arrow heads at both ends.
  body += strokePath(`M10 ${y - 7}L0 ${y}L10 ${y + 7}M${W - 10} ${y - 7}L${W} ${y}L${W - 10} ${y + 7}`, 2)
  for (let i = 0; i < n; i++) {
    const x = left + i * dx
    const v = p.from + i * p.step
    body += line(x, y - 9, x, y + 9, { width: 2 })
    if (blanks.has(i)) {
      const bw = Math.min(dx - 4, Math.max(26, textWidth(String(v), F) + 10))
      if (ans.lines) body += box(x - bw / 2, y + 16, bw, 26, { width: 1.5 })
      if (ans.show) body += text(String(v), x, y + 35, F, { anchor: 'middle', colour: ans.colour })
    } else body += text(String(v), x, y + 35, F, { anchor: 'middle' })
  }
  return wrap(body, W, y + 46)
}

/* ── letter_box ────────────────────────────────────────────────────── */

export const lettersOf = (p: ParamsOf<'letter_box'>) =>
  Array.from(p.letters.replace(/[^a-z]/gi, '')).map((c) => (p.direction === 'lower_upper' ? c.toLowerCase() : c.toUpperCase()))
export const otherCase = (c: string) => (c === c.toLowerCase() ? c.toUpperCase() : c.toLowerCase())

export function letterBox(p: ParamsOf<'letter_box'>, o: RenderOptions): Rendered {
  const ans = answerStyle(o)
  const F = 32
  const boxS = 50
  const cellW = 40 + boxS + 30
  const rowH = boxS + 18
  const letters = lettersOf(p)
  const perRow = p.layout === 'row' ? Math.max(1, Math.floor((MAX_W + 30) / cellW)) : Math.ceil(letters.length / 6)
  const perCol = p.layout === 'column' ? Math.min(6, letters.length) : Math.ceil(letters.length / perRow)
  let body = ''
  letters.forEach((c, i) => {
    const col = p.layout === 'row' ? i % perRow : Math.floor(i / 6)
    const row = p.layout === 'row' ? Math.floor(i / perRow) : i % 6
    const x = col * cellW
    const y = row * rowH
    body += text(c, x + 18, y + boxS * 0.75, F, { anchor: 'middle' })
    if (ans.lines) body += box(x + 40, y, boxS, boxS, { width: 2 })
    if (ans.show) body += text(otherCase(c), x + 40 + boxS / 2, y + boxS * 0.75, F, { anchor: 'middle', colour: ans.colour })
  })
  const cols = p.layout === 'row' ? Math.min(letters.length, perRow) : perRow
  return wrap(body, Math.max(1, cols) * cellW - 30, Math.max(1, perCol) * rowH - 18)
}

/* ── word_builder ──────────────────────────────────────────────────── */

export function wordBuilder(p: ParamsOf<'word_builder'>, o: RenderOptions): Rendered {
  const ans = answerStyle(o)
  const F = 24
  const rowH = 44
  const cols = p.columns
  const colW = cols === 2 ? (MAX_W - 30) / 2 : MAX_W
  const perCol = Math.ceil(p.items.length / cols)
  let body = ''
  p.items.forEach((parts, i) => {
    const x = Math.floor(i / perCol) * (colW + 30)
    const base = (i % perCol) * rowH + 30
    const lhs = `${parts.map((s) => s.trim()).join(' + ')} =`
    body += text(lhs, x, base, F)
    const lx = x + textWidth(lhs, F) + 12
    const end = Math.min(x + colW, lx + 150)
    if (ans.lines) body += line(lx, base + 4, end, base + 4, { width: 1.5 })
    if (ans.show) body += text(parts.join('').replace(/\s/g, ''), lx + 8, base, F, { colour: ans.colour })
  })
  return wrap(body, cols === 2 ? MAX_W : colW, perCol * rowH)
}

/* ── missing_letter ────────────────────────────────────────────────── */

export function missingLetter(p: ParamsOf<'missing_letter'>, o: RenderOptions): Rendered {
  const ans = answerStyle(o)
  const F = 30
  const pic = 50
  const rowH = 74
  const cols = p.columns
  const colW = cols === 2 ? (MAX_W - 30) / 2 : MAX_W
  const perCol = Math.ceil(p.items.length / cols)
  let body = ''
  p.items.forEach((it, i) => {
    const x0 = Math.floor(i / perCol) * (colW + 30)
    const y0 = (i % perCol) * rowH
    let x = x0
    if (it.icon) {
      body += icon(it.icon, x, y0 + 4, pic)
      x += pic + 18
    }
    const base = y0 + 4 + pic * 0.75
    const hide = new Set(it.hide)
    Array.from(it.word).forEach((ch, k) => {
      if (hide.has(k)) {
        const w = Math.max(26, textWidth(ch, F) + 8)
        body += line(x + 2, base + 4, x + w - 2, base + 4, { width: 2 })
        if (ans.show) body += text(ch, x + w / 2, base, F, { anchor: 'middle', colour: ans.colour })
        x += w + 6
      } else {
        body += text(ch, x, base, F)
        x += textWidth(ch, F) + 4
      }
    })
  })
  return wrap(body, cols === 2 ? MAX_W : colW, perCol * rowH - 14)
}

/* ── draw_box ──────────────────────────────────────────────────────── */

/** A caption fitted to a width: the text gets smaller rather than running over. */
function caption(str: string, cx: number, base: number, maxW: number, F = 19) {
  const w = textWidth(str, F)
  const f = w > maxW ? Math.max(11, (F * maxW) / w) : F
  return text(str, cx, base, f, { anchor: 'middle' })
}

export function drawBox(p: ParamsOf<'draw_box'>): Rendered {
  const gap = 24
  const w = p.perRow === 2 ? (MAX_W - gap) / 2 : MAX_W
  const cellH = p.height + 36
  let body = ''
  p.items.forEach((it, i) => {
    const x = (i % p.perRow) * (w + gap)
    const y = Math.floor(i / p.perRow) * (cellH + 12)
    body += box(x, y, w, p.height, { width: 2 })
    if (it.caption.trim()) body += caption(it.caption.trim(), x + w / 2, y + p.height + 26, w)
  })
  const rows = Math.ceil(p.items.length / p.perRow)
  return wrap(body, p.items.length > 1 && p.perRow === 2 ? MAX_W : w, rows * (cellH + 12) - 12)
}

/* ── sentence_picture ──────────────────────────────────────────────── */

export function sentencePicture(p: ParamsOf<'sentence_picture'>, o: RenderOptions): Rendered {
  const ans = answerStyle(o)
  const F = 24
  const pic = 56
  const rowH = 76
  const stemW = textWidth(p.stem, F)
  const lineW = 190
  let body = ''
  p.items.forEach((it, i) => {
    const y0 = i * rowH
    const base = y0 + pic * 0.68
    const worked = p.example && i === 0
    body += text(p.stem, 0, base, F)
    const lx = stemW + 12
    if (ans.lines || worked) body += line(lx, base + 5, lx + lineW, base + 5, { width: 1.5 })
    if (worked) body += text(it.word, lx + 10, base, F)
    else if (ans.show) body += text(it.word, lx + 10, base, F, { colour: ans.colour })
    body += text('.', lx + lineW + 4, base, F)
    body += icon(it.icon, lx + lineW + 40, y0, pic)
  })
  return wrap(body, stemW + 12 + lineW + 40 + pic, p.items.length * rowH - (rowH - pic))
}

/* ── tables: word_table and grid_table ─────────────────────────────── */

/** A table's cells as they print: text, bold for headings, colour for answers. Word export uses this to make a real table. */
export interface TableModel {
  rows: { text: string; bold?: boolean; colour?: string }[][]
}

export function wordTableModel(p: ParamsOf<'word_table'>, o: RenderOptions): TableModel {
  const ans = answerStyle(o)
  const n = p.headers.length
  const answerCols = new Set(p.answerCols)
  return {
    rows: [
      p.headers.map((h) => ({ text: h, bold: true })),
      ...p.rows.map((r) =>
        Array.from({ length: n }, (_, c) => {
          const t = r[c] ?? ''
          if (!answerCols.has(c)) return { text: t }
          return ans.show ? { text: t, colour: ans.colour } : { text: '' }
        }),
      ),
    ],
  }
}

export function gridTableModel(p: ParamsOf<'grid_table'>, o: RenderOptions): TableModel {
  const ans = answerStyle(o)
  const n = Math.max(...p.cells.map((r) => r.length))
  return {
    rows: p.cells.map((r, ri) =>
      Array.from({ length: n }, (_, c) => {
        const cell = r[c] as (typeof r)[number] | undefined
        if (!cell) return { text: '' }
        const bold = p.header && ri === 0
        if (!cell.a) return { text: cell.t, bold }
        return ans.show ? { text: cell.t, bold, colour: ans.colour } : { text: '' }
      }),
    ),
  }
}

function drawTable(m: TableModel, o: RenderOptions): Rendered {
  const ans = answerStyle(o)
  const n = Math.max(1, ...m.rows.map((r) => r.length))
  let F = 20
  const natural = Array.from({ length: n }, (_, c) => Math.max(100, ...m.rows.map((r) => (r[c] ? textWidth(r[c].text, F, r[c].bold) + 28 : 0))))
  let total = natural.reduce((a, b) => a + b, 0)
  // Too wide: smaller text, then squeeze the columns.
  if (total > MAX_W) {
    F = Math.max(13, (F * MAX_W) / total)
    total = MAX_W
  }
  const widths = natural.map((w) => (w * total) / natural.reduce((a, b) => a + b, 0))
  // Rows to write in are taller when the child writes; read-aloud tables are compact.
  const rowH = ans.lines ? 44 : 36
  let body = ''
  let y = 0
  m.rows.forEach((r) => {
    let x = 0
    widths.forEach((w, c) => {
      const cell = r[c] as (typeof r)[number] | undefined
      if (cell?.text) body += text(cell.text, x + 12, y + rowH * 0.66, F, { bold: cell.bold, colour: cell.colour })
      x += w
    })
    y += rowH
  })
  // Borders.
  body += box(0, 0, total, y, { width: 1.8 })
  for (let k = 1; k < m.rows.length; k++) body += line(0, k * rowH, total, k * rowH, { width: k === 1 && m.rows[0].some((c) => c.bold) ? 1.8 : 1.2 })
  let x = 0
  for (let c = 0; c < widths.length - 1; c++) {
    x += widths[c]
    body += line(x, 0, x, y, { width: 1.2 })
  }
  return wrap(body, total, y)
}

export const wordTable = (p: ParamsOf<'word_table'>, o: RenderOptions) => drawTable(wordTableModel(p, o), o)
export const gridTable = (p: ParamsOf<'grid_table'>, o: RenderOptions) => drawTable(gridTableModel(p, o), o)

/* ── singular_plural_choice ────────────────────────────────────────── */

export function singularPlural(p: ParamsOf<'singular_plural_choice'>, o: RenderOptions): Rendered {
  const ans = answerStyle(o)
  const F = 22
  const rowH = 40
  const cols = p.columns
  const colW = cols === 2 ? (MAX_W - 30) / 2 : MAX_W
  const perCol = Math.ceil(p.items.length / cols)
  const head = p.choices.trim() ? 34 : 0
  let body = head ? text(`(${p.choices.trim()})`, 0, 22, 19) : ''
  const wordW = Math.max(...p.items.map((it) => textWidth(it.word, F))) + 42
  p.items.forEach((it, i) => {
    const x = Math.floor(i / perCol) * (colW + 30)
    const base = head + (i % perCol) * rowH + 28
    body += text(`${i + 1}.`, x, base, 18)
    body += text(it.word, x + 30, base, F)
    const lx = x + wordW
    if (ans.lines) body += line(lx, base + 4, Math.min(x + colW, lx + 160), base + 4, { width: 1.2 })
    if (ans.show) body += text(it.answer, lx + 6, base, F, { colour: ans.colour })
  })
  return wrap(body, cols === 2 ? MAX_W : colW, head + perCol * rowH)
}

/* ── colour_in ─────────────────────────────────────────────────────── */

const COLOUR_PX = { S: 140, M: 200, L: 270 } as const

export function colourIn(p: ParamsOf<'colour_in'>): Rendered {
  const s = COLOUR_PX[p.size]
  const capH = p.caption.trim() ? 38 : 0
  const W = Math.max(s, capH ? Math.min(MAX_W, textWidth(p.caption.trim(), 22) + 10) : 0)
  let body = icon(p.icon, (W - s) / 2, 0, s, INK, { strokePx: 3.5 })
  if (capH) body += caption(p.caption.trim(), W / 2, s + 30, MAX_W, 22)
  return wrap(body, W, s + capH)
}

/* ── fingerprint_box ───────────────────────────────────────────────── */

export function fingerprintBox(p: ParamsOf<'fingerprint_box'>): Rendered {
  const gap = 30
  const capH = p.captions.some((c) => c.trim()) ? 32 : 0
  let body = ''
  for (let i = 0; i < p.count; i++) {
    const x = i * (p.size + gap)
    body += box(x, 0, p.size, p.size, { width: 2, rx: 6 })
    const c = (p.captions[i] as string | undefined)?.trim()
    if (c) body += caption(c, x + p.size / 2, p.size + 24, p.size + gap - 6, 17)
  }
  return wrap(body, p.count * (p.size + gap) - gap, p.size + capH)
}

