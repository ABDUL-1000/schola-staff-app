/**
 * Diagram blocks: printable diagrams stored as data on a question (not as pictures).
 * One renderer (render.ts) turns a block into SVG for the editor, preview, PDF and Word.
 *
 * Shared code: the same folder is copied to the backend (src/api/v1/lib/diagram-blocks)
 * and the staff app. Keep the copies in step.
 */
import { z } from 'zod'
import { ICONS } from './icons.generated'
import { MAX_ART_PER_BLOCK, artFor, cleanArt, customIdsIn, isCustomId } from './pictures'

/** How the child answers. The answer key is stored for every mode (teacher's copy). */
export const ANSWER_MODES = ['write', 'oral_read', 'oral_answer'] as const
export type AnswerMode = (typeof ANSWER_MODES)[number]

/** A library picture, or a teacher's own ("u-…", carried in the block's `art`). */
export const iconId = z.string().refine((id) => id in ICONS || isCustomId(id), { message: 'Unknown picture' })
const int = (min: number, max: number, def: number) => z.coerce.number().int().min(min).max(max).default(def)
const size = z.enum(['S', 'M', 'L']).default('M')
const text = (max: number, def = '') => z.string().max(max).default(def)

/* ── The types (stage 1) ───────────────────────────────────────────── */

/** [icon × a] + [icon × b] = □ */
export const pictureSum = z.object({
  icon: iconId.default('apple'),
  /** Second group's picture (defaults to the first). */
  iconB: iconId.optional(),
  a: int(0, 20, 2),
  b: int(0, 20, 3),
  op: z.enum(['+', '-']).default('+'),
  answer: z.enum(['box', 'blank']).default('box'),
  /** Most pictures in one row of a group; more wrap underneath (e.g. 4 on top, 1 below). */
  perRow: int(1, 10, 5),
  iconSize: size,
}).refine((p) => p.op === '+' || p.b <= p.a, { message: 'Take away no more than there are', path: ['b'] })

const vItem = z.object({
  a: z.coerce.number().int().min(0).max(9999),
  b: z.coerce.number().int().min(0).max(9999),
  op: z.enum(['+', '-', '×']).default('+'),
}).refine((x) => x.op !== '-' || x.b <= x.a, { message: 'The answer would be below 0', path: ['b'] })
/** Column sums: 53 + 43, 47 − 23 under a T U header, with an answer line and double underline. */
export const verticalOp = z.object({
  items: z.array(vItem).min(1).max(20).default([
    { a: 53, b: 43, op: '+' },
    { a: 47, b: 23, op: '-' },
    { a: 25, b: 14, op: '+' },
    { a: 68, b: 35, op: '-' },
  ]),
  perRow: int(1, 6, 4),
  header: z.enum(['none', 'TU', 'HTU']).default('none'),
  labels: z.enum(['number', 'letter', 'none']).default('number'),
  /** Show the first sum worked out, as an example. */
  example: z.boolean().default(false),
})

/** A model character (or word) followed by dotted copies to trace. */
export const traceRow = z.object({
  /** Digits, letters, a pair ("L M"), a short word, a name, or Arabic letters. */
  text: text(24, 'A').refine((s) => s.trim().length > 0, { message: 'Type what to trace' }),
  copies: int(3, 6, 4),
  size,
  /** The first one solid and bold, to copy from. */
  model: z.boolean().default(true),
  baseline: z.boolean().default(true),
  midline: z.boolean().default(true),
  /** A dot where to start each one. */
  startDot: z.boolean().default(false),
})

const matchItem = z.object({ icon: iconId.optional(), text: text(40).optional() }).refine((x) => !!x.icon || !!x.text?.trim(), { message: 'Each item needs a picture or a word' })
/** Pictures on the left, words on the right, dots to join with lines. */
export const matchPairs = z.object({
  kind: z.enum(['picture_word', 'word_word', 'picture_picture']).default('picture_word'),
  /** The correct pairs, in order (the answer key). */
  pairs: z
    .array(z.object({ left: matchItem, right: matchItem }))
    .min(2)
    .max(10)
    .default([
      { left: { icon: 'fish' }, right: { text: 'fish' } },
      { left: { icon: 'sun' }, right: { text: 'sun' } },
      { left: { icon: 'cup' }, right: { text: 'cup' } },
      { left: { icon: 'bed' }, right: { text: 'bed' } },
    ]),
  /** Where each right-hand item is printed: order[row] = pair index. No item sits level with its match. */
  order: z.array(z.number().int().min(0)).optional(),
})

