import { Alert } from 'react-native'
import * as Print from 'expo-print'
import * as Sharing from 'expo-sharing'

/**
 * Turn an HTML page into a PDF and open the share sheet (save to Files,
 * WhatsApp, email…). Used for the ID card, letters and report cards.
 */
export async function sharePdf(html: string, title: string, size?: { width: number; height: number }) {
  try {
    const { uri } = await Print.printToFileAsync({ html, ...(size ?? {}) })
    if (await Sharing.isAvailableAsync()) {
      await Sharing.shareAsync(uri, { mimeType: 'application/pdf', UTI: 'com.adobe.pdf', dialogTitle: title })
    } else {
      await Print.printAsync({ uri })
    }
  } catch (e) {
    Alert.alert("Couldn't make the PDF", (e as Error)?.message || 'Please try again.')
  }
}

/** Send an HTML page to a printer. */
export async function printHtml(html: string) {
  try {
    await Print.printAsync({ html })
  } catch (e) {
    const msg = (e as Error)?.message || ''
    // Closing the print dialog isn't an error.
    if (!/cancel/i.test(msg)) Alert.alert("Couldn't print", msg || 'Please try again.')
  }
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
