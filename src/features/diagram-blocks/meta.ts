/**
 * What the editor needs to know about each diagram type: names and groups for the gallery,
 * the answer key, "Randomise", and quick templates that make a whole question.
 * Pure data and functions (shared with the backend and the staff app).
 */
import { ICONS } from './icons.generated'
import { pictureName } from './pictures'
import { makeBlock, newId } from './schema'
import type { AnswerMode, DiagramBlock, DiagramType, ParamsOf, QuestionPart } from './schema'
import { derange } from './renderers'
import { gridHidden, lettersOf, lineBlanks, numberInWords, otherCase } from './renderers-more'

export const GALLERY_GROUPS = ['Tracing', 'Numbers', 'Literacy', 'Activities'] as const
export type GalleryGroup = (typeof GALLERY_GROUPS)[number]

export const TYPE_INFO: Record<DiagramType, { name: string; group: GalleryGroup; hint: string }> = {
  trace_row: { name: 'Tracing row', group: 'Tracing', hint: 'A model letter, number or word, then dotted copies to trace.' },
  picture_sum: { name: 'Picture sum', group: 'Numbers', hint: '2 apples + 3 apples = □. Also take-away.' },
  vertical_op: { name: 'Column sums', group: 'Numbers', hint: 'Sums written down, e.g. 53 + 43, with T U headings.' },
  match_pairs: { name: 'Match', group: 'Literacy', hint: 'Join each picture to its word with a line.' },
  picture_label: { name: 'Label the pictures', group: 'Literacy', hint: 'Pictures with a line under each to write the word.' },
  answer_lines: { name: 'Answer lines', group: 'Activities', hint: 'Lines to write on, (a)–(e) or 1–5. Or the answers to read aloud.' },
  trace_lines: { name: 'Patterns to trace', group: 'Tracing', hint: 'Straight, slanting, curved, zig-zag, wave, loops and circles.' },
  trace_shape: { name: 'Trace a shape', group: 'Tracing', hint: 'A dotted shape or picture to trace and colour.' },
  picture_subtract: { name: 'Take away (one row)', group: 'Numbers', hint: '5 leaves, then 5 − 3 = ____. Can cross some out as an example.' },
  count_objects: { name: 'Count the objects', group: 'Numbers', hint: 'Pictures scattered or in a row, and a box for how many.' },
  tally_sum: { name: 'Tally sums', group: 'Numbers', hint: '3 + 2 = □ with tally marks, or boxes to draw them in.' },
  tally_count: { name: 'Count the tallies', group: 'Numbers', hint: 'Groups of sticks, e.g. 10 | 10 | 2 = ____.' },
  tens_units: { name: 'Tens and units', group: 'Numbers', hint: '____ ten ____ units = 15, with bundles if you like.' },
  times_table: { name: 'Times table', group: 'Numbers', hint: 'Write the table of 2, or read table 3 in a box.' },
  number_words: { name: 'Numbers in words', group: 'Numbers', hint: '10 ________: write the number in words.' },
  number_grid: { name: 'Fill the boxes', group: 'Numbers', hint: '1, 3, 5, □, 9 … with some numbers left out.' },
  number_line: { name: 'Number line', group: 'Numbers', hint: 'A line from 0 to 10 (or any range) with gaps to fill.' },
  letter_box: { name: 'Capital and small letters', group: 'Literacy', hint: 'a □  b □: write the capital letter beside the small one.' },
  word_builder: { name: 'Build the word', group: 'Literacy', hint: 'a + t = ________, c + a + t = ________.' },
  missing_letter: { name: 'Missing letters', group: 'Literacy', hint: 'A picture and its word with letters left out: Boo __.' },
  draw_box: { name: 'Draw and colour', group: 'Literacy', hint: 'Empty boxes with a sentence under each.' },
  sentence_picture: { name: 'This is a ____', group: 'Literacy', hint: 'A sentence to finish, with the picture beside it.' },
  word_table: { name: 'Word table', group: 'Literacy', hint: 'Word | Opposite, Singular | Plural, Present | Past …' },
  singular_plural_choice: { name: 'Singular or plural', group: 'Literacy', hint: 'A word and a line: write singular or plural.' },
  colour_in: { name: 'Colour the picture', group: 'Literacy', hint: 'A big picture to colour, e.g. "Colour the ball red".' },
  fingerprint_box: { name: 'Finger print box', group: 'Activities', hint: 'An empty box: put your finger print in the box.' },
  grid_table: { name: 'Table to fill', group: 'Activities', hint: 'Any table, with the cells the child fills left blank.' },
}