/** Pictures with a writing line under each. No word inside the picture. */
export const pictureLabel = z.object({
  items: z
    .array(z.object({ icon: iconId, answer: text(30) }))
    .min(1)
    .max(18)
    .default([
      { icon: 'fish', answer: 'fish' },
      { icon: 'cup', answer: 'cup' },
      { icon: 'sun', answer: 'sun' },
    ]),
  perRow: int(1, 6, 3),
  /** One box per letter instead of a line. */
  boxes: z.boolean().default(false),
  iconSize: size,
})

/** N writing lines, labelled (a)–(e) or 1–5, in one or two columns. */
export const answerLines = z.object({
  count: int(1, 20, 3),
  labels: z.enum(['letter', 'number', 'none']).default('letter'),
  columns: z.union([z.literal(1), z.literal(2)]).default(1),
  /** Space between lines (units, 1 unit ≈ 1 px at 96 dpi). */
  gap: int(24, 64, 36),
  /** The answers: printed in oral_read mode and on the teacher's copy. */
  answers: z.array(text(200)).max(20).default([]),
})

/* ── More types (stage 4) ──────────────────────────────────────────── */

const columns = z.union([z.literal(1), z.literal(2)]).default(2)
const nums = (min: number, max: number) => z.coerce.number().int().min(min).max(max)

export const TRACE_PATTERNS = ['straight', 'standing', 'slant', 'curve', 'zigzag', 'wave', 'loops', 'circles'] as const
/** Pre-writing patterns drawn dotted across the row (straight, slanting, curved, zig-zag, wave, loops, circles). */
export const traceLines = z.object({
  pattern: z.enum(TRACE_PATTERNS).default('zigzag'),
  rows: int(1, 6, 2),
  size,
  /** The start of each row solid, to copy from. */
  model: z.boolean().default(true),
})

/** A dotted outline of a shape or picture, to trace and colour. */
export const traceShape = z.object({
  icon: iconId.default('shape-star'),
  count: int(1, 4, 1),
  size,
})

/** A row of N pictures with "5 − 3 = ____" underneath. */
export const pictureSubtract = z.object({
  icon: iconId.default('leaf'),
  total: int(1, 20, 5),
  take: int(0, 20, 3),
  perRow: int(1, 10, 10),
  /** Cross out the ones taken away (a worked example). */
  crossOut: z.boolean().default(false),
  iconSize: size,
}).refine((p) => p.take <= p.total, { message: 'Take away no more than there are', path: ['take'] })

/** N pictures, scattered or in a row, and a box for how many. */
export const countObjects = z.object({
  icon: iconId.default('ball'),
  count: int(1, 20, 6),
  layout: z.enum(['scatter', 'row']).default('scatter'),
  iconSize: size,
})

/** 3 + 2 = □ with tally marks (or empty boxes to draw them) under each number. */
export const tallySum = z.object({
  items: z
    .array(z.object({ a: int(0, 10, 2), b: int(0, 10, 2) }))
    .min(1)
    .max(6)
    .default([{ a: 3, b: 2 }, { a: 2, b: 2 }, { a: 4, b: 1 }]),
  /** The first sum done, with its tallies, as an example. */
  example: z.boolean().default(true),
  /** Under the other sums: empty boxes for the child to draw strokes, or the tallies to count. */
  under: z.enum(['boxes', 'tallies']).default('boxes'),
})

/** Groups of tally sticks with "= ____", e.g. 10 | 10 | 2. */
export const tallyCount = z.object({
  rows: z.array(z.array(nums(1, 10)).min(1).max(6)).min(1).max(6).default([[10, 10, 2], [5, 3]]),
  /** plain sticks · gate: four and a slash · bundle: tens tied together. */
  style: z.enum(['plain', 'gate', 'bundle']).default('gate'),
})

/** "____ ten ____ units = 15". */
export const tensUnits = z.object({
  numbers: z.array(nums(0, 99)).min(1).max(10).default([15, 23, 31, 47]),
  /** A worked row first: 1 ten 0 units = 10. */
  example: z.boolean().default(true),
  /** Bundles of ten sticks and loose sticks beside each number. */
  bundles: z.boolean().default(false),
})

/** "Write the table of 2" (blank answers) or "Read table 3" (all filled in, in a box). */
export const timesTable = z.object({
  table: int(1, 12, 2),
  upTo: int(5, 12, 12),
  mode: z.enum(['write', 'read']).default('write'),
})

/** "10 ________": write the number in words. */
export const numberWords = z.object({
  numbers: z.array(nums(0, 1000)).min(1).max(30).default([1, 2, 3, 4, 5, 6, 7, 8, 9, 10]),
  columns,
})

