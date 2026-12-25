import { useQuery } from '@tanstack/react-query'
import { get } from '@/core/api'
import { shortDate } from '@/core/date-field'
import { esc, safeUrl } from '@/core/pdf'
import { qrSvg } from './qr'

/** The staff member's own ID card (GET /staff/id-card), same data and rules as the web portal. */

export type IdCardField =
  | 'logo'
  | 'photo'
  | 'idNumber'
  | 'className'
  | 'gender'
  | 'bloodGroup'
  | 'dateOfBirth'
  | 'session'
  | 'department'
  | 'phone'
  | 'emergency'
  | 'barcode'
  | 'signature'
  | 'validUntil'
  | 'address'
  | 'qr'

export interface IdTemplate {
  orientation: 'portrait' | 'landscape'
  primaryColor: string
  accentColor: string
  motto: string
  staffTitle: string
  signatoryTitle: string
  returnNote: string
  signatureUrl: string | null
  validUntil: string | null
  fields: Record<IdCardField, boolean>
  /** Staff cards' own look (null = same as students). */
  staffLook?: { orientation?: 'portrait' | 'landscape'; primaryColor?: string; accentColor?: string } | null
}
export interface IdCardData {
  /** verifyBase + person.verifyCode = the link in the card's QR code. */
  verifyBase?: string
  school: { schoolName: string; logo: string | null; address: string | null; city: string | null; state: string | null; phone: string | null; email: string | null; initials: string }
  session: { name: string; endDate: string | null } | null
  template: Partial<IdTemplate> | null
  person: {
    id: string
    fullname: string
    photo: string | null
    idNumber: string
    role: string | null
    department: string | null
    gender: string | null
    phone: string | null
    emergencyName: string | null
    emergencyPhone: string | null
    locked: boolean
    verifyCode?: string
  }
  message: string | null
}

const DEFAULT: IdTemplate = {
  orientation: 'portrait',
  primaryColor: '#1e3a8a',
  accentColor: '#f59e0b',
  motto: '',
  staffTitle: 'Staff ID Card',
  signatoryTitle: 'Principal',
  returnNote: '',
  signatureUrl: null,
  validUntil: null,
  fields: { logo: true, photo: true, idNumber: true, className: true, gender: true, bloodGroup: true, dateOfBirth: false, session: true, department: true, phone: true, emergency: true, barcode: true, signature: true, validUntil: true, address: true, qr: true },
}

const HEX = /^#[0-9a-f]{6}$/i
export function normalize(raw: Partial<IdTemplate> | null): IdTemplate {
  const t = { ...DEFAULT, ...(raw ?? {}), fields: { ...DEFAULT.fields, ...(raw?.fields ?? {}) } }
  // This is a staff card: the school may have given staff their own shape and colours.
  const look = raw?.staffLook
  if (look) {
    if (look.orientation === 'portrait' || look.orientation === 'landscape') t.orientation = look.orientation
    if (look.primaryColor) t.primaryColor = look.primaryColor
    if (look.accentColor) t.accentColor = look.accentColor
  }
  // Colours go into styles and the PDF: only plain hex.
  if (!HEX.test(t.primaryColor)) t.primaryColor = DEFAULT.primaryColor
  if (!HEX.test(t.accentColor)) t.accentColor = DEFAULT.accentColor
  return t
}

export const useIdCard = () => useQuery({ queryKey: ['id-card'], queryFn: () => get<IdCardData>('/staff/id-card') })

/** Black or white, whichever reads better on the colour. */
export function textOn(hex: string) {
  const n = parseInt(hex.slice(1), 16)
  const [r, g, b] = [(n >> 16) & 255, (n >> 8) & 255, n & 255]
  return (r * 299 + g * 587 + b * 114) / 1000 > 150 ? '#111827' : '#ffffff'
}
export const initialsOf = (name: string) =>
  name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w.charAt(0).toUpperCase())
    .join('')

