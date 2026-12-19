import { Alert } from 'react-native'
import * as Print from 'expo-print'
import * as Sharing from 'expo-sharing'

import { tr } from '@/core/i18n'
/**
 * Turn an HTML page into a PDF and open the share sheet (save to Files,
 * WhatsApp, email…). Used for the ID card, letters and report cards.
 */
export async function sharePdf(html: string, title: string, size?: { width: number; height: number }) {
  html = withBidi(html)
  try {
    const { uri } = await Print.printToFileAsync({ html, ...(size ?? {}) })
    if (await Sharing.isAvailableAsync()) {
      await Sharing.shareAsync(uri, { mimeType: 'application/pdf', UTI: 'com.adobe.pdf', dialogTitle: title })
    } else {
      await Print.printAsync({ uri })
    }
  } catch (e) {
    Alert.alert(tr('Couldn\'t make the PDF'), (e as Error)?.message || tr('Please try again.'))
  }
}

/** Send an HTML page to a printer. */
export async function printHtml(html: string) {
  try {
    await Print.printAsync({ html: withBidi(html) })
  } catch (e) {
    const msg = (e as Error)?.message || ''
    // Closing the print dialog isn't an error.
    if (!/cancel/i.test(msg)) Alert.alert(tr('Couldn\'t print'), msg || tr('Please try again.'))
  }
}

/**
 * Arabic in a name, remark or subject reads right to left: each paragraph and cell
 * takes its direction from its first letter. English is unchanged.
 */
const BIDI_CSS = 'p,li,td,th,h1,h2,h3,h4,h5,h6,div,span{unicode-bidi:plaintext}'
export function withBidi(html: string) {
  if (html.includes(BIDI_CSS)) return html
  return html.includes('<style>') ? html.replace('<style>', `<style>${BIDI_CSS}`) : html.replace('<head>', `<head><style>${BIDI_CSS}</style>`)
}

/** Escape text for HTML. */
export const esc = (s: unknown) =>
  String(s ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')

/** Only http(s) and data images go into PDFs. */
export const safeUrl = (u: string | null | undefined) => (u && /^(https?:|data:image\/)/i.test(u) ? esc(u) : '')