/* ── Answer keys ───────────────────────────────────────────────────── */

const label = (x: { icon?: string; text?: string }) => (x.text?.trim() ? x.text.trim() : x.icon ? (pictureName(x.icon) ?? 'picture') : '')

/** The answer a block expects (null: nothing to mark, e.g. tracing). */
export function answerFor(b: DiagramBlock): unknown {
  switch (b.type) {
    case 'picture_sum': {
      const p = b.params as ParamsOf<'picture_sum'>
      return p.op === '+' ? p.a + p.b : p.a - p.b
    }
    case 'vertical_op':
      return (b.params as ParamsOf<'vertical_op'>).items.map((it) => (it.op === '+' ? it.a + it.b : it.op === '-' ? it.a - it.b : it.a * it.b))
    case 'match_pairs':
      return (b.params as ParamsOf<'match_pairs'>).pairs.map((q) => [label(q.left), label(q.right)])
    case 'picture_label':
      return (b.params as ParamsOf<'picture_label'>).items.map((it) => it.answer)
    case 'answer_lines': {
      const a = (b.params as ParamsOf<'answer_lines'>).answers.filter((x) => x.trim())
      return a.length ? a : null
    }
    case 'picture_subtract': {
      const p = b.params as ParamsOf<'picture_subtract'>
      return p.total - p.take
    }
    case 'count_objects':
      return (b.params as ParamsOf<'count_objects'>).count
    case 'tally_sum':
      return (b.params as ParamsOf<'tally_sum'>).items.map((it) => it.a + it.b)
    case 'tally_count':
      return (b.params as ParamsOf<'tally_count'>).rows.map((r) => r.reduce((x, y) => x + y, 0))
    case 'tens_units':
      return (b.params as ParamsOf<'tens_units'>).numbers.map((n) => ({ tens: Math.floor(n / 10), units: n % 10 }))
    case 'times_table': {
      const p = b.params as ParamsOf<'times_table'>
      return p.mode === 'read' ? null : Array.from({ length: p.upTo }, (_, i) => p.table * (i + 1))
    }
    case 'number_words':
      return (b.params as ParamsOf<'number_words'>).numbers.map(numberInWords)
    case 'number_grid': {
      const p = b.params as ParamsOf<'number_grid'>
      return gridHidden(p, b.id).map((i) => p.start + i * p.step)
    }
    case 'number_line': {
      const p = b.params as ParamsOf<'number_line'>
      return lineBlanks(p, b.id).map((i) => p.from + i * p.step)
    }
    case 'letter_box':
      return lettersOf(b.params as ParamsOf<'letter_box'>).map(otherCase)
    case 'word_builder':
      return (b.params as ParamsOf<'word_builder'>).items.map((parts) => parts.join('').replace(/\s/g, ''))
    case 'missing_letter':
      return (b.params as ParamsOf<'missing_letter'>).items.map((it) => it.hide.map((k) => Array.from(it.word)[k] ?? '').join(''))
    case 'sentence_picture':
      return (b.params as ParamsOf<'sentence_picture'>).items.map((it) => it.word)
    case 'word_table': {
      const p = b.params as ParamsOf<'word_table'>
      return p.rows.map((r) => p.answerCols.map((c) => r[c] ?? ''))
    }
    case 'singular_plural_choice':
      return (b.params as ParamsOf<'singular_plural_choice'>).items.map((it) => it.answer)
    case 'grid_table': {
      const a = (b.params as ParamsOf<'grid_table'>).cells.flatMap((r) => r.filter((c) => c.a).map((c) => c.t))
      return a.length ? a : null
    }
    case 'trace_row':
    case 'trace_lines':
    case 'trace_shape':
    case 'draw_box':
    case 'colour_in':
    case 'fingerprint_box':
      return null
  }
}

