import { useState } from 'react'
import { Image, View } from 'react-native'
import { Ionicons } from '@expo/vector-icons'
import { errorText } from '@/core/api'
import { printHtml, sharePdf } from '@/core/pdf'
import { Button, Empty, Loading, Notice, Screen, Txt, useColors } from '@/core/ui'
import { radius, space } from '@/core/theme'
import { accentOf, initials, letterHtml, longDate, useAppointmentLetter } from '@/features/letter/letter'
import type { LetterContent } from '@/features/letter/letter'

import { tr } from '@/core/i18n'
/** The appointment letter the school sent: read it, download it, print it. */
export default function AppointmentLetterScreen() {
  const c = useColors()
  const q = useAppointmentLetter()
  const [busy, setBusy] = useState(false)

  if (q.isLoading) return <Loading />
  if (q.isError)
    return (
      <Screen edges={['bottom']}>
        <Notice tone="danger" text={errorText(q.error, "Couldn't load your letter")} />
        <Button title={tr('Try again')} variant="outline" onPress={() => void q.refetch()} />
      </Screen>
    )
  const letter = q.data?.letter
  if (!letter)
    return (
      <Screen edges={['bottom']} refreshing={q.isRefetching} onRefresh={() => void q.refetch()}>
        <Empty
          icon={<Ionicons name="mail-open-outline" size={36} color={c.muted} />}
          title={tr('No appointment letter yet')}
          text={tr('When the school sends your appointment letter, it will be here to read and download. Ask the school office if you were expecting one.')}
        />
      </Screen>
    )

  const html = letterHtml(letter.content)
  return (
    <Screen edges={['bottom']} refreshing={q.isRefetching} onRefresh={() => void q.refetch()}>
      <Txt variant="small" tone="muted" style={{ textAlign: 'center' }}>
        {tr('Ref. {{reference}} · Sent {{value}}', { reference: letter.content.reference, value: longDate(letter.sentAt) })}
      </Txt>
      <View style={{ flexDirection: 'row', gap: space(2) }}>
        <Button
          title={tr('Download PDF')}
          loading={busy}
          style={{ flex: 1 }}
          icon={<Ionicons name="download-outline" size={18} color={c.white} />}
          onPress={async () => {
            setBusy(true)
            await sharePdf(html, 'Appointment letter')
            setBusy(false)
          }}
        />
        <Button title={tr('Print')} variant="outline" style={{ flex: 1 }} icon={<Ionicons name="print-outline" size={18} color={c.text} />} onPress={() => void printHtml(html)} />
      </View>
      <Paper c={letter.content} />
    </Screen>
  )
}

/** The letter as paper on screen (always light, like the printout). */
function Paper({ c }: { c: LetterContent }) {
  const a = accentOf(c)
  const s = c.school
  const ink = '#1f2937'
  const grey = '#4b5563'
  const place = [s.address, s.city, s.state].filter(Boolean).join(', ')
  return (
    <View style={{ backgroundColor: '#fff', borderRadius: radius.md, padding: space(5), gap: space(3), borderLeftWidth: c.style === 'modern' ? 6 : 0, borderLeftColor: a }}>
      <View style={{ alignItems: 'center', gap: 4, borderBottomWidth: 3, borderBottomColor: a, paddingBottom: space(3) }}>
        {c.showLogo ? (
          s.logo ? (
            <Image source={{ uri: s.logo }} style={{ width: 56, height: 56 }} resizeMode="contain" />
          ) : (
            <View style={{ width: 56, height: 56, borderRadius: 28, borderWidth: 2, borderColor: a, alignItems: 'center', justifyContent: 'center' }}>
              <Txt weight="bold" style={{ color: a }}>
                {initials(s.schoolName)}
              </Txt>
            </View>
          )
        ) : null}
        <Txt weight="bold" style={{ color: a, fontSize: 17, textAlign: 'center', textTransform: 'uppercase' }}>
          {s.schoolName}
        </Txt>
        {c.motto ? <Txt style={{ color: '#6b7280', fontStyle: 'italic' }}>“{c.motto}”</Txt> : null}
        {place ? <Txt style={{ color: grey, fontSize: 11, textAlign: 'center' }}>{[place, s.phone, s.email].filter(Boolean).join(' · ')}</Txt> : null}
      </View>

      <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
        <Txt style={{ color: grey, fontSize: 11 }}>{tr('Ref: {{reference}}', { reference: c.reference })}</Txt>
        <Txt style={{ color: grey, fontSize: 11 }}>{longDate(c.date)}</Txt>
      </View>
      <View>
        {c.recipient.map((l, i) => (
          <Txt key={i} weight={i === 0 ? 'bold' : 'regular'} style={{ color: ink }}>
            {l}
          </Txt>
        ))}
      </View>
      <Txt style={{ color: ink }}>{c.salutation}</Txt>
      <Txt weight="bold" style={{ color: a, textAlign: c.style === 'modern' ? 'left' : 'center', textTransform: 'uppercase', letterSpacing: 1, textDecorationLine: c.style === 'modern' ? 'none' : 'underline' }}>
        {c.title}
      </Txt>
      {c.paragraphs.map((p, i) => (
        <Txt key={i} style={{ color: ink, fontSize: 14, lineHeight: 22 }}>
          {p}
        </Txt>
      ))}
      <Txt style={{ color: ink }}>{c.closing}</Txt>
      <View style={{ minHeight: 50, justifyContent: 'flex-end' }}>
        {c.signatory.signatureUrl ? <Image source={{ uri: c.signatory.signatureUrl }} style={{ width: 140, height: 46 }} resizeMode="contain" /> : null}
      </View>
      <View style={{ width: 180, borderTopWidth: 1, borderTopColor: '#9ca3af', paddingTop: 2 }}>
        {c.signatory.name ? (
          <Txt weight="bold" style={{ color: ink }}>
            {c.signatory.name}
          </Txt>
        ) : null}
        <Txt style={{ color: grey }}>{c.signatory.title}</Txt>
      </View>
      {c.footerNote ? <Txt style={{ color: '#6b7280', fontSize: 11, textAlign: 'center', borderTopWidth: 1, borderTopColor: '#e5e7eb', paddingTop: space(2) }}>{c.footerNote}</Txt> : null}
    </View>
  )
}
