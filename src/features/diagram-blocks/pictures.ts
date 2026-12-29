/**
 * Teachers' own pictures (uploaded and turned into line art).
 *
 * A picture is drawn like a library icon: stroked paths in a 24×24 box. Its id looks like "u-k3x9p2"
 * and each block carries the pictures it uses in `art`, so a paper prints anywhere (PDF, Word,
 * another teacher's computer) without looking anything up.
 *
 * The body goes straight into SVG on screen, so only plain <path d="…"/> with path numbers is allowed.
 */
import { ICONS } from './icons.generated'

export const CUSTOM_ID = /^u-[a-z0-9]{4,16}$/
export const isCustomId = (id: unknown): id is string => typeof id === 'string' && CUSTOM_ID.test(id)

/** Largest body we keep (about 400 short paths). */
export const MAX_ART = 24_000
/** Most custom pictures one block can carry. */
export const MAX_ART_PER_BLOCK = 8

const PATH = /<path d="([MLHVQCSTAZmlhvqcstaz0-9 .,-]{1,6000})"\s*\/>/y

/** The body if it is only safe paths, else null. */
export function cleanArt(body: unknown): string | null {
  if (typeof body !== 'string' || !body.length || body.length > MAX_ART) return null
  PATH.lastIndex = 0
  const out: string[] = []
  while (PATH.lastIndex < body.length) {
    const m = PATH.exec(body)
    if (!m) return null
    out.push(`<path d="${m[1]}"/>`)
  }
  return out.length ? out.join('') : null
}

/** Pictures this browser (or server) has seen: the school's library, loaded by the editor. */
const known = new Map<string, { name: string; body: string }>()
export function rememberPictures(list: { id: string; name: string; body: string }[]) {
  for (const p of list) {
    const body = cleanArt(p.body)
    if (isCustomId(p.id) && body) known.set(p.id, { name: p.name, body })
  }
}
export const knownPicture = (id: string) => known.get(id)

/** The block being drawn: its own pictures win over the library. Set only while rendering (synchronous). */
let active: Record<string, string> | undefined
export function withArt<T>(art: Record<string, string> | undefined, draw: () => T): T {
  const before = active
  active = art
  try {
    return draw()
  } finally {
    active = before
  }
}

/** The 24×24 body for a library icon or a teacher's picture. */
export function pictureBody(id: string): string | undefined {
  if (id in ICONS) return ICONS[id].body
  if (!isCustomId(id)) return undefined
  return active?.[id] ?? known.get(id)?.body
}

export const pictureName = (id: string): string | undefined => (id in ICONS ? ICONS[id].name : known.get(id)?.name)

/** Every custom picture id used anywhere in a block's params. */
export function customIdsIn(value: unknown, found = new Set<string>()): Set<string> {
  if (isCustomId(value)) found.add(value)
  else if (Array.isArray(value)) value.forEach((v) => customIdsIn(v, found))
  else if (value && typeof value === 'object') Object.values(value).forEach((v) => customIdsIn(v, found))
  return found
}

/**
 * The pictures a block needs, from its own copy or the library; unused ones are dropped.
 * Returns undefined when the block uses none.
 */
export function artFor(params: unknown, own?: Record<string, string>): Record<string, string> | undefined {
  const ids = [...customIdsIn(params)]
  if (!ids.length) return undefined
  const art: Record<string, string> = {}
  for (const id of ids) {
    const body = own?.[id] ?? known.get(id)?.body
    if (body) art[id] = body
  }
  return art
}