/**
 * A name for a picture option ("mango", "3 balls"): the option's text, which is the answer key and
 * what CBT shows, while the paper prints only the picture.
 */
export function optionName(b: DiagramBlock): string {
  const p = b.params as { icon?: string; count?: number; total?: number }
  // "Ball (football)" → "ball"
  const name = p.icon ? (pictureName(p.icon) ?? 'picture').replace(/\s*\(.*?\)/g, '').toLowerCase() : TYPE_INFO[b.type].name
  if (b.type === 'count_objects' && p.count) return `${p.count} ${name}`
  return name
}

/** The question's answer key: one entry per diagram that has an answer. */
export function answerKeyOf(parts: QuestionPart[]) {
  const key = parts.flatMap((p) => {
    if (p.kind !== 'diagram') return []
    const answer = answerFor(p.diagram)
    return answer === null ? [] : [{ block: p.diagram.id, type: p.diagram.type, answer }]
  })
  return key.length ? key : undefined
}

/** All the text of a question, for places that only show text (lists, search, older exports). */
export const textOfParts = (parts: QuestionPart[]) =>
  parts
    .flatMap((p) => (p.kind === 'text' && p.text.trim() ? [p.text.trim()] : []))
    .join('\n')

/**
 * The parts with the written answers taken out, for anyone who may not see the marking guide.
 * Answers the child reads aloud stay: they are printed on the student's paper too.
 * Letter boxes keep their count: each letter becomes a blank.
 * (Sums and matches carry no stored answer; the teacher's copy works them out.)
 */
export function withoutAnswers(parts: QuestionPart[], mode: AnswerMode = 'write'): QuestionPart[] {
  if (mode === 'oral_read') return parts
  return parts.map((p) => {
    if (p.kind !== 'diagram') return p
    const b = p.diagram
    if (b.type === 'picture_label') {
      const params = b.params as ParamsOf<'picture_label'>
      return { ...p, diagram: { ...b, params: { ...params, items: params.items.map((it) => ({ ...it, answer: '_'.repeat(Array.from(it.answer.trim()).length) })) } } }
    }
    if (b.type === 'answer_lines') return { ...p, diagram: { ...b, params: { ...(b.params as ParamsOf<'answer_lines'>), answers: [] } } }
    const blank = (s: string) => '_'.repeat(Array.from(s.trim()).length)
    const withParams = (params: object): QuestionPart => ({ ...p, diagram: { ...b, params } as DiagramBlock })
    switch (b.type) {
      case 'missing_letter': {
        const q = b.params as ParamsOf<'missing_letter'>
        return withParams({ ...q, items: q.items.map((it) => ({ ...it, word: Array.from(it.word).map((ch, k) => (it.hide.includes(k) ? '_' : ch)).join('') })) })
      }
      case 'sentence_picture': {
        const q = b.params as ParamsOf<'sentence_picture'>
        // The worked example stays: it is printed for the child.
        return withParams({ ...q, items: q.items.map((it, i) => (q.example && i === 0 ? it : { ...it, word: blank(it.word) })) })
      }
      case 'word_table': {
        const q = b.params as ParamsOf<'word_table'>
        return withParams({ ...q, rows: q.rows.map((r) => r.map((c, k) => (q.answerCols.includes(k) ? '' : c))) })
      }
      case 'singular_plural_choice': {
        const q = b.params as ParamsOf<'singular_plural_choice'>
        return withParams({ ...q, items: q.items.map((it) => ({ ...it, answer: '' })) })
      }
      case 'grid_table': {
        const q = b.params as ParamsOf<'grid_table'>
        return withParams({ ...q, cells: q.cells.map((r) => r.map((c) => (c.a ? { ...c, t: '' } : c))) })
      }
      default:
        return p
    }
  })
}

/* ── Randomise ─────────────────────────────────────────────────────── */

