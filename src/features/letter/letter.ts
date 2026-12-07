import { useQuery } from '@tanstack/react-query'
import { get } from '@/core/api'
import { esc, safeUrl } from '@/core/pdf'

/** The staff member's appointment letter (GET /staff/appointment-letter), as the school sent it. */

export interface LetterContent {
  kind: 'admission' | 'appointment'
  style: 'classic' | 'modern'
  accentColor: string
  showLogo: boolean
  motto: string
  school: { schoolName: string; logo: string | null; address: string | null; city: string | null; state: string | null; phone: string | null; email: string | null }
  reference: string
  date: string
  recipient: string[]
  title: string
  salutation: string
  paragraphs: string[]
  closing: string
  signatory: { name: string; title: string; signatureUrl: string | null }
  stampUrl: string | null
  footerNote: string
  subject: string
}
export interface MyLetter {
  letter: { id: string; content: LetterContent; sentAt: string } | null
}

export const useAppointmentLetter = () => useQuery({ queryKey: ['letter', 'appointment'], queryFn: () => get<MyLetter>('/staff/appointment-letter') })

const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December']
export const longDate = (iso: string) => {
  const d = new Date(iso)
  return `${d.getDate()} ${MONTHS[d.getMonth()]} ${d.getFullYear()}`
}
const HEX = /^#[0-9a-f]{3,8}$/i
export const accentOf = (c: LetterContent) => (HEX.test(c.accentColor) ? c.accentColor : '#0B5CAB')
export const initials = (name: string) =>
  name
    .split(/\s+/)
    .filter((w) => /^[a-z]/i.test(w))
    .map((w) => w[0].toUpperCase())
    .join('')
    .slice(0, 4) || 'SCH'

/** The letter on A4, laid out like the web portal's printed letter. */
export function letterHtml(c: LetterContent) {
  const a = accentOf(c)
  const s = c.school
  const place = [s.address, s.city, s.state].filter(Boolean).join(', ')
  const contacts = [s.phone, s.email].filter(Boolean).join('  ·  ')
  const modern = c.style === 'modern'
  const long = c.paragraphs.join(' ').length
  const bodySize = long > 2200 ? 13 : long > 1500 ? 14 : 15
  const logoUrl = safeUrl(s.logo)
  const logo = !c.showLogo
    ? ''
    : logoUrl
      ? `<img src="${logoUrl}" style="width:72px;height:72px;object-fit:contain"/>`
      : `<div style="width:72px;height:72px;border-radius:50%;border:2px solid ${a};color:${a};display:flex;align-items:center;justify-content:center;font-weight:700;font-size:22px">${esc(initials(s.schoolName))}</div>`
  const sig = safeUrl(c.signatory.signatureUrl)
  const stamp = safeUrl(c.stampUrl)
  const head = modern
    ? `<div style="display:flex;align-items:center;gap:18px;padding:40px 56px 16px 64px;border-bottom:3px solid ${a}">${logo}<div style="flex:1"><div style="font-family:Helvetica,Arial,sans-serif;font-weight:800;font-size:22px;color:${a};text-transform:uppercase">${esc(s.schoolName)}</div>${c.motto ? `<div style="font-style:italic;font-size:13px;color:#6b7280">${esc(c.motto)}</div>` : ''}</div><div style="font-family:Helvetica,Arial,sans-serif;font-size:11px;color:#4b5563;text-align:right;line-height:1.6;max-width:220px">${[place, s.phone, s.email].filter(Boolean).map(esc).join('<br/>')}</div></div>`
    : `<div style="text-align:center;padding:36px 56px 0"><div style="display:flex;justify-content:center">${logo}</div><div style="font-weight:700;font-size:24px;color:${a};letter-spacing:.06em;text-transform:uppercase;margin-top:8px">${esc(s.schoolName)}</div>${c.motto ? `<div style="font-style:italic;font-size:14px;color:#6b7280">“${esc(c.motto)}”</div>` : ''}${place || contacts ? `<div style="font-family:Helvetica,Arial,sans-serif;font-size:11.5px;color:#4b5563;margin-top:6px;line-height:1.5">${esc(place)}${place && contacts ? '<br/>' : ''}${esc(contacts)}</div>` : ''}<div style="margin-top:14px;border-top:3px solid ${a}"></div><div style="margin-top:2px;border-top:1px solid ${a}"></div></div>`
  return `<!DOCTYPE html><html><head><meta charset="utf-8"><style>@page{size:A4;margin:0} body{margin:0;font-family:Georgia,'Times New Roman',serif;color:#1f2937} p{margin:0 0 12px;white-space:pre-line}</style></head><body>
  <div style="position:relative;min-height:1050px">
  ${modern ? `<div style="position:absolute;left:0;top:0;bottom:0;width:12px;background:${a}"></div>` : ''}
  ${head}
  <div style="padding:${modern ? '24px 64px 0 76px' : '22px 64px 0'}">
    <div style="display:flex;justify-content:space-between;font-family:Helvetica,Arial,sans-serif;font-size:12.5px;color:#374151"><span>Ref: <b>${esc(c.reference)}</b></span><span>${esc(longDate(c.date))}</span></div>
    <div style="margin-top:20px;font-size:15px;line-height:1.5">${c.recipient.map((l, i) => `<div style="font-weight:${i === 0 ? 700 : 400}">${esc(l)}</div>`).join('')}</div>
    <div style="margin-top:22px;font-size:15px">${esc(c.salutation)}</div>
    <div style="margin:14px 0;text-align:${modern ? 'left' : 'center'};font-weight:700;font-size:16px;letter-spacing:.08em;text-transform:uppercase;color:${a};text-decoration:${modern ? 'none' : 'underline'}">${esc(c.title)}</div>
    <div style="font-size:${bodySize}px;line-height:1.65;text-align:justify">${c.paragraphs.map((p) => `<p>${esc(p)}</p>`).join('')}</div>
    <div style="margin-top:18px;font-size:15px">${esc(c.closing)}</div>
    <div style="position:relative;height:70px;margin-top:4px">${sig ? `<img src="${sig}" style="position:absolute;left:0;bottom:2px;max-height:62px;max-width:220px"/>` : ''}${stamp ? `<img src="${stamp}" style="position:absolute;left:150px;bottom:-30px;width:120px;height:120px;opacity:.85;transform:rotate(-12deg)"/>` : ''}</div>
    <div style="width:230px;border-top:1px solid #9ca3af"></div>
    ${c.signatory.name ? `<div style="font-weight:700;font-size:15px;margin-top:4px">${esc(c.signatory.name)}</div>` : ''}
    <div style="font-size:14px;color:#4b5563">${esc(c.signatory.title)}</div>
    ${c.footerNote ? `<div style="margin-top:40px;border-top:1px solid #e5e7eb;padding-top:8px;font-family:Helvetica,Arial,sans-serif;font-size:11px;color:#6b7280;text-align:center">${esc(c.footerNote)}</div>` : ''}
  </div></div></body></html>`
}