/** The lines on the front, in order (only fields the school turned on). */
export function frontLines(d: IdCardData, t: IdTemplate): [string, string][] {
  const until = t.validUntil || d.session?.endDate || null
  const out: [string, string | null | undefined | false][] = [
    ['Staff no.', t.fields.idNumber && d.person.idNumber],
    ['Department', t.fields.department && d.person.department],
    ['Gender', t.fields.gender && d.person.gender],
    ['Phone', t.fields.phone && d.person.phone],
    ['Session', t.fields.session && d.session?.name],
    ['Valid until', t.fields.validUntil && until && shortDate(until)],
  ]
  return out.filter((x): x is [string, string] => !!x[1])
}

/** The link the card's QR code opens (null when the server didn't send one or the school hid it). */
export const verifyUrl = (d: IdCardData, t: IdTemplate) => (t.fields.qr && d.verifyBase && d.person.verifyCode ? d.verifyBase + d.person.verifyCode : null)

export const returnNote = (d: IdCardData, t: IdTemplate) => t.returnNote.trim() || `This card is the property of ${d.school.schoolName}. If found, please return it to the school.`
export const schoolPlace = (d: IdCardData) => [d.school.address, d.school.city, d.school.state].filter(Boolean).join(', ')

// ----- Code 128 (set B) barcode, same as the web portal -----

const PATTERNS = (
  '212222 222122 222221 121223 121322 131222 122213 122312 132212 221213 221312 231212 112232 122132 122231 113222 ' +
  '123122 123221 223211 221132 221231 213212 223112 312131 311222 321122 321221 312212 322112 322211 212123 212321 ' +
  '232121 111323 131123 131321 112313 132113 132311 211313 231113 231311 112133 112331 132131 113123 113321 133121 ' +
  '313121 211331 231131 213113 213311 213131 311123 311321 331121 312113 312311 332111 314111 221411 431111 111224 ' +
  '111422 121124 121421 141122 141221 112214 112412 122114 122411 142112 142211 241211 221114 413111 241112 134111 ' +
  '111242 121142 121241 114212 124112 124211 411212 421112 421211 212141 214121 412121 111143 111341 131141 114113 ' +
  '114311 411113 411311 113141 114131 311141 411131 211412 211214 211232 2331112'
).split(' ')

/** Bar/space widths (bar first) in modules. */
export function code128(value: string): number[] {
  const codes = Array.from(value).map((ch) => {
    const c = ch.charCodeAt(0)
    return c >= 32 && c <= 127 ? c - 32 : 31
  })
  const check = codes.reduce((sum, c, i) => sum + c * (i + 1), 104) % 103
  return [104, ...codes, check, 106].flatMap((s) => Array.from(PATTERNS[s]).map(Number))
}

// ----- PDF -----

