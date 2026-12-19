/**
 * Ready-made diagrams for setting questions: shapes, solids, graphs, physics,
 * chemistry apparatus and biology. Each one is drawn as an SVG from a few labels
 * the teacher fills in, then saved as a picture on the question.
 * Copied from the staff web (src/components/math/diagrams.ts), without the browser-only
 * parts; the server turns the SVG into a picture. Keep the templates in step.
 */

export const W = 480
export const H = 340

export type Vals = Record<string, string | boolean>
export interface FieldDef {
  key: string
  label: string
  kind: 'text' | 'toggle' | 'select'
  def: string | boolean
  options?: [value: string, label: string][]
  /** Short hint under the box. */
  hint?: string
}
export interface Template {
  id: string
  group: string
  name: string
  fields: FieldDef[]
  draw: (v: Vals) => string
}

export const GROUPS = ['Shapes', 'Solids', 'Graphs & charts', 'Physics', 'Chemistry', 'Biology'] as const

// ── drawing helpers ──
type P = [number, number]
const INK = '#111'
const FONT = 'font-family="Arial, Helvetica, DejaVu Sans, sans-serif"'
const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
const str = (v: Vals, k: string) => String(v[k] ?? '').trim()
const on = (v: Vals, k: string) => v[k] === true

const line = (a: P, b: P, o: { dash?: boolean; w?: number; color?: string } = {}) =>
  `<line x1="${a[0]}" y1="${a[1]}" x2="${b[0]}" y2="${b[1]}" stroke="${o.color ?? INK}" stroke-width="${o.w ?? 2}"${o.dash ? ' stroke-dasharray="6 5"' : ''} stroke-linecap="round"/>`
const poly = (pts: P[], o: { fill?: string; dash?: boolean; w?: number } = {}) =>
  `<polygon points="${pts.map((p) => p.join(',')).join(' ')}" fill="${o.fill ?? 'none'}" stroke="${INK}" stroke-width="${o.w ?? 2}" stroke-linejoin="round"${o.dash ? ' stroke-dasharray="6 5"' : ''}/>`
const path = (d: string, o: { fill?: string; dash?: boolean; w?: number } = {}) =>
  `<path d="${d}" fill="${o.fill ?? 'none'}" stroke="${INK}" stroke-width="${o.w ?? 2}" stroke-linejoin="round" stroke-linecap="round"${o.dash ? ' stroke-dasharray="6 5"' : ''}/>`
const text = (p: P, s: string, o: { size?: number; anchor?: 'start' | 'middle' | 'end'; italic?: boolean; bold?: boolean } = {}) =>
  s
    ? `<text x="${p[0]}" y="${p[1]}" ${FONT} font-size="${o.size ?? 17}" text-anchor="${o.anchor ?? 'middle'}" dominant-baseline="middle"${o.italic ? ' font-style="italic"' : ''}${o.bold ? ' font-weight="bold"' : ''} fill="${INK}">${esc(s)}</text>`
    : ''
const dot = (p: P, r = 3.5, fill = INK) => `<circle cx="${p[0]}" cy="${p[1]}" r="${r}" fill="${fill}" stroke="${INK}" stroke-width="1.5"/>`
const circle = (c: P, r: number, o: { dash?: boolean; fill?: string } = {}) =>
  `<circle cx="${c[0]}" cy="${c[1]}" r="${r}" fill="${o.fill ?? 'none'}" stroke="${INK}" stroke-width="2"${o.dash ? ' stroke-dasharray="6 5"' : ''}/>`
const ellipse = (c: P, rx: number, ry: number, o: { dash?: boolean; half?: 'top' | 'bottom' } = {}) => {
  if (!o.half) return `<ellipse cx="${c[0]}" cy="${c[1]}" rx="${rx}" ry="${ry}" fill="none" stroke="${INK}" stroke-width="2"${o.dash ? ' stroke-dasharray="6 5"' : ''}/>`
  const sweep = o.half === 'bottom' ? 0 : 1
  return path(`M${c[0] - rx},${c[1]} A${rx},${ry} 0 0 ${sweep} ${c[0] + rx},${c[1]}`, { dash: o.dash })
}
/** An arrow from a to b with a filled head. */
const arrow = (a: P, b: P, o: { w?: number; dash?: boolean } = {}) => {
  const ang = Math.atan2(b[1] - a[1], b[0] - a[0])
  const h = 12
  const l: P = [b[0] - h * Math.cos(ang - 0.4), b[1] - h * Math.sin(ang - 0.4)]
  const r: P = [b[0] - h * Math.cos(ang + 0.4), b[1] - h * Math.sin(ang + 0.4)]
  return line(a, b, o) + `<polygon points="${b.join(',')} ${l.join(',')} ${r.join(',')}" fill="${INK}"/>`
}
const sub = (a: P, b: P): P => [a[0] - b[0], a[1] - b[1]]
const add = (a: P, b: P): P => [a[0] + b[0], a[1] + b[1]]
const mul = (a: P, k: number): P => [a[0] * k, a[1] * k]
const unit = (a: P): P => {
  const l = Math.hypot(a[0], a[1]) || 1
  return [a[0] / l, a[1] / l]
}
const mid = (a: P, b: P): P => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]
const centroid = (pts: P[]): P => [pts.reduce((s, p) => s + p[0], 0) / pts.length, pts.reduce((s, p) => s + p[1], 0) / pts.length]

/** A label beside side a–b, pushed away from the shape's centre. */
const sideLabel = (a: P, b: P, g: P, s: string, off = 20) => {
  const m = mid(a, b)
  const n = unit(sub(m, g))
  return text(add(m, mul(n, off)), s)
}
/** A label just outside a corner. */
const cornerLabel = (p: P, g: P, s: string) => text(add(p, mul(unit(sub(p, g)), 18)), s, { bold: true })
/** An angle arc at v between v→p and v→q, with its label. */
const angleMark = (v: P, p: P, q: P, s: string, r = 26) => {
  if (!s) return ''
  const u1 = unit(sub(p, v))
  const u2 = unit(sub(q, v))
  const cross = u1[0] * u2[1] - u1[1] * u2[0]
  const a = add(v, mul(u1, r))
  const b = add(v, mul(u2, r))
  const bis = unit(add(u1, u2))
  return path(`M${a.join(',')} A${r},${r} 0 0 ${cross > 0 ? 1 : 0} ${b.join(',')}`, { w: 1.5 }) + text(add(v, mul(bis, r + 16)), s, { size: 15 })
}
const rightMark = (v: P, p: P, q: P, k = 14) => {
  const u1 = mul(unit(sub(p, v)), k)
  const u2 = mul(unit(sub(q, v)), k)
  return path(`M${add(v, u1).join(',')} L${add(add(v, u1), u2).join(',')} L${add(v, u2).join(',')}`, { w: 1.5 })
}
/** Small marks across a side to show equal sides. */
const ticks = (a: P, b: P, n: number) => {
  const m = mid(a, b)
  const d = unit(sub(b, a))
  const nrm: P = [-d[1], d[0]]
  let out = ''
  for (let i = 0; i < n; i++) {
    const c = add(m, mul(d, (i - (n - 1) / 2) * 6))
    out += line(add(c, mul(nrm, 7)), add(c, mul(nrm, -7)), { w: 1.5 })
  }
  return out
}
const caption = (s: string) => text([W / 2, H - 14], s, { size: 15, italic: true })

