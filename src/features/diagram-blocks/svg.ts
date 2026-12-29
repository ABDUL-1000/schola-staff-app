/**
 * Drawing helpers shared by every diagram type. Pure functions that return SVG strings.
 * Units: 1 unit ≈ 1 px at 96 dpi; a full A4 text width (16 cm) is about 600 units.
 */
import { ARABIC, LATIN, LATIN_BOLD } from './glyphs.generated'
import type { GlyphFont } from './glyphs.generated'
import { pictureBody } from './pictures'
import type { AnswerMode } from './schema'

export const INK = '#000'
/** Answers on the teacher's copy. */
export const ANSWER = '#1d4ed8'
export const GUIDE = '#9ca3af'
/** Widest a diagram should be (about the A4 text width). */
export const MAX_W = 600

export interface RenderOptions {
  /** student: no answers (except read-aloud ones). teacher: answers in blue. */
  copy?: 'student' | 'teacher'
  answerMode?: AnswerMode
}

export interface Rendered {
  svg: string
  width: number
  height: number
}

/** What to do with answers in this copy and mode. */
export function answerStyle(o: RenderOptions): { show: boolean; colour: string; lines: boolean } {
  const mode = o.answerMode ?? 'write'
  if (mode === 'oral_read') return { show: true, colour: INK, lines: false }
  const teacher = o.copy === 'teacher'
  return { show: teacher, colour: ANSWER, lines: mode === 'write' }
}

const r2 = (n: number) => Math.round(n * 100) / 100

/** Moves and scales path data made of absolute M L Q C Z commands (what the font outlines use). */
export function transformPath(d: string, s: number, tx: number, ty: number): string {
  const tokens = d.match(/[MLQCZ]|-?\d*\.?\d+(?:e[-+]?\d+)?/gi) ?? []
  let out = ''
  let isX = true
  let afterCommand = true
  for (const t of tokens) {
    if (/^[a-z]$/i.test(t)) {
      out += t.toUpperCase()
      isX = true
      afterCommand = true
      continue
    }
    const n = Number(t)
    out += `${afterCommand ? '' : ' '}${r2(isX ? n * s + tx : n * s + ty)}`
    afterCommand = false
    isX = !isX
  }
  return out
}

const isArabic = (s: string) => /[\u0600-\u06FF]/.test(s)

export interface TextRun {
  /** Outline path, already placed. */
  d: string
  width: number
  /** Where to start writing each character: its top point (leftmost if several), for "start here" dots. */
  starts: [number, number][]
}

/**
 * Text as outlines. Latin uses Andika, Arabic letters use Amiri (written right to left;
 * letters are drawn separately, as on tracing sheets).
 */
export function textRun(str: string, x: number, baseline: number, size: number, opts: { anchor?: 'start' | 'middle' | 'end'; bold?: boolean } = {}): TextRun {
  const arabic = isArabic(str)
  const font: GlyphFont = arabic ? ARABIC : opts.bold ? LATIN_BOLD : LATIN
  const s = size / 1000
  const chars = Array.from(str)
  // A character the font lacks falls back to Latin, then to '?'.
  const glyph = (ch: string): [number, string] => (ch in font.glyphs ? font.glyphs[ch] : ch in LATIN.glyphs ? LATIN.glyphs[ch] : LATIN.glyphs['?'])
  const adv = (ch: string) => glyph(ch)[0]
  const width = chars.reduce((w, ch) => w + adv(ch), 0) * s
  const left = opts.anchor === 'middle' ? x - width / 2 : opts.anchor === 'end' ? x - width : x
  let d = ''
  const starts: [number, number][] = []
  // Right to left for Arabic: the first letter is on the right.
  let pen = arabic ? left + width : left
  for (const ch of chars) {
    const g = glyph(ch)
    const w = g[0] * s
    const gx = arabic ? pen - w : pen
    if (g[1]) {
      const placed = transformPath(g[1], s, gx, baseline)
      d += placed
      const nums = (placed.match(/-?\d*\.?\d+/g) ?? []).map(Number)
      let best: [number, number] | null = null
      const tol = size * 0.03
      for (let k = 0; k + 1 < nums.length; k += 2) {
        const px = nums[k]
        const py = nums[k + 1]
        if (!best || py < best[1] - tol || (Math.abs(py - best[1]) <= tol && px < best[0])) best = [px, py]
      }
      if (best) starts.push(best)
    }
    pen = arabic ? pen - w : pen + w
  }
  return { d, width, starts }
}

/** Width of a text at a size, without drawing it. */
export const textWidth = (str: string, size: number, bold = false) => textRun(str, 0, 0, size, { bold }).width