/** The card front and back at real size (85.6 × 54 mm), one per page. */
export function idCardHtml(d: IdCardData, t: IdTemplate) {
  const portrait = t.orientation === 'portrait'
  const [w, h] = portrait ? ['54mm', '85.6mm'] : ['85.6mm', '54mm']
  const p = t.primaryColor
  const on = textOn(p)
  const logo = t.fields.logo ? safeUrl(d.school.logo) : ''
  const photo = t.fields.photo ? safeUrl(d.person.photo) : ''
  const sig = t.fields.signature ? safeUrl(t.signatureUrl) : ''
  const widths = code128(d.person.idNumber)
  let bars = ''
  let x = 0
  widths.forEach((wd, i) => {
    if (i % 2 === 0) bars += `<rect x="${x}" y="0" width="${wd}" height="30" fill="#111827"/>`
    x += wd
  })
  const lines = frontLines(d, t)
    .map(([k, v]) => `<div class="kv"><span>${esc(k)}</span><b>${esc(v)}</b></div>`)
    .join('')
  return `<!DOCTYPE html><html><head><meta charset="utf-8"><style>
  @page{size:${w} ${h};margin:0} *{box-sizing:border-box} body{margin:0;font-family:-apple-system,Roboto,Helvetica,Arial,sans-serif}
  .card{width:${w};height:${h};overflow:hidden;position:relative;page-break-after:always;background:#fff;color:#111827;display:flex;flex-direction:column}
  .top{background:${p};color:${on};padding:2.5mm 3mm;display:flex;align-items:center;gap:2mm;border-bottom:1mm solid ${t.accentColor}}
  .top img{width:8mm;height:8mm;object-fit:contain;background:#fff;border-radius:50%} .school{font-weight:800;font-size:7pt;text-transform:uppercase;line-height:1.1}
  .title{font-size:5.5pt;opacity:.9} .body{flex:1;padding:2.5mm 3mm;display:flex;flex-direction:${portrait ? 'column' : 'row'};align-items:center;gap:2mm}
  .photo{width:${portrait ? '20mm' : '18mm'};height:${portrait ? '24mm' : '22mm'};border-radius:2mm;border:.6mm solid ${p};object-fit:cover;display:flex;align-items:center;justify-content:center;font-weight:800;font-size:14pt;color:${p};background:#eef2ff}
  .info{flex:1;width:100%;text-align:${portrait ? 'center' : 'left'}} .name{font-weight:800;font-size:8.5pt} .role{font-size:6.5pt;color:${p};font-weight:600;margin-bottom:1mm}
  .kv{display:flex;justify-content:space-between;font-size:5.8pt;padding:.3mm 0;border-bottom:.2mm dashed #e5e7eb;gap:2mm} .kv span{color:#6b7280}
  .back{padding:3mm;font-size:6pt;gap:1.5mm;justify-content:space-between} .back h4{margin:0;font-size:6.5pt;color:${p}} .muted{color:#4b5563}
  .sig{text-align:center} .sig img{max-height:8mm;max-width:28mm} .sig div{border-top:.2mm solid #9ca3af;font-size:5.5pt;padding-top:.5mm}
  .band{height:2mm;background:${p}}
  .ribbon{position:absolute;top:3mm;right:-7mm;width:28mm;transform:rotate(45deg);background:${t.accentColor};color:${textOn(t.accentColor)};text-align:center;font-size:5.5pt;font-weight:800;letter-spacing:.6mm;padding:.4mm 0}
  .qr{text-align:center;font-size:4.5pt;font-weight:700;color:#374151}
  </style></head><body>
  <div class="card"><div class="top">${logo ? `<img src="${logo}"/>` : ''}<div><div class="school">${esc(d.school.schoolName)}</div><div class="title">${esc(t.staffTitle)}</div></div></div>
  <div class="body">${t.fields.photo ? (photo ? `<img class="photo" src="${photo}"/>` : `<div class="photo">${esc(initialsOf(d.person.fullname))}</div>`) : ''}
  <div class="info"><div class="name">${esc(d.person.fullname)}</div>${t.fields.className && d.person.role ? `<div class="role">${esc(d.person.role)}</div>` : ''}${lines}</div></div><div class="band"></div><div class="ribbon">STAFF</div></div>
  <div class="card back">${t.fields.emergency && d.person.emergencyName ? `<div><h4>In an emergency</h4><div>${esc(d.person.emergencyName)}</div><div class="muted">${esc(d.person.emergencyPhone ?? '')}</div></div>` : ''}
  <div class="muted">${esc(returnNote(d, t))}</div>
  ${t.fields.address ? `<div class="muted">${esc(schoolPlace(d))}${d.school.phone ? `<br/>${esc(d.school.phone)}` : ''}${d.school.email ? `<br/>${esc(d.school.email)}` : ''}</div>` : ''}
  ${t.fields.barcode ? `<div><svg viewBox="0 0 ${x} 30" preserveAspectRatio="none" style="width:100%;height:8mm" shape-rendering="crispEdges">${bars}</svg><div style="text-align:center;font-size:5.5pt;letter-spacing:.3mm">${esc(d.person.idNumber)}</div></div>` : ''}
  ${verifyUrl(d, t) ? `<div class="qr">${qrSvg(verifyUrl(d, t)!, '15mm')}<div>SCAN TO VERIFY</div></div>` : ''}
  ${t.fields.signature ? `<div class="sig">${sig ? `<img src="${sig}"/>` : '<div style="height:6mm;border:0"></div>'}<div>${esc(t.signatoryTitle)}</div></div>` : ''}</div>
  </body></html>`
}