/** Rows of boxes, some numbers left out ("Fill the boxes": 1, 3, 5, □, 9 …). */
export const numberGrid = z.object({
  start: int(0, 1000, 1),
  step: z.coerce.number().int().min(-100).max(100).refine((n) => n !== 0, { message: "The step can't be 0" }).default(2),
  length: int(2, 40, 10),
  /** How many are left out (the first is always shown). */
  hidden: int(0, 39, 4),
  columns: int(2, 10, 5),
})

/** A number line with some numbers left out. */
export const numberLine = z
  .object({
    from: int(0, 1000, 0),
    to: int(1, 1000, 10),
    step: int(1, 100, 1),
    blanks: int(0, 20, 3),
  })
  .refine((p) => p.to > p.from, { message: 'The end must be bigger than the start', path: ['to'] })
  .refine((p) => (p.to - p.from) / p.step <= 20, { message: 'At most 20 steps: make the step bigger', path: ['step'] })

/** A letter and an empty box: write the capital (or small) letter. */
export const letterBox = z.object({
  letters: text(26, 'abcdefgh').refine((s) => /[a-z]/i.test(s), { message: 'Type some letters' }),
  direction: z.enum(['lower_upper', 'upper_lower']).default('lower_upper'),
  layout: z.enum(['row', 'column']).default('row'),
})

/** a + t = ________ */
export const wordBuilder = z.object({
  items: z.array(z.array(text(4)).min(2).max(5)).min(1).max(12).default([['a', 't'], ['c', 'a', 't'], ['b', 'e', 'd'], ['p', 'o', 't']]),
  columns,
})

/** A picture and its word with letters left out: Boo __, Do __ r. */
export const missingLetter = z.object({
  items: z
    .array(z.object({ icon: iconId.optional(), word: text(20), hide: z.array(z.number().int().min(0).max(19)).default([]) }))
    .min(1)
    .max(10)
    .default([
      { icon: 'book', word: 'book', hide: [3] },
      { icon: 'door', word: 'door', hide: [2] },
      { icon: 'leaf', word: 'leaf', hide: [1] },
      { icon: 'moon', word: 'moon', hide: [2] },
    ]),
  columns,
})

/** Empty boxes with a caption under each: draw a picture and colour it. */
export const drawBox = z.object({
  items: z.array(z.object({ caption: text(80) })).min(1).max(6).default([{ caption: 'The sun is hot.' }, { caption: 'I drink with my cup.' }]),
  perRow: z.union([z.literal(1), z.literal(2)]).default(2),
  height: int(80, 400, 170),
})

/** "This is a ______" with a picture on the right. */
export const sentencePicture = z.object({
  stem: text(40, 'This is a'),
  items: z
    .array(z.object({ icon: iconId, word: text(30) }))
    .min(1)
    .max(8)
    .default([{ icon: 'chair', word: 'chair' }, { icon: 'cup', word: 'cup' }, { icon: 'fish', word: 'fish' }]),
  /** The first row filled in, as an example. */
  example: z.boolean().default(true),
})

/** A bordered table: Word | Opposite, Singular | Plural … Answer columns are left blank to write in. */
export const wordTable = z.object({
  headers: z.array(text(30)).min(2).max(4).default(['Word', 'Opposite']),
  rows: z.array(z.array(text(40)).max(4)).min(1).max(15).default([['big', 'small'], ['tall', 'short'], ['hot', 'cold'], ['up', 'down']]),
  answerCols: z.array(z.number().int().min(0).max(3)).default([1]),
})

/** A word and a line: Singular or Plural? */
export const singularPlural = z.object({
  choices: text(60, 'Singular or Plural'),
  items: z
    .array(z.object({ word: text(30), answer: text(30) }))
    .min(1)
    .max(20)
    .default([
      { word: 'boys', answer: 'Plural' },
      { word: 'cat', answer: 'Singular' },
      { word: 'books', answer: 'Plural' },
      { word: 'pen', answer: 'Singular' },
    ]),
  columns,
})

/** A big picture or shape to colour, with an instruction under it. */
export const colourIn = z.object({
  icon: iconId.default('ball'),
  size,
  caption: text(60, ''),
})

/** Empty boxes: "Put your finger print in the box". */
export const fingerprintBox = z.object({
  count: int(1, 4, 1),
  size: int(80, 200, 120),
  captions: z.array(text(40)).max(4).default([]),
})

const gridCell = z.object({ t: text(40), a: z.boolean().default(false) })
/** A table to fill in. Answer cells are blank on the child's copy. */
export const gridTable = z.object({
  cells: z
    .array(z.array(gridCell).min(1).max(8))
    .min(1)
    .max(15)
    .default([
      [{ t: 'State', a: false }, { t: 'Capital', a: false }],
      [{ t: 'Lagos', a: false }, { t: 'Ikeja', a: true }],
      [{ t: 'Oyo', a: false }, { t: 'Ibadan', a: true }],
      [{ t: 'Kano', a: false }, { t: 'Kano', a: true }],
    ]),
  /** First row bold, as headings. */
  header: z.boolean().default(true),
})