const int = (lo: number, hi: number) => lo + Math.floor(Math.random() * (hi - lo + 1))
const pick = <T,>(xs: T[]): T => xs[Math.floor(Math.random() * xs.length)]
const COUNTING = Object.entries(ICONS).filter(([, d]) => d.group === 'counting').map(([id]) => id)
const WORDS = Object.entries(ICONS).filter(([, d]) => d.group === 'words' && /^[a-z]+$/i.test(d.name)).map(([id, d]) => ({ id, word: d.name.toLowerCase() }))

/** New numbers or pictures for a block (null: this type has nothing to randomise). */
export function randomise(b: DiagramBlock): DiagramBlock | null {
  switch (b.type) {
    case 'picture_sum': {
      const p = b.params as ParamsOf<'picture_sum'>
      const a = p.op === '+' ? int(1, 5) : int(3, 9)
      const bb = p.op === '+' ? int(1, Math.min(5, 10 - a)) : int(1, a - 1)
      return { ...b, params: { ...p, icon: pick(COUNTING), iconB: undefined, a, b: bb } }
    }
    case 'vertical_op': {
      const p = b.params as ParamsOf<'vertical_op'>
      return {
        ...b,
        params: {
          ...p,
          items: p.items.map((it) => {
            if (it.op === '×') return { ...it, a: int(2, 12), b: int(2, 9) }
            const a = int(20, 99)
            return { ...it, a, b: it.op === '-' ? int(10, a) : int(10, 99 - a > 10 ? 99 - a : 10) }
          }),
        },
      }
    }
    case 'match_pairs':
      return { ...b, params: { ...(b.params as ParamsOf<'match_pairs'>), order: derange((b.params as ParamsOf<'match_pairs'>).pairs.length, newId()) } }
    case 'picture_label': {
      const p = b.params as ParamsOf<'picture_label'>
      const pool = [...WORDS].sort(() => Math.random() - 0.5).slice(0, p.items.length)
      return { ...b, params: { ...p, items: pool.map((w) => ({ icon: w.id, answer: w.word })) } }
    }
    case 'picture_subtract': {
      const p = b.params as ParamsOf<'picture_subtract'>
      const total = int(4, 10)
      return { ...b, params: { ...p, icon: pick(COUNTING), total, take: int(1, total - 1) } }
    }
    case 'count_objects':
      return { ...b, params: { ...(b.params as ParamsOf<'count_objects'>), icon: pick(COUNTING), count: int(3, 10) } }
    case 'tally_sum': {
      const p = b.params as ParamsOf<'tally_sum'>
      return { ...b, params: { ...p, items: p.items.map(() => ({ a: int(1, 5), b: int(1, 4) })) } }
    }
    case 'tally_count': {
      const p = b.params as ParamsOf<'tally_count'>
      return { ...b, params: { ...p, rows: p.rows.map((r) => r.map((_, i) => (i < r.length - 1 ? 10 : int(1, 9)))) } }
    }
    case 'tens_units': {
      const p = b.params as ParamsOf<'tens_units'>
      return { ...b, params: { ...p, numbers: p.numbers.map(() => int(11, 99)) } }
    }
    case 'times_table':
      return { ...b, params: { ...(b.params as ParamsOf<'times_table'>), table: int(2, 12) } }
    case 'number_words': {
      const p = b.params as ParamsOf<'number_words'>
      return { ...b, params: { ...p, numbers: p.numbers.map(() => int(1, 100)) } }
    }
    case 'number_grid': {
      // A new start and step, and a new choice of boxes to leave out.
      const p = b.params as ParamsOf<'number_grid'>
      return { ...b, id: newId(), params: { ...p, start: int(0, 20), step: pick([1, 2, 5, 10]) } }
    }
    case 'number_line':
      return { ...b, id: newId() }
    case 'letter_box': {
      const p = b.params as ParamsOf<'letter_box'>
      const n = Math.max(1, Array.from(p.letters.replace(/[^a-z]/gi, '')).length)
      const letters = [...'abcdefghijklmnopqrstuvwxyz'].sort(() => Math.random() - 0.5).slice(0, n).join('')
      return { ...b, params: { ...p, letters } }
    }
    case 'missing_letter': {
      const p = b.params as ParamsOf<'missing_letter'>
      const pool = [...WORDS].filter((w) => w.word.length >= 3).sort(() => Math.random() - 0.5).slice(0, p.items.length)
      return { ...b, params: { ...p, items: pool.map((w) => ({ icon: w.id, word: w.word, hide: [int(1, w.word.length - 1)] })) } }
    }
    case 'sentence_picture': {
      const p = b.params as ParamsOf<'sentence_picture'>
      const pool = [...WORDS].sort(() => Math.random() - 0.5).slice(0, p.items.length)
      return { ...b, params: { ...p, items: pool.map((w) => ({ icon: w.id, word: w.word })) } }
    }
    default:
      return null
  }
}