// ── a small, safe maths reader for "plot y = …" ──
type Fn = (x: number) => number
export function compileExpr(src: string): Fn | null {
  const s = src
    .replace(/\s+/g, '')
    .replace(/^y=/i, '')
    .replace(/[−–]/g, '-')
    .replace(/×/g, '*')
    .replace(/÷/g, '/')
    .replace(/²/g, '^2')
    .replace(/³/g, '^3')
  if (!s) return null
  let i = 0
  const deg = Math.PI / 180
  const FNS: Record<string, Fn> = {
    sin: (x) => Math.sin(x * deg),
    cos: (x) => Math.cos(x * deg),
    tan: (x) => Math.tan(x * deg),
    sqrt: Math.sqrt,
    abs: Math.abs,
    log: Math.log10,
    ln: Math.log,
    exp: Math.exp,
  }
  const expr = (): Fn => {
    let a = term()
    while (s[i] === '+' || s[i] === '-') {
      const op = s[i++]
      const b = term()
      const p = a
      a = op === '+' ? (x) => p(x) + b(x) : (x) => p(x) - b(x)
    }
    return a
  }
  const term = (): Fn => {
    let a = unary()
    for (;;) {
      const c = s[i] as string | undefined
      if (c === '*' || c === '/') {
        i++
        const b = unary()
        const p = a
        a = c === '*' ? (x) => p(x) * b(x) : (x) => p(x) / b(x)
      } else if (c && /[0-9.x(a-z]/i.test(c)) {
        // 2x, 3(x+1), x sin x
        const b = unary()
        const p = a
        a = (x) => p(x) * b(x)
      } else return a
    }
  }
  const unary = (): Fn => {
    if (s[i] === '-') {
      i++
      const a = unary()
      return (x) => -a(x)
    }
    if (s[i] === '+') {
      i++
      return unary()
    }
    return power()
  }
  const power = (): Fn => {
    const base = primary()
    if (s[i] === '^') {
      i++
      const e = unary()
      return (x) => Math.pow(base(x), e(x))
    }
    return base
  }
  const primary = (): Fn => {
    const rest = s.slice(i)
    if (s[i] === '(') {
      i++
      const a = expr()
      if (s[i] !== ')') throw new Error('bracket')
      i++
      return a
    }
    const num = rest.match(/^(\d+(\.\d+)?|\.\d+)/)
    if (num) {
      i += num[0].length
      const v = parseFloat(num[0])
      return () => v
    }
    const fn = rest.match(/^(sin|cos|tan|sqrt|abs|log|ln|exp)/i)
    if (fn) {
      i += fn[0].length
      const f = FNS[fn[0].toLowerCase()]
      const a = primary()
      return (x) => f(a(x))
    }
    if (/^pi/i.test(rest)) {
      i += 2
      return () => Math.PI
    }
    if (s[i] === 'x' || s[i] === 'X') {
      i++
      return (x) => x
    }
    throw new Error('unknown')
  }
  try {
    const f = expr()
    return i === s.length ? f : null
  } catch {
    return null
  }
}

const num = (v: Vals, k: string, fallback: number) => {
  const n = parseFloat(str(v, k).replace(/[−–]/g, '-'))
  return Number.isFinite(n) ? n : fallback
}
const list = (s: string) =>
  s
    .split(/[,;\n]|→|->/)
    .map((x) => x.trim())
    .filter(Boolean)
/** A tidy tick step for a range (1, 2, 5, 10, …). */
const niceStep = (span: number, target = 10) => {
  const raw = span / target
  const p = Math.pow(10, Math.floor(Math.log10(raw)))
  const m = raw / p
  return (m <= 1 ? 1 : m <= 2 ? 2 : m <= 5 ? 5 : 10) * p
}
const fmt = (n: number) => String(Math.round(n * 1000) / 1000)

// ── templates ──
const vertexFields = (letters: string): FieldDef[] =>
  letters.split('').map((l, i) => ({ key: `v${i}`, label: `Corner ${i + 1}`, kind: 'text' as const, def: l }))

export const TEMPLATES: Template[] = [
  // Shapes
  {
    id: 'triangle',
    group: 'Shapes',
    name: 'Triangle',
    fields: [
      { key: 'kind', label: 'Type', kind: 'select', def: 'scalene', options: [['scalene', 'Any triangle'], ['right', 'Right-angled'], ['isosceles', 'Isosceles'], ['equilateral', 'Equilateral']] },
      ...vertexFields('ABC'),
      { key: 's0', label: 'Side AB', kind: 'text', def: '' },
      { key: 's1', label: 'Side BC', kind: 'text', def: '' },
      { key: 's2', label: 'Side CA', kind: 'text', def: '' },
      { key: 'a0', label: 'Angle at A', kind: 'text', def: '', hint: 'e.g. 60° or x' },
      { key: 'a1', label: 'Angle at B', kind: 'text', def: '' },
      { key: 'a2', label: 'Angle at C', kind: 'text', def: '' },
      { key: 'height', label: 'Show the height (dashed)', kind: 'toggle', def: false },
    ],
    draw: (v) => {
      const k = str(v, 'kind')
      const pts: P[] =
        k === 'right'
          ? [[120, 270], [380, 270], [120, 80]]
          : k === 'isosceles'
            ? [[110, 275], [370, 275], [240, 60]]
            : k === 'equilateral'
              ? [[115, 285], [365, 285], [240, 68]]
              : [[90, 270], [400, 270], [180, 70]]
      const g = centroid(pts)
      let s = poly(pts)
      if (k === 'right') s += rightMark(pts[0], pts[1], pts[2])
      if (k === 'isosceles') s += ticks(pts[1], pts[2], 1) + ticks(pts[2], pts[0], 1)
      if (k === 'equilateral') s += ticks(pts[0], pts[1], 1) + ticks(pts[1], pts[2], 1) + ticks(pts[2], pts[0], 1)
      if (on(v, 'height') && k !== 'right') {
        const foot: P = [pts[2][0], pts[0][1]]
        s += line(pts[2], foot, { dash: true }) + rightMark(foot, pts[1], pts[2], 10)
      }
      for (let i = 0; i < 3; i++) {
        const a = pts[i]
        const b = pts[(i + 1) % 3]
        const c = pts[(i + 2) % 3]
        s += cornerLabel(a, g, str(v, `v${i}`)) + sideLabel(a, b, g, str(v, `s${i}`))
        if (!(k === 'right' && i === 0)) s += angleMark(a, b, c, str(v, `a${i}`))
      }
      return s
    },
  },
  {
    id: 'quad',
    group: 'Shapes',
    name: 'Four-sided shapes',
    fields: [
      { key: 'kind', label: 'Shape', kind: 'select', def: 'rectangle', options: [['rectangle', 'Rectangle'], ['square', 'Square'], ['parallelogram', 'Parallelogram'], ['trapezium', 'Trapezium'], ['rhombus', 'Rhombus'], ['kite', 'Kite']] },
      ...vertexFields('ABCD'),
      { key: 's0', label: 'Bottom side', kind: 'text', def: '' },
      { key: 's1', label: 'Right side', kind: 'text', def: '' },
      { key: 's2', label: 'Top side', kind: 'text', def: '' },
      { key: 's3', label: 'Left side', kind: 'text', def: '' },
      { key: 'h', label: 'Height (dashed)', kind: 'text', def: '', hint: 'Leave empty for none' },
      { key: 'diag', label: 'Show the diagonals', kind: 'toggle', def: false },
    ],
    draw: (v) => {
      const k = str(v, 'kind')
      const pts: P[] =
        k === 'square'
          ? [[150, 280], [330, 280], [330, 100], [150, 100]]
          : k === 'parallelogram'
            ? [[80, 270], [330, 270], [400, 100], [150, 100]]
            : k === 'trapezium'
              ? [[70, 270], [410, 270], [320, 100], [160, 100]]
              : k === 'rhombus'
                ? [[240, 290], [380, 180], [240, 70], [100, 180]]
                : k === 'kite'
                  ? [[240, 295], [360, 140], [240, 70], [120, 140]]
                  : [[90, 270], [390, 270], [390, 110], [90, 110]]
      const g = centroid(pts)
      let s = poly(pts)
      if (k === 'rectangle' || k === 'square') pts.forEach((p, i) => (s += rightMark(p, pts[(i + 1) % 4], pts[(i + 3) % 4], 12)))
      if (k === 'square' || k === 'rhombus') pts.forEach((p, i) => (s += ticks(p, pts[(i + 1) % 4], 1)))
      if (on(v, 'diag')) s += line(pts[0], pts[2], { dash: true }) + line(pts[1], pts[3], { dash: true })
      const h = str(v, 'h')
      if (h && (k === 'parallelogram' || k === 'trapezium')) {
        const foot: P = [pts[3][0], pts[0][1]]
        s += line(pts[3], foot, { dash: true }) + rightMark(foot, pts[1], pts[3], 10) + text([pts[3][0] + 16, (pts[3][1] + foot[1]) / 2], h, { anchor: 'start' })
      }
      for (let i = 0; i < 4; i++) s += cornerLabel(pts[i], g, str(v, `v${i}`)) + sideLabel(pts[i], pts[(i + 1) % 4], g, str(v, `s${i}`))
      return s
    },
  },
  {
    id: 'circle',
    group: 'Shapes',
    name: 'Circle',
    fields: [
      { key: 'o', label: 'Centre', kind: 'text', def: 'O' },
      { key: 'r', label: 'Radius label', kind: 'text', def: 'r', hint: 'Empty: no radius line' },
      { key: 'd', label: 'Show a diameter', kind: 'toggle', def: false },
      { key: 'chord', label: 'Chord label', kind: 'text', def: '', hint: 'e.g. 8 cm. Empty: no chord' },
      { key: 'sector', label: 'Sector angle', kind: 'text', def: '', hint: 'e.g. 60°. Empty: no sector' },
      { key: 'tangent', label: 'Show a tangent', kind: 'toggle', def: false },
    ],
    draw: (v) => {
      const c: P = [240, 170]
      const R = 120
      let s = circle(c, R) + dot(c) + text([c[0] - 14, c[1] + 14], str(v, 'o'), { bold: true })
      if (str(v, 'r')) s += line(c, [c[0] + R, c[1]]) + text([c[0] + R / 2, c[1] - 13], str(v, 'r'))
      if (on(v, 'd')) s += line([c[0] - R * 0.7071, c[1] + R * 0.7071], [c[0] + R * 0.7071, c[1] - R * 0.7071], { dash: true })
      if (str(v, 'chord')) {
        const a: P = [c[0] - R * 0.8, c[1] + R * 0.6]
        const b: P = [c[0] + R * 0.8, c[1] + R * 0.6]
        s += line(a, b) + text([c[0], c[1] + R * 0.6 + 16], str(v, 'chord'))
      }
      if (str(v, 'sector')) {
        const a: P = [c[0] + R * Math.cos(-2.2), c[1] + R * Math.sin(-2.2)]
        const b: P = [c[0] + R * Math.cos(-1.15), c[1] + R * Math.sin(-1.15)]
        s += `<path d="M${c.join(',')} L${a.join(',')} A${R},${R} 0 0 1 ${b.join(',')} Z" fill="#e5e7eb" stroke="${INK}" stroke-width="2"/>` + angleMark(c, a, b, str(v, 'sector'), 30)
      }
      if (on(v, 'tangent')) {
        const t: P = [c[0], c[1] + R]
        s += line([t[0] - 150, t[1]], [t[0] + 150, t[1]]) + dot(t, 3) + line(c, t, { dash: true }) + rightMark(t, [t[0] + 10, t[1]], c, 10)
      }
      return s
    },
  },
  {
    id: 'polygon',
    group: 'Shapes',
    name: 'Regular polygon',
    fields: [
      { key: 'n', label: 'Number of sides', kind: 'select', def: '6', options: [['5', 'Pentagon (5)'], ['6', 'Hexagon (6)'], ['7', 'Heptagon (7)'], ['8', 'Octagon (8)'], ['9', 'Nonagon (9)'], ['10', 'Decagon (10)']] },
      { key: 'side', label: 'Side label', kind: 'text', def: '' },
      { key: 'ang', label: 'Interior angle label', kind: 'text', def: '' },
    ],
    draw: (v) => {
      const n = Number(str(v, 'n')) || 6
      const c: P = [240, 170]
      const pts: P[] = Array.from({ length: n }, (_, i) => {
        const a = Math.PI / 2 + Math.PI / n + (2 * Math.PI * i) / n
        return [c[0] + 130 * Math.cos(a), c[1] + 130 * Math.sin(a)]
      })
      let s = poly(pts) + pts.reduce((acc, p, i) => acc + ticks(p, pts[(i + 1) % n], 1), '')
      s += sideLabel(pts[0], pts[1], c, str(v, 'side'))
      s += angleMark(pts[1], pts[0], pts[2], str(v, 'ang'))
      return s
    },
  },
  {
    id: 'angles-line',
    group: 'Shapes',
    name: 'Angles on a line / at a point',
    fields: [
      { key: 'kind', label: 'Type', kind: 'select', def: 'line', options: [['line', 'On a straight line'], ['point', 'Round a point'], ['vertical', 'Vertically opposite']] },
      { key: 'a', label: 'Angle 1', kind: 'text', def: 'x' },
      { key: 'b', label: 'Angle 2', kind: 'text', def: '120°' },
      { key: 'c', label: 'Angle 3', kind: 'text', def: '' },
    ],
    draw: (v) => {
      const k = str(v, 'kind')
      const o: P = [240, 200]
      if (k === 'vertical') {
        const a: P = [80, 110]
        const b: P = [400, 290]
        const c: P = [80, 290]
        const d: P = [400, 110]
        return line(a, b) + line(c, d) + angleMark([240, 200], a, d, str(v, 'a'), 30) + angleMark([240, 200], c, b, str(v, 'b'), 30)
      }
      if (k === 'point') {
        const rays: P[] = [[400, 200], [170, 60], [130, 300]]
        return rays.map((r) => line(o, r)).join('') + dot(o) + angleMark(o, rays[0], rays[1], str(v, 'a'), 32) + angleMark(o, rays[1], rays[2], str(v, 'b'), 32) + angleMark(o, rays[2], rays[0], str(v, 'c'), 32)
      }
      const l: P = [60, 200]
      const r: P = [420, 200]
      const up: P = [300, 60]
      const up2: P = [130, 80]
      return line(l, r) + line(o, up) + (str(v, 'c') ? line(o, up2) : '') + dot(o) + angleMark(o, r, up, str(v, 'a'), 32) + (str(v, 'c') ? angleMark(o, up, up2, str(v, 'c'), 40) + angleMark(o, up2, l, str(v, 'b'), 32) : angleMark(o, up, l, str(v, 'b'), 32))
    },
  },
  {
    id: 'parallel',
    group: 'Shapes',
    name: 'Parallel lines and a transversal',
    fields: [
      { key: 'a', label: 'Top line, upper right', kind: 'text', def: 'a' },
      { key: 'b', label: 'Top line, lower left', kind: 'text', def: '' },
      { key: 'c', label: 'Bottom line, upper right', kind: 'text', def: '' },
      { key: 'd', label: 'Bottom line, lower left', kind: 'text', def: 'b' },
    ],
    draw: (v) => {
      const y1 = 110
      const y2 = 230
      const t1: P = [300, 40]
      const t2: P = [150, 300]
      const p1: P = [t1[0] + ((y1 - t1[1]) * (t2[0] - t1[0])) / (t2[1] - t1[1]), y1]
      const p2: P = [t1[0] + ((y2 - t1[1]) * (t2[0] - t1[0])) / (t2[1] - t1[1]), y2]
      const chevron = (x: number, y: number) => path(`M${x - 6},${y - 7} L${x + 4},${y} L${x - 6},${y + 7}`, { w: 2 })
      return (
        line([50, y1], [430, y1]) +
        line([50, y2], [430, y2]) +
        chevron(400, y1) +
        chevron(400, y2) +
        line(t1, t2) +
        angleMark(p1, [430, y1], t1, str(v, 'a')) +
        angleMark(p1, [50, y1], t2, str(v, 'b')) +
        angleMark(p2, [430, y2], t1, str(v, 'c')) +
        angleMark(p2, [50, y2], t2, str(v, 'd'))
      )
    },
  },

  // Solids
  {
    id: 'cuboid',
    group: 'Solids',
    name: 'Cube / cuboid',
    fields: [
      { key: 'kind', label: 'Solid', kind: 'select', def: 'cuboid', options: [['cuboid', 'Cuboid'], ['cube', 'Cube']] },
      { key: 'l', label: 'Length', kind: 'text', def: '8 cm' },
      { key: 'w', label: 'Width', kind: 'text', def: '4 cm' },
      { key: 'h', label: 'Height', kind: 'text', def: '5 cm' },
      { key: 'hidden', label: 'Show hidden edges (dashed)', kind: 'toggle', def: true },
      { key: 'diag', label: 'Show a body diagonal', kind: 'toggle', def: false },
    ],
    draw: (v) => {
      const cube = str(v, 'kind') === 'cube'
      const fw = cube ? 170 : 230
      const fh = cube ? 170 : 130
      const d: P = cube ? [75, -60] : [85, -65]
      const x0 = cube ? 120 : 90
      const y0 = cube ? 285 : 275
      const A: P = [x0, y0]
      const B: P = [x0 + fw, y0]
      const C: P = [x0 + fw, y0 - fh]
      const D: P = [x0, y0 - fh]
      const [E, F, G, Hh] = [A, B, C, D].map((p) => add(p, d))
      let s = poly([A, B, C, D]) + line(B, F) + line(C, G) + line(D, Hh) + line(Hh, G) + line(G, F)
      if (on(v, 'hidden')) s += line(A, E, { dash: true }) + line(E, F, { dash: true }) + line(E, Hh, { dash: true })
      if (on(v, 'diag')) s += line(A, G, { dash: true, color: '#555' })
      s += text([(A[0] + B[0]) / 2, y0 + 20], str(v, 'l')) + text([B[0] + d[0] / 2 + 22, (B[1] + F[1]) / 2 + 8], cube ? '' : str(v, 'w'), { anchor: 'start' }) + text([A[0] - 12, (A[1] + D[1]) / 2], cube ? '' : str(v, 'h'), { anchor: 'end' })
      return s
    },
  },
  {
    id: 'cylinder',
    group: 'Solids',
    name: 'Cylinder',
    fields: [
      { key: 'r', label: 'Radius', kind: 'text', def: 'r' },
      { key: 'h', label: 'Height', kind: 'text', def: 'h' },
    ],
    draw: (v) => {
      const cx = 240
      const top = 80
      const bot = 270
      const rx = 100
      const ry = 26
      return (
        ellipse([cx, top], rx, ry) +
        line([cx - rx, top], [cx - rx, bot]) +
        line([cx + rx, top], [cx + rx, bot]) +
        ellipse([cx, bot], rx, ry, { half: 'bottom' }) +
        ellipse([cx, bot], rx, ry, { half: 'top', dash: true }) +
        line([cx, top], [cx + rx, top]) +
        dot([cx, top], 2.5) +
        text([cx + rx / 2, top - 12], str(v, 'r')) +
        text([cx + rx + 14, (top + bot) / 2], str(v, 'h'), { anchor: 'start' })
      )
    },
  },
  {
    id: 'cone',
    group: 'Solids',
    name: 'Cone',
    fields: [
      { key: 'r', label: 'Radius', kind: 'text', def: 'r' },
      { key: 'h', label: 'Height (dashed)', kind: 'text', def: 'h' },
      { key: 'l', label: 'Slant height', kind: 'text', def: 'l' },
    ],
    draw: (v) => {
      const apex: P = [240, 50]
      const c: P = [240, 265]
      const rx = 110
      const ry = 28
      let s = line(apex, [c[0] - rx, c[1]]) + line(apex, [c[0] + rx, c[1]]) + ellipse(c, rx, ry, { half: 'bottom' }) + ellipse(c, rx, ry, { half: 'top', dash: true })
      if (str(v, 'h')) s += line(apex, c, { dash: true }) + rightMark(c, [c[0] + 10, c[1]], apex, 10) + text([c[0] - 14, 160], str(v, 'h'), { anchor: 'end' })
      if (str(v, 'r')) s += line(c, [c[0] + rx, c[1]], { dash: true }) + text([c[0] + rx / 2, c[1] + 16], str(v, 'r'))
      s += text([c[0] + rx / 2 + 26, 150], str(v, 'l'), { anchor: 'start' })
      return s
    },
  },
  {
    id: 'sphere',
    group: 'Solids',
    name: 'Sphere / hemisphere',
    fields: [
      { key: 'kind', label: 'Solid', kind: 'select', def: 'sphere', options: [['sphere', 'Sphere'], ['hemisphere', 'Hemisphere']] },
      { key: 'r', label: 'Radius', kind: 'text', def: 'r' },
    ],
    draw: (v) => {
      const c: P = [240, str(v, 'kind') === 'hemisphere' ? 230 : 170]
      const R = 120
      if (str(v, 'kind') === 'hemisphere') {
        return path(`M${c[0] - R},${c[1]} A${R},${R} 0 0 1 ${c[0] + R},${c[1]}`) + ellipse(c, R, 30) + line(c, [c[0] + R, c[1]], { dash: true }) + dot(c, 2.5) + text([c[0] + R / 2, c[1] - 12], str(v, 'r'))
      }
      return circle(c, R) + ellipse(c, R, 30, { half: 'bottom' }) + ellipse(c, R, 30, { half: 'top', dash: true }) + line(c, [c[0] + R, c[1]], { dash: true }) + dot(c, 2.5) + text([c[0] + R / 2, c[1] - 12], str(v, 'r'))
    },
  },
  {
    id: 'prism',
    group: 'Solids',
    name: 'Prism / pyramid',
    fields: [
      { key: 'kind', label: 'Solid', kind: 'select', def: 'prism', options: [['prism', 'Triangular prism'], ['pyramid', 'Square-based pyramid'], ['tetra', 'Triangular pyramid']] },
      { key: 'a', label: 'Base / edge', kind: 'text', def: '' },
      { key: 'b', label: 'Length / slant edge', kind: 'text', def: '' },
      { key: 'h', label: 'Height (dashed)', kind: 'text', def: '' },
    ],
    draw: (v) => {
      const k = str(v, 'kind')
      if (k === 'prism') {
        const A: P = [90, 270]
        const B: P = [230, 270]
        const C: P = [160, 140]
        const d: P = [170, -60]
        const [D, E, F] = [A, B, C].map((p) => add(p, d))
        let s = poly([A, B, C]) + line(B, E) + line(C, F) + line(E, F) + line(A, D, { dash: true }) + line(D, E, { dash: true }) + line(D, F, { dash: true })
        s += text([(A[0] + B[0]) / 2, 290], str(v, 'a')) + text([B[0] + d[0] / 2 + 10, B[1] + d[1] / 2 + 16], str(v, 'b'), { anchor: 'start' })
        if (str(v, 'h')) s += line(C, [C[0], A[1]], { dash: true }) + text([C[0] + 10, 210], str(v, 'h'), { anchor: 'start' })
        return s
      }
      const apex: P = [240, 50]
      if (k === 'tetra') {
        const A: P = [110, 270]
        const B: P = [330, 285]
        const C: P = [370, 200]
        let s = line(A, B) + line(B, C) + line(A, C, { dash: true }) + line(apex, A) + line(apex, B) + line(apex, C)
        s += text([(A[0] + B[0]) / 2, 300], str(v, 'a')) + text([(apex[0] + A[0]) / 2 - 14, (apex[1] + A[1]) / 2], str(v, 'b'), { anchor: 'end' })
        if (str(v, 'h')) s += line(apex, [250, 245], { dash: true }) + text([258, 160], str(v, 'h'), { anchor: 'start' })
        return s
      }
      const A: P = [110, 280]
      const B: P = [300, 280]
      const C: P = [380, 210]
      const D: P = [190, 210]
      let s = line(A, B) + line(B, C) + line(C, D, { dash: true }) + line(D, A, { dash: true }) + line(apex, A) + line(apex, B) + line(apex, C) + line(apex, D, { dash: true })
      s += text([(A[0] + B[0]) / 2, 300], str(v, 'a')) + text([(apex[0] + B[0]) / 2 + 14, (apex[1] + B[1]) / 2], str(v, 'b'), { anchor: 'start' })
      if (str(v, 'h')) s += line(apex, [245, 245], { dash: true }) + text([236, 160], str(v, 'h'), { anchor: 'end' })
      return s
    },
  },

  // Graphs & charts
  {
    id: 'axes',
    group: 'Graphs & charts',
    name: 'Graph (x and y axes)',
    fields: [
      { key: 'fx', label: 'Plot y =', kind: 'text', def: 'x^2 - 2x - 3', hint: 'e.g. 2x + 1, x^2 - 4, sin(x). Empty: no curve' },
      { key: 'pts', label: 'Points', kind: 'text', def: '', hint: 'e.g. A(2,3), B(-1,4)' },
      { key: 'join', label: 'Join the points with a line', kind: 'toggle', def: false },
      { key: 'xmin', label: 'x from', kind: 'text', def: '-3' },
      { key: 'xmax', label: 'x to', kind: 'text', def: '5' },
      { key: 'ymin', label: 'y from', kind: 'text', def: '-5' },
      { key: 'ymax', label: 'y to', kind: 'text', def: '6' },
      { key: 'grid', label: 'Graph-paper grid', kind: 'toggle', def: true },
    ],
    draw: (v) => {
      let x0 = num(v, 'xmin', -5)
      let x1 = num(v, 'xmax', 5)
      let y0 = num(v, 'ymin', -5)
      let y1 = num(v, 'ymax', 5)
      if (x1 <= x0) [x0, x1] = [-5, 5]
      if (y1 <= y0) [y0, y1] = [-5, 5]
      const L = 40
      const R = W - 20
      const T = 18
      const B = H - 30
      const X = (x: number) => L + ((x - x0) / (x1 - x0)) * (R - L)
      const Y = (y: number) => B - ((y - y0) / (y1 - y0)) * (B - T)
      const sx = niceStep(x1 - x0)
      const sy = niceStep(y1 - y0)
      let s = ''
      if (on(v, 'grid')) {
        for (let x = Math.ceil(x0 / sx) * sx; x <= x1 + 1e-9; x += sx / 2) s += line([X(x), T], [X(x), B], { w: 0.6, color: '#cbd5e1' })
        for (let y = Math.ceil(y0 / sy) * sy; y <= y1 + 1e-9; y += sy / 2) s += line([L, Y(y)], [R, Y(y)], { w: 0.6, color: '#cbd5e1' })
      }
      const ax = Math.min(Math.max(0, y0), y1)
      const ay = Math.min(Math.max(0, x0), x1)
      s += arrow([L, Y(ax)], [R + 8, Y(ax)], { w: 1.6 }) + arrow([X(ay), B], [X(ay), T - 8], { w: 1.6 })
      s += text([R + 4, Y(ax) - 14], 'x', { italic: true }) + text([X(ay) + 14, T - 4], 'y', { italic: true })
      for (let x = Math.ceil(x0 / sx) * sx; x <= x1 + 1e-9; x += sx) {
        if (Math.abs(x) < 1e-9) continue
        s += line([X(x), Y(ax) - 4], [X(x), Y(ax) + 4], { w: 1.2 }) + text([X(x), Y(ax) + 15], fmt(x), { size: 11 })
      }
      for (let y = Math.ceil(y0 / sy) * sy; y <= y1 + 1e-9; y += sy) {
        if (Math.abs(y) < 1e-9) continue
        s += line([X(ay) - 4, Y(y)], [X(ay) + 4, Y(y)], { w: 1.2 }) + text([X(ay) - 7, Y(y)], fmt(y), { size: 11, anchor: 'end' })
      }
      s += text([X(ay) - 8, Y(ax) + 13], '0', { size: 11, anchor: 'end' })
      const f = compileExpr(str(v, 'fx'))
      if (f) {
        let d = ''
        let pen = false
        for (let i = 0; i <= 400; i++) {
          const x = x0 + ((x1 - x0) * i) / 400
          const y = f(x)
          if (!Number.isFinite(y) || y < y0 - (y1 - y0) || y > y1 + (y1 - y0)) {
            pen = false
            continue
          }
          d += `${pen ? 'L' : 'M'}${X(x).toFixed(1)},${Y(y).toFixed(1)} `
          pen = true
        }
        s += `<clipPath id="plot"><rect x="${L}" y="${T}" width="${R - L}" height="${B - T}"/></clipPath><path d="${d}" fill="none" stroke="#1d4ed8" stroke-width="2.4" clip-path="url(#plot)"/>`
      }
      const pts = [...str(v, 'pts').matchAll(/([A-Za-z]?)\s*\(\s*(-?\d+(?:\.\d+)?)\s*,\s*(-?\d+(?:\.\d+)?)\s*\)/g)].map((m) => ({ name: m[1], x: Number(m[2]), y: Number(m[3]) }))
      if (on(v, 'join') && pts.length > 1) s += path(pts.map((p, i) => `${i ? 'L' : 'M'}${X(p.x)},${Y(p.y)}`).join(' '), { w: 2 })
      for (const p of pts) s += dot([X(p.x), Y(p.y)], 4) + text([X(p.x) + 8, Y(p.y) - 12], p.name ? `${p.name}(${p.x}, ${p.y})` : `(${p.x}, ${p.y})`, { size: 13, anchor: 'start' })
      return s
    },
  },
  {
    id: 'numberline',
    group: 'Graphs & charts',
    name: 'Number line',
    fields: [
      { key: 'from', label: 'From', kind: 'text', def: '-5' },
      { key: 'to', label: 'To', kind: 'text', def: '5' },
      { key: 'rel', label: 'Show', kind: 'select', def: 'ge', options: [['none', 'Just the line'], ['gt', 'x > a'], ['ge', 'x ≥ a'], ['lt', 'x < a'], ['le', 'x ≤ a'], ['between', 'a ≤ x < b']] },
      { key: 'a', label: 'a', kind: 'text', def: '-2' },
      { key: 'b', label: 'b', kind: 'text', def: '3' },
      { key: 'pts', label: 'Mark points', kind: 'text', def: '', hint: 'e.g. -1, 4' },
    ],
    draw: (v) => {
      let a0 = Math.round(num(v, 'from', -5))
      let a1 = Math.round(num(v, 'to', 5))
      if (a1 <= a0) [a0, a1] = [-5, 5]
      const L = 50
      const R = W - 50
      const y = 190
      const X = (x: number) => L + ((x - a0) / (a1 - a0)) * (R - L)
      const step = niceStep(a1 - a0, 12)
      let s = arrow([L - 25, y], [R + 30, y], { w: 2 }) + arrow([R + 25, y], [L - 30, y], { w: 2 })
      for (let x = Math.ceil(a0 / step) * step; x <= a1; x += step) s += line([X(x), y - 7], [X(x), y + 7], { w: 1.5 }) + text([X(x), y + 24], fmt(x), { size: 14 })
      const rel = str(v, 'rel')
      const a = num(v, 'a', 0)
      const b = num(v, 'b', a + 1)
      const ring = (x: number, filled: boolean) => `<circle cx="${X(x)}" cy="${y - 34}" r="7" fill="${filled ? INK : '#fff'}" stroke="${INK}" stroke-width="2"/>`
      if (rel === 'gt' || rel === 'ge') s += line([X(a), y - 34], [R + 20, y - 34], { w: 3 }) + arrow([R, y - 34], [R + 24, y - 34], { w: 3 }) + ring(a, rel === 'ge')
      if (rel === 'lt' || rel === 'le') s += line([L - 20, y - 34], [X(a), y - 34], { w: 3 }) + arrow([L, y - 34], [L - 24, y - 34], { w: 3 }) + ring(a, rel === 'le')
      if (rel === 'between') s += line([X(a), y - 34], [X(b), y - 34], { w: 3 }) + ring(a, true) + ring(b, false)
      for (const p of list(str(v, 'pts')).map(Number).filter(Number.isFinite)) s += dot([X(p), y], 5)
      return s
    },
  },
  {
    id: 'bar',
    group: 'Graphs & charts',
    name: 'Bar chart',
    fields: [
      { key: 'labels', label: 'Labels', kind: 'text', def: 'Mon, Tue, Wed, Thu, Fri' },
      { key: 'values', label: 'Values', kind: 'text', def: '12, 18, 9, 15, 20' },
      { key: 'xt', label: 'Across (x) title', kind: 'text', def: '' },
      { key: 'yt', label: 'Up (y) title', kind: 'text', def: '' },
      { key: 'show', label: 'Write the values on the bars', kind: 'toggle', def: false },
    ],
    draw: (v) => {
      const labels = list(str(v, 'labels'))
      const values = list(str(v, 'values')).map(Number).map((n) => (Number.isFinite(n) ? n : 0))
      const n = Math.max(labels.length, values.length, 1)
      const max = Math.max(1, ...values)
      const step = niceStep(max, 6)
      const top = Math.ceil(max / step) * step
      const L = 60
      const R = W - 20
      const T = 20
      const B = H - (str(v, 'xt') ? 60 : 42)
      const Y = (y: number) => B - (y / top) * (B - T)
      let s = ''
      for (let y = 0; y <= top + 1e-9; y += step) s += line([L, Y(y)], [R, Y(y)], { w: 0.6, color: '#cbd5e1' }) + text([L - 8, Y(y)], fmt(y), { size: 12, anchor: 'end' })
      s += line([L, T], [L, B]) + line([L, B], [R, B])
      const bw = ((R - L) / n) * 0.6
      for (let i = 0; i < n; i++) {
        const cx = L + ((R - L) / n) * (i + 0.5)
        const val = values[i] ?? 0
        s += `<rect x="${cx - bw / 2}" y="${Y(val)}" width="${bw}" height="${B - Y(val)}" fill="#93c5fd" stroke="${INK}" stroke-width="1.5"/>`
        s += text([cx, B + 16], labels[i] ?? '', { size: 13 })
        if (on(v, 'show')) s += text([cx, Y(val) - 10], fmt(val), { size: 12 })
      }
      s += text([(L + R) / 2, H - 16], str(v, 'xt'), { size: 14 })
      if (str(v, 'yt')) s += `<text x="16" y="${(T + B) / 2}" ${FONT} font-size="14" text-anchor="middle" transform="rotate(-90 16 ${(T + B) / 2})">${esc(str(v, 'yt'))}</text>`
      return s
    },
  },
  {
    id: 'pie',
    group: 'Graphs & charts',
    name: 'Pie chart',
    fields: [
      { key: 'labels', label: 'Labels', kind: 'text', def: 'Food, Rent, Transport, Savings' },
      { key: 'values', label: 'Values', kind: 'text', def: '40, 30, 20, 10' },
      { key: 'angles', label: 'Write each angle', kind: 'toggle', def: true },
    ],
    draw: (v) => {
      const labels = list(str(v, 'labels'))
      const values = list(str(v, 'values')).map(Number).map((n) => (Number.isFinite(n) && n > 0 ? n : 0))
      const total = values.reduce((a, b) => a + b, 0) || 1
      const c: P = [240, 170]
      const R = 130
      const fills = ['#bfdbfe', '#fde68a', '#bbf7d0', '#fecaca', '#ddd6fe', '#fed7aa', '#e5e7eb', '#a5f3fc']
      let s = ''
      let a0 = -Math.PI / 2
      values.forEach((val, i) => {
        const ang = (val / total) * Math.PI * 2
        const a1 = a0 + ang
        const p0: P = [c[0] + R * Math.cos(a0), c[1] + R * Math.sin(a0)]
        const p1: P = [c[0] + R * Math.cos(a1), c[1] + R * Math.sin(a1)]
        s += `<path d="M${c.join(',')} L${p0.join(',')} A${R},${R} 0 ${ang > Math.PI ? 1 : 0} 1 ${p1.join(',')} Z" fill="${fills[i % fills.length]}" stroke="${INK}" stroke-width="1.8"/>`
        const m = a0 + ang / 2
        const lp: P = [c[0] + R * 0.62 * Math.cos(m), c[1] + R * 0.62 * Math.sin(m)]
        s += text(lp, labels[i] ?? '', { size: 13, bold: true })
        if (on(v, 'angles')) s += text([lp[0], lp[1] + 16], `${fmt((val / total) * 360)}°`, { size: 12 })
        a0 = a1
      })
      return s
    },
  },

  // Physics
  {
    id: 'circuit',
    group: 'Physics',
    name: 'Electric circuit',
    fields: [
      { key: 'cell', label: 'Cell / battery label', kind: 'text', def: '6 V' },
      { key: 'r1', label: 'Resistor 1', kind: 'text', def: '4 Ω', hint: 'Empty: no resistor' },
      { key: 'r2', label: 'Resistor 2', kind: 'text', def: '', hint: 'Empty: no second resistor' },
      { key: 'r2par', label: 'Resistor 2 in parallel', kind: 'toggle', def: false },
      { key: 'bulb', label: 'Lamp', kind: 'toggle', def: false },
      { key: 'switch', label: 'Switch', kind: 'toggle', def: true },
      { key: 'amm', label: 'Ammeter', kind: 'toggle', def: true },
      { key: 'volt', label: 'Voltmeter across resistor 1', kind: 'toggle', def: false },
    ],
    draw: (v) => {
      const L = 80
      const R = 400
      const T = 80
      const B = 250
      const gap = (x: number, y: number, w: number, vertical = false) =>
        vertical ? `<rect x="${x - 4}" y="${y - w / 2}" width="8" height="${w}" fill="#fff"/>` : `<rect x="${x - w / 2}" y="${y - 4}" width="${w}" height="8" fill="#fff"/>`
      let s = poly([[L, T], [R, T], [R, B], [L, B]])
      // Cell on the top wire.
      s += gap(240, T, 24) + line([234, T - 22], [234, T + 22], { w: 2.5 }) + line([246, T - 12], [246, T + 12], { w: 5 }) + text([240, T - 34], str(v, 'cell'), { size: 15 })
      // Resistors on the bottom wire.
      const res = (x: number, y: number, label: string, below = true) =>
        gap(x, y, 70) + `<rect x="${x - 32}" y="${y - 11}" width="64" height="22" fill="#fff" stroke="${INK}" stroke-width="2"/>` + text([x, below ? y + 28 : y - 26], label, { size: 15 })
      if (str(v, 'r1')) s += res(on(v, 'r2par') ? 240 : 180, B, str(v, 'r1'))
      if (str(v, 'r2')) {
        if (on(v, 'r2par')) {
          s += line([190, B], [190, B + 60]) + line([290, B], [290, B + 60]) + line([190, B + 60], [290, B + 60]) + res(240, B + 60, str(v, 'r2'))
        } else s += res(300, B, str(v, 'r2'))
      }
      if (on(v, 'bulb')) s += gap(L, 165, 44, true) + circle([L, 165], 18, { fill: '#fff' }) + line([L - 12, 153], [L + 12, 177]) + line([L + 12, 153], [L - 12, 177])
      if (on(v, 'switch')) s += gap(R, 120, 40, true) + dot([R, 100], 3.5, '#fff') + dot([R, 140], 3.5, '#fff') + line([R, 140], [R - 18, 106])
      if (on(v, 'amm')) s += gap(R, 200, 40, true) + circle([R, 200], 16, { fill: '#fff' }) + text([R, 201], 'A', { size: 16, bold: true })
      if (on(v, 'volt') && str(v, 'r1')) {
        const x = on(v, 'r2par') ? 240 : 180
        s += line([x - 50, B], [x - 50, B - 55]) + line([x + 50, B], [x + 50, B - 55]) + line([x - 50, B - 55], [x - 18, B - 55]) + line([x + 18, B - 55], [x + 50, B - 55]) + circle([x, B - 55], 16, { fill: '#fff' }) + text([x, B - 54], 'V', { size: 16, bold: true })
      }
      return s
    },
  },
  {
    id: 'lens',
    group: 'Physics',
    name: 'Lens / ray diagram',
    fields: [
      { key: 'kind', label: 'Lens', kind: 'select', def: 'convex', options: [['convex', 'Converging (convex)'], ['concave', 'Diverging (concave)']] },
      { key: 'rays', label: 'Draw the rays and image', kind: 'toggle', def: true },
      { key: 'o', label: 'Object label', kind: 'text', def: 'O' },
      { key: 'i', label: 'Image label', kind: 'text', def: 'I' },
    ],
    draw: (v) => {
      const ax = 175
      const lx = 240
      const f = 80
      const u = 170
      const hO = 65
      const ox = lx - u
      const top: P = [ox, ax - hO]
      const convex = str(v, 'kind') === 'convex'
      let s = line([20, ax], [460, ax], { w: 1.5 })
      s += convex
        ? `<ellipse cx="${lx}" cy="${ax}" rx="14" ry="120" fill="#e0f2fe" stroke="${INK}" stroke-width="2"/>`
        : path(`M${lx - 16},${ax - 120} L${lx + 16},${ax - 120} Q${lx + 2},${ax} ${lx + 16},${ax + 120} L${lx - 16},${ax + 120} Q${lx - 2},${ax} ${lx - 16},${ax - 120} Z`, { fill: '#e0f2fe' })
      for (const [x, l] of [[lx - f, 'F'], [lx + f, 'F'], [lx - 2 * f, '2F'], [lx + 2 * f, '2F']] as [number, string][]) s += dot([x, ax], 3) + text([x, ax + 18], l, { size: 14 })
      s += arrow([ox, ax], top, { w: 2.5 }) + text([ox - 14, ax - hO / 2], str(v, 'o'), { anchor: 'end' })
      if (on(v, 'rays')) {
        if (convex) {
          const vv = (u * f) / (u - f)
          const img: P = [lx + vv, ax + (hO * vv) / u]
          const ext = (a: P, b: P, x: number): P => [x, a[1] + ((b[1] - a[1]) * (x - a[0])) / (b[0] - a[0])]
          s += arrow(top, [lx, top[1]], { w: 1.4 }) + line([lx, top[1]], ext([lx, top[1]], img, 460), { w: 1.4 })
          s += line(top, ext(top, [lx, ax], 460), { w: 1.4 })
          s += arrow([img[0], ax], img, { w: 2.5, dash: false }) + text([img[0] + 14, ax + (img[1] - ax) / 2], str(v, 'i'), { anchor: 'start' })
        } else {
          const vv = (u * f) / (u + f)
          const img: P = [lx - vv, ax - (hO * vv) / u]
          const F: P = [lx - f, ax]
          const dir = unit(sub([lx, top[1]], F))
          s += arrow(top, [lx, top[1]], { w: 1.4 }) + line([lx, top[1]], add([lx, top[1]], mul(dir, 260)), { w: 1.4 }) + line(F, [lx, top[1]], { dash: true, w: 1.2 })
          s += line(top, [460, top[1] + ((ax - top[1]) * (460 - ox)) / (lx - ox)], { w: 1.4 })
          s += arrow([img[0], ax], img, { w: 2.2, dash: true }) + text([img[0] + 12, img[1] - 4], str(v, 'i'), { anchor: 'start' })
        }
      }
      return s
    },
  },
  {
    id: 'incline',
    group: 'Physics',
    name: 'Inclined plane / forces',
    fields: [
      { key: 'kind', label: 'Type', kind: 'select', def: 'incline', options: [['incline', 'Block on a slope'], ['block', 'Block on a level floor']] },
      { key: 'ang', label: 'Slope angle', kind: 'text', def: 'θ' },
      { key: 'm', label: 'Block label', kind: 'text', def: 'm' },
      { key: 'W', label: 'Weight arrow', kind: 'text', def: 'W', hint: 'Empty: no arrow' },
      { key: 'R', label: 'Reaction arrow', kind: 'text', def: 'R' },
      { key: 'F', label: 'Friction arrow', kind: 'text', def: 'F' },
      { key: 'P', label: 'Pulling force', kind: 'text', def: '' },
    ],
    draw: (v) => {
      if (str(v, 'kind') === 'block') {
        const c: P = [240, 190]
        let s = line([60, 240], [420, 240]) + `<rect x="190" y="140" width="100" height="100" fill="#f1f5f9" stroke="${INK}" stroke-width="2"/>` + text(c, str(v, 'm'), { size: 18 })
        if (str(v, 'W')) s += arrow(c, [240, 320]) + text([256, 312], str(v, 'W'), { anchor: 'start' })
        if (str(v, 'R')) s += arrow([240, 140], [240, 50]) + text([256, 60], str(v, 'R'), { anchor: 'start' })
        if (str(v, 'F')) s += arrow([190, 215], [100, 215]) + text([110, 196], str(v, 'F'))
        if (str(v, 'P')) s += arrow([290, 190], [400, 190]) + text([390, 172], str(v, 'P'))
        return s
      }
      const A: P = [60, 280]
      const B: P = [420, 280]
      const C: P = [60, 110]
      const d = unit(sub(B, C))
      const nrm: P = [d[1], -d[0]]
      const base = add(C, mul(sub(B, C), 0.45))
      const k = 70
      const b1 = base
      const b2 = add(base, mul(d, k))
      const b3 = add(b2, mul(nrm, k * 0.75))
      const b4 = add(b1, mul(nrm, k * 0.75))
      const cen = centroid([b1, b2, b3, b4])
      let s = poly([A, B, C]) + poly([b1, b2, b3, b4], { fill: '#f1f5f9' }) + text(cen, str(v, 'm')) + angleMark(B, A, C, str(v, 'ang'), 46) + rightMark(A, B, C)
      if (str(v, 'W')) s += arrow(cen, [cen[0], cen[1] + 95]) + text([cen[0] + 14, cen[1] + 88], str(v, 'W'), { anchor: 'start' })
      if (str(v, 'R')) s += arrow(cen, add(cen, mul(nrm, 95))) + text(add(add(cen, mul(nrm, 100)), [10, 0]), str(v, 'R'), { anchor: 'start' })
      if (str(v, 'F')) s += arrow(mid(b4, b1), add(mid(b4, b1), mul(d, -80))) + text(add(add(mid(b4, b1), mul(d, -90)), [0, -14]), str(v, 'F'))
      if (str(v, 'P')) s += arrow(mid(b2, b3), add(mid(b2, b3), mul(d, 80))) + text(add(add(mid(b2, b3), mul(d, 92)), [0, -12]), str(v, 'P'))
      return s
    },
  },
  {
    id: 'lever',
    group: 'Physics',
    name: 'Lever / moments',
    fields: [
      { key: 'effort', label: 'Effort (left)', kind: 'text', def: 'E' },
      { key: 'load', label: 'Load (right)', kind: 'text', def: '20 N' },
      { key: 'd1', label: 'Left distance', kind: 'text', def: '40 cm' },
      { key: 'd2', label: 'Right distance', kind: 'text', def: '20 cm' },
    ],
    draw: (v) => {
      const y = 170
      const f = 300
      let s = `<rect x="50" y="${y - 6}" width="380" height="12" fill="#e5e7eb" stroke="${INK}" stroke-width="2"/>` + poly([[f, y + 6], [f - 24, y + 50], [f + 24, y + 50]], { fill: '#d1d5db' }) + line([f - 50, y + 50], [f + 50, y + 50])
      if (str(v, 'effort')) s += arrow([70, y - 90], [70, y - 8]) + text([70, y - 102], str(v, 'effort'))
      if (str(v, 'load')) s += `<rect x="388" y="${y - 50}" width="40" height="44" fill="#f1f5f9" stroke="${INK}" stroke-width="2"/>` + text([408, y - 64], str(v, 'load'))
      const dim = (x1: number, x2: number, label: string) => (label ? arrow([(x1 + x2) / 2, y + 80], [x1, y + 80], { w: 1.2 }) + arrow([(x1 + x2) / 2, y + 80], [x2, y + 80], { w: 1.2 }) + text([(x1 + x2) / 2, y + 98], label, { size: 15 }) : '')
      return s + dim(70, f, str(v, 'd1')) + dim(f, 408, str(v, 'd2'))
    },
  },
  {
    id: 'pendulum',
    group: 'Physics',
    name: 'Simple pendulum',
    fields: [
      { key: 'l', label: 'Length', kind: 'text', def: 'l' },
      { key: 'ang', label: 'Angle', kind: 'text', def: 'θ' },
      { key: 'bob', label: 'Bob label', kind: 'text', def: 'm' },
    ],
    draw: (v) => {
      const p: P = [240, 50]
      const a = 0.45
      const bob: P = [p[0] + 220 * Math.sin(a), p[1] + 220 * Math.cos(a)]
      let s = line([160, 50], [320, 50], { w: 3 })
      for (let x = 165; x < 320; x += 14) s += line([x, 50], [x + 10, 40], { w: 1.5 })
      s += line(p, [240, 290], { dash: true, w: 1.4 }) + line(p, bob) + circle(bob, 16, { fill: '#cbd5e1' }) + text([bob[0] + 26, bob[1]], str(v, 'bob'), { anchor: 'start' })
      s += angleMark(p, [240, 290], bob, str(v, 'ang'), 50) + text(add(mid(p, bob), [18, -6]), str(v, 'l'), { anchor: 'start' })
      return s
    },
  },
  {
    id: 'wave',
    group: 'Physics',
    name: 'Wave',
    fields: [
      { key: 'lambda', label: 'Wavelength label', kind: 'text', def: 'λ' },
      { key: 'amp', label: 'Amplitude label', kind: 'text', def: 'a' },
    ],
    draw: (v) => {
      const y = 170
      let d = ''
      for (let x = 40; x <= 440; x += 2) d += `${x === 40 ? 'M' : 'L'}${x},${(y - 70 * Math.sin(((x - 40) / 160) * 2 * Math.PI)).toFixed(1)} `
      let s = line([30, y], [450, y], { w: 1.2, dash: true }) + `<path d="${d}" fill="none" stroke="${INK}" stroke-width="2.2"/>`
      if (str(v, 'lambda')) s += arrow([120, 70], [80, 70], { w: 1.2 }) + arrow([160, 70], [240, 70], { w: 1.2 }) + line([80, 80], [80, 100], { w: 1 }) + line([240, 80], [240, 100], { w: 1 }) + text([140, 70], str(v, 'lambda'))
      if (str(v, 'amp')) s += arrow([300, y], [300, y + 70], { w: 1.2 }) + text([316, y + 36], str(v, 'amp'), { anchor: 'start' })
      return s
    },
  },

  // Chemistry
  {
    id: 'apparatus',
    group: 'Chemistry',
    name: 'Laboratory apparatus',
    fields: [
      { key: 'kind', label: 'Apparatus', kind: 'select', def: 'beaker', options: [['beaker', 'Beaker'], ['conical', 'Conical flask'], ['round', 'Round-bottom flask'], ['testtube', 'Test tube'], ['cylinder', 'Measuring cylinder'], ['funnel', 'Filtration (funnel and beaker)'], ['titration', 'Titration (burette and flask)'], ['burner', 'Bunsen burner']] },
      { key: 'liquid', label: 'Show liquid inside', kind: 'toggle', def: true },
      { key: 'label', label: 'Caption', kind: 'text', def: '' },
    ],
    draw: (v) => {
      const k = str(v, 'kind')
      const liq = on(v, 'liquid')
      const fill = '#bfdbfe'
      let s = ''
      const graduations = (x: number, y0: number, y1: number, n: number) => {
        let g = ''
        for (let i = 1; i < n; i++) g += line([x, y0 + ((y1 - y0) * i) / n], [x + (i % 2 ? 10 : 18), y0 + ((y1 - y0) * i) / n], { w: 1.2 })
        return g
      }
      if (k === 'beaker') {
        if (liq) s += `<rect x="172" y="180" width="136" height="98" fill="${fill}"/>`
        s += path('M160,80 L170,90 L170,270 Q170,280 180,280 L300,280 Q310,280 310,270 L310,90') + graduations(170, 110, 260, 6)
      } else if (k === 'conical') {
        if (liq) s += `<path d="M196,200 L284,200 L330,278 L150,278 Z" fill="${fill}"/>`
        s += path('M215,60 L215,140 L150,270 Q146,280 158,280 L322,280 Q334,280 330,270 L265,140 L265,60') + line([208, 60], [272, 60])
      } else if (k === 'round') {
        if (liq) s += `<path d="M162,210 A80,80 0 0 0 318,210 Z" fill="${fill}"/>`
        s += path('M222,50 L222,132 A80,80 0 1 0 258,132 L258,50') + line([214, 50], [266, 50])
      } else if (k === 'testtube') {
        if (liq) s += `<path d="M222,200 L258,200 L258,262 A18,18 0 0 1 222,262 Z" fill="${fill}"/>`
        s += path('M222,50 L222,262 A18,18 0 0 0 258,262 L258,50') + line([214, 50], [266, 50])
      } else if (k === 'cylinder') {
        if (liq) s += `<rect x="217" y="140" width="46" height="128" fill="${fill}"/>`
        s += path('M215,40 L215,268 L265,268 L265,40') + path('M180,268 L300,268 L300,284 L180,284 Z') + graduations(215, 50, 260, 10)
      } else if (k === 'funnel') {
        if (liq) s += `<rect x="182" y="240" width="116" height="38" fill="${fill}"/>`
        s += path('M140,50 L340,50 L250,150 L250,210 L230,210 L230,150 Z') + path('M160,60 L240,140 L320,60', { dash: true, w: 1.5 }) + path('M170,170 L170,280 L310,280 L310,170')
      } else if (k === 'titration') {
        s += line([90, 300], [90, 30], { w: 5 }) + path('M50,300 L160,300', { w: 6 }) + line([90, 70], [230, 70], { w: 3 })
        if (liq) s += `<rect x="232" y="60" width="16" height="110" fill="${fill}"/>`
        s += path('M230,30 L230,200 L250,200 L250,30') + line([222, 200], [258, 200], { w: 4 }) + line([240, 200], [240, 225]) + graduations(230, 40, 190, 10)
        if (liq) s += `<path d="M215,275 L265,275 L290,300 L190,300 Z" fill="#fecdd3"/>`
        s += path('M225,230 L225,255 L185,300 L295,300 L255,255 L255,230')
      } else {
        s += path('M200,300 L280,300 L270,284 L210,284 Z') + path('M228,284 L228,160 L252,160 L252,284') + path('M240,160 C215,125 228,90 240,60 C252,90 265,125 240,160 Z', { fill: '#fde68a' })
      }
      return s + caption(str(v, 'label'))
    },
  },

  // Biology
  {
    id: 'punnett',
    group: 'Biology',
    name: 'Genetic cross (Punnett square)',
    fields: [
      { key: 'p1', label: 'Parent 1 gametes', kind: 'text', def: 'T, t', hint: 'e.g. T, t  or  RY, Ry, rY, ry' },
      { key: 'p2', label: 'Parent 2 gametes', kind: 'text', def: 'T, t' },
      { key: 'n1', label: 'Parent 1 (left side)', kind: 'text', def: 'Male' },
      { key: 'n2', label: 'Parent 2 (top)', kind: 'text', def: 'Female' },
    ],
    draw: (v) => {
      const g1 = list(str(v, 'p1')).slice(0, 4)
      const g2 = list(str(v, 'p2')).slice(0, 4)
      if (!g1.length || !g2.length) return text([W / 2, H / 2], 'Type the gametes of each parent', { size: 15, italic: true })
      const cross = (a: string, b: string) =>
        a.length === b.length
          ? a
              .split('')
              .map((ch, i) => [ch, b[i]].sort((x, y) => (x.toLowerCase() === y.toLowerCase() ? (x < y ? -1 : 1) : 0)).join(''))
              .join('')
          : a + b
      const cell = Math.min(70, 280 / Math.max(g1.length, g2.length))
      const x0 = W / 2 - (cell * g2.length) / 2 + 20
      const y0 = 84
      const n1 = str(v, 'n1').trim()
      const n2 = str(v, 'n2').trim()
      let s = n2 ? text([x0 + (cell * g2.length) / 2, y0 - 48], `${n2} gametes`, { size: 13, italic: true }) : ''
      if (n1) s += text([x0 - 50, y0 + (cell * g1.length) / 2], `${n1} gametes`, { size: 13, italic: true, anchor: 'end' })
      g2.forEach((g, j) => (s += text([x0 + cell * (j + 0.5), y0 - 16], g, { bold: true })))
      g1.forEach((g, i) => {
        s += text([x0 - 20, y0 + cell * (i + 0.5)], g, { bold: true, anchor: 'end' })
        g2.forEach((h, j) => {
          s += `<rect x="${x0 + cell * j}" y="${y0 + cell * i}" width="${cell}" height="${cell}" fill="none" stroke="${INK}" stroke-width="2"/>`
          s += text([x0 + cell * (j + 0.5), y0 + cell * (i + 0.5)], cross(g, h), { size: cell > 50 ? 18 : 14 })
        })
      })
      return s
    },
  },
  {
    id: 'foodchain',
    group: 'Biology',
    name: 'Food chain',
    fields: [{ key: 'chain', label: 'Organisms in order', kind: 'text', def: 'Grass, Grasshopper, Frog, Snake, Hawk', hint: 'Separate with commas' }],
    draw: (v) => {
      const items = list(str(v, 'chain')).slice(0, 8)
      const perRow = items.length > 4 ? Math.ceil(items.length / 2) : items.length
      const bw = Math.min(110, (W - 40) / perRow - 26)
      let s = ''
      items.forEach((name, i) => {
        const row = Math.floor(i / perRow)
        const col = row % 2 === 0 ? i % perRow : perRow - 1 - (i % perRow)
        const x = 20 + col * ((W - 40) / perRow) + ((W - 40) / perRow - bw) / 2
        const y = 90 + row * 130
        s += `<rect x="${x}" y="${y}" width="${bw}" height="44" rx="8" fill="#ecfccb" stroke="${INK}" stroke-width="2"/>` + text([x + bw / 2, y + 22], name, { size: 14 })
        if (i < items.length - 1) {
          const nRow = Math.floor((i + 1) / perRow)
          if (nRow !== row) s += arrow([x + bw / 2, y + 44], [x + bw / 2, y + 128])
          else s += row % 2 === 0 ? arrow([x + bw, y + 22], [x + (W - 40) / perRow, y + 22]) : arrow([x, y + 22], [x - ((W - 40) / perRow - bw), y + 22])
        }
      })
      return s
    },
  },
]

/** A full SVG document for a drawing. */
export const svgDoc = (inner: string) =>
  `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}"><rect width="${W}" height="${H}" fill="#fff"/>${inner}</svg>`