export const PARAMS = {
  picture_sum: pictureSum,
  vertical_op: verticalOp,
  trace_row: traceRow,
  match_pairs: matchPairs,
  picture_label: pictureLabel,
  answer_lines: answerLines,
  trace_lines: traceLines,
  trace_shape: traceShape,
  picture_subtract: pictureSubtract,
  count_objects: countObjects,
  tally_sum: tallySum,
  tally_count: tallyCount,
  tens_units: tensUnits,
  times_table: timesTable,
  number_words: numberWords,
  number_grid: numberGrid,
  number_line: numberLine,
  letter_box: letterBox,
  word_builder: wordBuilder,
  missing_letter: missingLetter,
  draw_box: drawBox,
  sentence_picture: sentencePicture,
  word_table: wordTable,
  singular_plural_choice: singularPlural,
  colour_in: colourIn,
  fingerprint_box: fingerprintBox,
  grid_table: gridTable,
} as const

export type DiagramType = keyof typeof PARAMS
export const DIAGRAM_TYPES = Object.keys(PARAMS) as DiagramType[]
export type ParamsOf<T extends DiagramType> = z.output<(typeof PARAMS)[T]>

export interface DiagramBlock<T extends DiagramType = DiagramType> {
  id: string
  type: T
  version: 1
  params: ParamsOf<T>
  /** Teachers' own pictures used in params: id → line-art paths (24×24). */
  art?: Record<string, string>
}

/** A question is text and diagrams in order: text → diagram → text … */
export type QuestionPart = { kind: 'text'; text: string } | { kind: 'diagram'; diagram: DiagramBlock }

/** The diagram fields a question can carry (inside the paper's sections JSON). */
export interface DiagramQuestionFields {
  parts?: QuestionPart[]
  answerMode?: AnswerMode
  answerKey?: unknown
  /** Multiple choice with pictures: a diagram for each option (same order as `options`), or null. */
  optionDiagrams?: (DiagramBlock | null)[]
}

export const newId = () => Math.random().toString(36).slice(2, 10)

/** A new block with the type's defaults. */
export function makeBlock<T extends DiagramType>(type: T, params: Partial<z.input<(typeof PARAMS)[T]>> = {}): DiagramBlock<T> {
  return { id: newId(), type, version: 1, params: PARAMS[type].parse(params) as ParamsOf<T> }
}

export type Parsed = { ok: true; block: DiagramBlock } | { ok: false; error: string }

/** Checks a block from anywhere (the editor, a saved paper, the AI). Fills in defaults. */
export function parseBlock(input: unknown): Parsed {
  const raw = (input ?? {}) as { id?: unknown; type?: unknown; params?: unknown }
  const type = String(raw.type) as DiagramType
  if (!(type in PARAMS)) return { ok: false, error: `Unknown diagram type "${String(raw.type)}"` }
  const r = PARAMS[type].safeParse(raw.params ?? {})
  if (!r.success) return { ok: false, error: `${type}: ${r.error.issues.map((i) => `${i.path.join('.') || 'params'} ${i.message}`).join('; ')}` }
  const id = typeof raw.id === 'string' && /^[\w-]{1,40}$/.test(raw.id) ? raw.id : newId()
  // Own pictures: only safe paths; every one the params use must be there (from the block or the library).
  const own: Record<string, string> = {}
  const rawArt = (input as { art?: unknown } | null)?.art
  if (rawArt && typeof rawArt === 'object') {
    for (const [k, v] of Object.entries(rawArt)) {
      const body = cleanArt(v)
      if (isCustomId(k) && body) own[k] = body
    }
  }
  const art = artFor(r.data, own)
  if (art) {
    const used = Object.keys(art).length
    if (used > MAX_ART_PER_BLOCK) return { ok: false, error: `${type}: at most ${MAX_ART_PER_BLOCK} of your own pictures in one diagram` }
    const missing = [...customIdsIn(r.data)].filter((k) => !(k in art))
    if (missing.length) return { ok: false, error: `${type}: a picture is missing (${missing.join(', ')})` }
  }
  return { ok: true, block: { id, type, version: 1, params: r.data, ...(art ? { art } : {}) } }
}

/** The parts of a question: its own, or (older questions) its text as one part. */
export function partsOf(q: { text?: string } & DiagramQuestionFields): QuestionPart[] {
  if (q.parts?.length) return q.parts
  return q.text?.trim() ? [{ kind: 'text', text: q.text }] : []
}