/** Filled text (labels, numbers, words). */
export function text(str: string, x: number, baseline: number, size: number, opts: { anchor?: 'start' | 'middle' | 'end'; bold?: boolean; colour?: string } = {}): string {
  if (!str) return ''
  const { d } = textRun(str, x, baseline, size, opts)
  return d ? `<path d="${d}" fill="${opts.colour ?? INK}"/>` : ''
}

/**
 * A picture from the icon library, `size` units square, top-left at (x, y).
 * `strokePx` keeps the line the same thickness however big the picture is (for colouring pictures);
 * `dotGap` draws it dotted, to trace.
 */
export function icon(id: string, x: number, y: number, size: number, colour = INK, style: { strokePx?: number; dotGap?: number } = {}): string {
  const body = pictureBody(id)
  if (!body) return box(x, y, size, size, { dash: '4 4' })
  const k = 24 / size
  const width = style.strokePx ? r2(style.strokePx * k) : 2
  const dash = style.dotGap ? ` stroke-dasharray="0.1 ${r2(style.dotGap * k)}"` : ''
  return `<g transform="translate(${r2(x)} ${r2(y)}) scale(${r2(size / 24)})" fill="none" stroke="${colour}" stroke-width="${width}" stroke-linecap="round" stroke-linejoin="round"${dash}>${body}</g>`
}

/** A path drawn as round dots, for tracing (dot size `width`, `gap` apart). */
export function dottedPath(d: string, width: number, gap: number, colour = INK): string {
  return `<path d="${d}" fill="none" stroke="${colour}" stroke-width="${r2(width)}" stroke-linecap="round" stroke-linejoin="round" stroke-dasharray="0.1 ${r2(gap)}"/>`
}

/** A plain stroked path (solid). */
export function strokePath(d: string, width: number, colour = INK): string {
  return `<path d="${d}" fill="none" stroke="${colour}" stroke-width="${r2(width)}" stroke-linecap="round" stroke-linejoin="round"/>`
}

export function line(x1: number, y1: number, x2: number, y2: number, opts: { colour?: string; width?: number; dash?: string } = {}): string {
  return `<line x1="${r2(x1)}" y1="${r2(y1)}" x2="${r2(x2)}" y2="${r2(y2)}" stroke="${opts.colour ?? INK}" stroke-width="${opts.width ?? 1.5}" stroke-linecap="round"${opts.dash ? ` stroke-dasharray="${opts.dash}"` : ''}/>`
}

export function box(x: number, y: number, w: number, h: number, opts: { colour?: string; width?: number; dash?: string; rx?: number } = {}): string {
  return `<rect x="${r2(x)}" y="${r2(y)}" width="${r2(w)}" height="${r2(h)}"${opts.rx ? ` rx="${opts.rx}"` : ''} fill="none" stroke="${opts.colour ?? INK}" stroke-width="${opts.width ?? 1.5}"${opts.dash ? ` stroke-dasharray="${opts.dash}"` : ''}/>`
}

export function dot(x: number, y: number, r: number, colour = INK): string {
  return `<circle cx="${r2(x)}" cy="${r2(y)}" r="${r2(r)}" fill="${colour}"/>`
}

/** The finished SVG, with a little room round the edge. */
export function wrap(body: string, width: number, height: number, pad = 4): Rendered {
  const w = Math.ceil(width + pad * 2)
  const h = Math.ceil(height + pad * 2)
  return {
    svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}"><g transform="translate(${pad} ${pad})">${body}</g></svg>`,
    width: w,
    height: h,
  }
}

/** Repeatable "random" numbers from a seed (so a shuffle stays the same each time it's drawn). */
export function seeded(seed: string) {
  let h = 2166136261
  for (let i = 0; i < seed.length; i++) h = Math.imul(h ^ seed.charCodeAt(i), 16777619)
  return () => {
    h = Math.imul(h ^ (h >>> 15), 2246822507)
    h = Math.imul(h ^ (h >>> 13), 3266489909)
    h ^= h >>> 16
    return (h >>> 0) / 4294967296
  }
}

export const SIZES = { S: 28, M: 40, L: 56 } as const
export const LETTERS = 'abcdefghijklmnopqrstuvwxyz'
export const labelFor = (style: 'letter' | 'number' | 'none', i: number) => (style === 'letter' ? `(${LETTERS[i % 26]})` : style === 'number' ? `${i + 1}.` : '')

/** Letter heights of the Latin font (1000 units per em). */
export const LATIN_METRICS = { capHeight: LATIN.capHeight, xHeight: LATIN.xHeight, descender: LATIN.descender }
