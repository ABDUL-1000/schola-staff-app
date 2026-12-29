/**
 * The one renderer: a diagram block → SVG. Used by the editor, previews, PDF and Word export,
 * in the browser and on the server, so every copy of a paper looks the same.
 */
import { parseBlock } from './schema'
import type { DiagramBlock, DiagramType, ParamsOf } from './schema'
import { answerLines, matchPairs, pictureLabel, pictureSum, traceRow, verticalOp } from './renderers'
import * as more from './renderers-more'
import type { TableModel } from './renderers-more'
import { box, text, wrap } from './svg'
import { withArt } from './pictures'
import type { RenderOptions, Rendered } from './svg'

type Renderer<T extends DiagramType> = (p: ParamsOf<T>, o: RenderOptions, id: string) => Rendered

const RENDERERS: { [T in DiagramType]: Renderer<T> } = {
  picture_sum: pictureSum,
  vertical_op: verticalOp,
  trace_row: traceRow,
  match_pairs: matchPairs,
  picture_label: pictureLabel,
  answer_lines: answerLines,
  trace_lines: more.traceLines,
  trace_shape: more.traceShape,
  picture_subtract: more.pictureSubtract,
  count_objects: more.countObjects,
  tally_sum: more.tallySum,
  tally_count: more.tallyCount,
  tens_units: more.tensUnits,
  times_table: more.timesTable,
  number_words: more.numberWords,
  number_grid: more.numberGrid,
  number_line: more.numberLine,
  letter_box: more.letterBox,
  word_builder: more.wordBuilder,
  missing_letter: more.missingLetter,
  draw_box: more.drawBox,
  sentence_picture: more.sentencePicture,
  word_table: more.wordTable,
  singular_plural_choice: more.singularPlural,
  colour_in: more.colourIn,
  fingerprint_box: more.fingerprintBox,
  grid_table: more.gridTable,
}

/** A grey box saying the diagram couldn't be drawn (bad data), so a paper still prints. */
export function placeholder(message = 'Diagram needs fixing'): Rendered {
  return wrap(box(0, 0, 320, 60, { dash: '6 5', colour: '#9ca3af' }) + text(message, 160, 37, 16, { anchor: 'middle', colour: '#6b7280' }), 320, 60)
}

/** Draws a block. Blocks are checked first; one that doesn't pass is drawn as a placeholder. */
export function renderBlock(block: DiagramBlock | unknown, options: RenderOptions = {}): Rendered {
  const parsed = parseBlock(block)
  if (!parsed.ok) return placeholder()
  const b = parsed.block
  return withArt(b.art, () => (RENDERERS[b.type] as Renderer<DiagramType>)(b.params, options, b.id))
}

/**
 * Table types as rows of cells (word export makes them real, editable Word tables).
 * null for every other type, or a block that doesn't pass its checks.
 */
export function tableOf(block: DiagramBlock | unknown, options: RenderOptions = {}): TableModel | null {
  const parsed = parseBlock(block)
  if (!parsed.ok) return null
  const b = parsed.block
  if (b.type === 'word_table') return more.wordTableModel(b.params as ParamsOf<'word_table'>, options)
  if (b.type === 'grid_table') return more.gridTableModel(b.params as ParamsOf<'grid_table'>, options)
  return null
}