/* ── Quick templates: a whole question, ready to edit ──────────────── */

export interface QuestionTemplate {
  id: string
  name: string
  hint: string
  make: () => { text: string; parts: QuestionPart[]; answerMode: AnswerMode; marks: number }
}

const d = (diagram: DiagramBlock): QuestionPart => ({ kind: 'diagram', diagram })
const t = (text: string): QuestionPart => ({ kind: 'text', text })
const OPS: ('+' | '-')[] = ['+', '-']
const fruitSum = (op: '+' | '-') => randomise(makeBlock('picture_sum', { op, ...(op === '-' ? { a: 5, b: 2 } : {}) })) as DiagramBlock

export const TEMPLATES: QuestionTemplate[] = [
  {
    id: 'picture-addition-5',
    name: 'Nursery 2 Numeracy: picture addition × 5',
    hint: 'Five picture sums with fruits and objects, answers up to 10.',
    make: () => ({ text: 'Add the pictures and write the answer in the box.', parts: [t('Add the pictures and write the answer in the box.'), ...Array.from({ length: 5 }, () => d(fruitSum('+')))], answerMode: 'write', marks: 5 }),
  },
  {
    id: 'picture-takeaway-4',
    name: 'Picture take-away × 4',
    hint: 'Four take-away sums with pictures.',
    make: () => ({ text: 'Take away and write the answer.', parts: [t('Take away and write the answer.'), ...Array.from({ length: 4 }, () => d(fruitSum('-')))], answerMode: 'write', marks: 4 }),
  },
  {
    id: 'column-sums-8',
    name: 'Column sums × 8 (T U)',
    hint: 'Eight 2-digit sums under a T U heading.',
    make: () => {
      const b = randomise(makeBlock('vertical_op', { header: 'TU', items: Array.from({ length: 8 }, (_, i) => ({ a: 50, b: 20, op: OPS[i % 2] })) })) as DiagramBlock
      return { text: 'Add or subtract.', parts: [t('Add or subtract.'), d(b)], answerMode: 'write', marks: 8 }
    },
  },
  {
    id: 'trace-letters-a-e',
    name: 'Tracing: letters A–E',
    hint: 'One tracing row for each letter.',
    make: () => ({ text: 'Trace the letters.', parts: [t('Trace the letters.'), ...['A', 'B', 'C', 'D', 'E'].map((x) => d(makeBlock('trace_row', { text: x, size: 'M', copies: 5 })))], answerMode: 'write', marks: 5 }),
  },
  {
    id: 'trace-numbers-1-5',
    name: 'Tracing: numbers 1–5',
    hint: 'One tracing row for each number.',
    make: () => ({ text: 'Trace the numbers.', parts: [t('Trace the numbers.'), ...['1', '2', '3', '4', '5'].map((x) => d(makeBlock('trace_row', { text: x, size: 'M', copies: 5 })))], answerMode: 'write', marks: 5 }),
  },
  {
    id: 'match-pictures-words',
    name: 'Match the pictures to the words',
    hint: 'Four pictures and their words, shuffled.',
    make: () => {
      const pool = [...WORDS].sort(() => Math.random() - 0.5).slice(0, 4)
      const b = makeBlock('match_pairs', { pairs: pool.map((w) => ({ left: { icon: w.id }, right: { text: w.word } })) })
      return { text: 'Match the pictures to the words.', parts: [t('Match the pictures to the words.'), d(b)], answerMode: 'write', marks: 4 }
    },
  },
  {
    id: 'label-pictures-6',
    name: 'Look at the pictures and write the words',
    hint: 'Six pictures, a line under each.',
    make: () => {
      const b = randomise(makeBlock('picture_label', { items: Array.from({ length: 6 }, () => ({ icon: 'fish', answer: 'fish' })) })) as DiagramBlock
      return { text: 'Look at the pictures and write the words underneath.', parts: [t('Look at the pictures and write the words underneath.'), d(b)], answerMode: 'write', marks: 6 }
    },
  },
  {
    id: 'count-and-write-4',
    name: 'Count and write × 4',
    hint: 'Four groups of pictures to count, a box for each.',
    make: () => ({
      text: 'Count and write the number of objects.',
      parts: [t('Count and write the number of objects.'), ...Array.from({ length: 4 }, () => d(randomise(makeBlock('count_objects')) as DiagramBlock))],
      answerMode: 'write',
      marks: 4,
    }),
  },
  {
    id: 'tally-sums',
    name: 'Tally sums (with an example)',
    hint: 'Count and write the correct answer: the first one is done.',
    make: () => ({ text: 'Count and write the correct answer.', parts: [t('Count and write the correct answer.'), d(randomise(makeBlock('tally_sum', { items: [{ a: 3, b: 2 }, { a: 2, b: 2 }, { a: 4, b: 1 }, { a: 1, b: 3 }] })) as DiagramBlock)], answerMode: 'write', marks: 3 }),
  },
  {
    id: 'table-of-2',
    name: 'Write the table of 2',
    hint: '2 × 1 to 2 × 12 with lines for the answers.',
    make: () => ({ text: 'Write the table of 2.', parts: [t('Write the table of 2.'), d(makeBlock('times_table', { table: 2 }))], answerMode: 'write', marks: 12 }),
  },
  {
    id: 'fill-the-boxes',
    name: 'Fill the boxes (counting in 2s)',
    hint: '1, 3, 5 … with four numbers left out.',
    make: () => ({ text: 'Fill the boxes.', parts: [t('Fill the boxes.'), d(makeBlock('number_grid'))], answerMode: 'write', marks: 4 }),
  },
  {
    id: 'capital-letters',
    name: 'Write the capital letters',
    hint: 'a to h, a box beside each.',
    make: () => ({ text: 'Write the upper-case letter next to the lower-case letter.', parts: [t('Write the upper-case letter next to the lower-case letter.'), d(makeBlock('letter_box'))], answerMode: 'write', marks: 8 }),
  },
  {
    id: 'missing-letters',
    name: 'Fill in the missing letters',
    hint: 'Four pictures and their words with a letter left out.',
    make: () => ({ text: 'Fill in the missing letters.', parts: [t('Fill in the missing letters.'), d(randomise(makeBlock('missing_letter')) as DiagramBlock)], answerMode: 'write', marks: 4 }),
  },
  {
    id: 'pre-writing',
    name: 'Pre-writing patterns',
    hint: 'Zig-zag, wave and loops to trace.',
    make: () => ({
      text: 'Trace the patterns.',
      parts: [t('Trace the patterns.'), ...(['zigzag', 'wave', 'loops'] as const).map((pattern) => d(makeBlock('trace_lines', { pattern, rows: 1 })))],
      answerMode: 'write',
      marks: 3,
    }),
  },
  {
    id: 'draw-and-colour',
    name: 'Draw and colour',
    hint: 'Two boxes with a sentence under each.',
    make: () => ({ text: 'Draw a picture and colour it.', parts: [t('Draw a picture and colour it.'), d(makeBlock('draw_box'))], answerMode: 'write', marks: 4 }),
  },
  {
    id: 'mention-read-aloud',
    name: 'Mention… (read aloud)',
    hint: 'The answers are printed; the child reads them to the teacher.',
    make: () => ({
      text: 'Mention the classes of food you know.',
      parts: [t('Mention the classes of food you know.'), d(makeBlock('answer_lines', { count: 4, answers: ['Protein', 'Carbohydrate', 'Vitamins', 'Fats and oil'] }))],
      answerMode: 'oral_read',
      marks: 4,
    }),
  },
]
