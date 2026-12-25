import { useState } from 'react'
import { Image, Pressable, View, useWindowDimensions } from 'react-native'
import { Ionicons } from '@expo/vector-icons'
import { errorText } from '@/core/api'
import { printHtml, sharePdf } from '@/core/pdf'
import { Button, Card, Empty, Loading, Notice, Screen, Txt, useColors } from '@/core/ui'
import { space } from '@/core/theme'
import Svg, { Path, Rect } from 'react-native-svg'
import { code128, frontLines, idCardHtml, initialsOf, normalize, returnNote, schoolPlace, textOn, useIdCard, verifyUrl } from '@/features/id-card/card'
import { qrPath } from '@/features/id-card/qr'
import type { IdCardData, IdTemplate } from '@/features/id-card/card'

import { tr } from '@/core/i18n'
/** The staff member's ID card: front and back, download as PDF, print. */
export default function IdCardScreen() {
  const c = useColors()
  const card = useIdCard()
  const [side, setSide] = useState<'front' | 'back'>('front')
  const [busy, setBusy] = useState(false)

  if (card.isLoading) return <Loading />
  if (!card.data)
    return (
      <Screen edges={['bottom']}>
        <Notice tone="danger" text={errorText(card.error, "Couldn't load your ID card")} />
        <Button title={tr('Try again')} variant="outline" onPress={() => void card.refetch()} />
      </Screen>
    )

  const d = card.data
  const t = normalize(d.template)
  if (d.person.locked)
    return (
      <Screen edges={['bottom']}>
        <Empty icon={<Ionicons name="lock-closed-outline" size={36} color={c.warning} />} title={tr('Your ID card isn\'t ready yet')} text={d.message ?? tr('Ask the school office about your ID card.')} />
      </Screen>
    )

  const html = idCardHtml(d, t)
  return (
    <Screen edges={['bottom']} refreshing={card.isRefetching} onRefresh={() => void card.refetch()}>
      <View style={{ alignItems: 'center', paddingVertical: space(2) }}>
        <Pressable onPress={() => setSide(side === 'front' ? 'back' : 'front')} accessibilityRole="button" accessibilityLabel={tr('ID card {{side}}. Tap to turn it over.', { side: side })}>
          {side === 'front' ? <Front d={d} t={t} /> : <Back d={d} t={t} />}
        </Pressable>
        <Txt variant="small" tone="muted" style={{ marginTop: space(2) }}>
          {tr('Tap the card to see the {{value}}.', { value: side === 'front' ? 'back' : 'front' })}
        </Txt>
      </View>

      <Button
        title={tr('Download PDF')}
        loading={busy}
        icon={<Ionicons name="download-outline" size={18} color={c.white} />}
        onPress={async () => {
          setBusy(true)
          // Real card size: 54 × 85.6 mm in points.
          await sharePdf(html, `${d.person.fullname} ID card`, t.orientation === 'portrait' ? { width: 153, height: 243 } : { width: 243, height: 153 })
          setBusy(false)
        }}
      />
      <Button title={tr('Print')} variant="outline" icon={<Ionicons name="print-outline" size={18} color={c.text} />} onPress={() => void printHtml(html)} />

      <Card>
        <Txt weight="semibold">{t.staffTitle}</Txt>
        {frontLines(d, t).map(([k, v]) => (
          <View key={k} style={{ flexDirection: 'row', justifyContent: 'space-between', gap: space(3) }}>
            <Txt tone="muted">{k}</Txt>
            <Txt weight="medium">{v}</Txt>
          </View>
        ))}
      </Card>
      <Txt variant="small" tone="muted">
        {tr('Something wrong on your card, like your photo or name? Your photo and emergency contact are in Settings → Profile. For anything else, ask the school office.')}
      </Txt>
    </Screen>
  )
}

/** Card size on screen, keeping the real card's proportions. */
function useCardSize(t: IdTemplate) {
  const { width } = useWindowDimensions()
  const long = Math.min(width - space(16), 420)
  return t.orientation === 'portrait' ? { w: Math.round(long * 0.63), h: Math.round(long) } : { w: Math.round(long), h: Math.round(long * 0.63) }
}

function Front({ d, t }: { d: IdCardData; t: IdTemplate }) {
  const { w, h } = useCardSize(t)
  const p = t.primaryColor
  const on = textOn(p)
  const portrait = t.orientation === 'portrait'
  const photoW = portrait ? w * 0.42 : w * 0.26
  return (
    <View style={{ width: w, height: h, borderRadius: 14, overflow: 'hidden', backgroundColor: '#fff', elevation: 4, shadowColor: '#000', shadowOpacity: 0.2, shadowRadius: 10, shadowOffset: { width: 0, height: 4 } }}>
      <View style={{ backgroundColor: p, borderBottomWidth: 4, borderBottomColor: t.accentColor, padding: 10, flexDirection: 'row', alignItems: 'center', gap: 8 }}>
        {t.fields.logo && d.school.logo ? <Image source={{ uri: d.school.logo }} style={{ width: 30, height: 30, borderRadius: 15, backgroundColor: '#fff' }} resizeMode="contain" /> : null}
        <View style={{ flex: 1 }}>
          <Txt weight="bold" numberOfLines={2} style={{ color: on, fontSize: 12, lineHeight: 15, textTransform: 'uppercase' }}>
            {d.school.schoolName}
          </Txt>
          <Txt style={{ color: on, fontSize: 10, opacity: 0.9 }}>{t.staffTitle}</Txt>
        </View>
      </View>
      <View style={{ flex: 1, padding: 10, gap: 8, flexDirection: portrait ? 'column' : 'row', alignItems: 'center' }}>
        {t.fields.photo ? (
          d.person.photo ? (
            <Image source={{ uri: d.person.photo }} style={{ width: photoW, height: photoW * 1.2, borderRadius: 8, borderWidth: 2, borderColor: p }} />
          ) : (
            <View style={{ width: photoW, height: photoW * 1.2, borderRadius: 8, borderWidth: 2, borderColor: p, backgroundColor: '#eef2ff', alignItems: 'center', justifyContent: 'center' }}>
              <Txt weight="bold" style={{ color: p, fontSize: 26, lineHeight: 32 }}>
                {initialsOf(d.person.fullname)}
              </Txt>
            </View>
          )
        ) : null}
        <View style={{ flex: 1, alignSelf: 'stretch', alignItems: portrait ? 'center' : 'flex-start' }}>
          <Txt weight="bold" numberOfLines={2} style={{ color: '#111827', fontSize: 14, lineHeight: 18, textAlign: portrait ? 'center' : 'left' }}>
            {d.person.fullname}
          </Txt>
          {t.fields.className && d.person.role ? (
            <Txt weight="semibold" style={{ color: p, fontSize: 11 }}>
              {d.person.role}
            </Txt>
          ) : null}
          <View style={{ alignSelf: 'stretch', marginTop: 4 }}>
            {frontLines(d, t).map(([k, v]) => (
              <View key={k} style={{ flexDirection: 'row', justifyContent: 'space-between', gap: 6, borderBottomWidth: 1, borderBottomColor: '#f1f5f9', paddingVertical: 1 }}>
                <Txt style={{ color: '#6b7280', fontSize: 10 }}>{k}</Txt>
                <Txt weight="semibold" numberOfLines={1} style={{ color: '#111827', fontSize: 10, flexShrink: 1 }}>
                  {v}
                </Txt>
              </View>
            ))}
          </View>
        </View>
      </View>
      <View style={{ height: 6, backgroundColor: p }} />
      {/* Staff cards are told apart from student cards at a glance. */}
      <View style={{ position: 'absolute', top: 12, right: -30, width: 110, transform: [{ rotate: '45deg' }], backgroundColor: t.accentColor, paddingVertical: 2 }}>
        <Txt weight="bold" style={{ color: textOn(t.accentColor), fontSize: 9, letterSpacing: 3, textAlign: 'center' }}>
          STAFF
        </Txt>
      </View>
    </View>
  )
}

function Back({ d, t }: { d: IdCardData; t: IdTemplate }) {
  const { w, h } = useCardSize(t)
  const p = t.primaryColor
  const small = { color: '#4b5563', fontSize: 10, lineHeight: 14 }
  return (
    <View style={{ width: w, height: h, borderRadius: 14, overflow: 'hidden', backgroundColor: '#fff', padding: 12, justifyContent: 'space-between', elevation: 4, shadowColor: '#000', shadowOpacity: 0.2, shadowRadius: 10, shadowOffset: { width: 0, height: 4 } }}>
      {t.fields.emergency && d.person.emergencyName ? (
        <View>
          <Txt weight="bold" style={{ color: p, fontSize: 11 }}>
            {tr('In an emergency')}
          </Txt>
          <Txt style={{ color: '#111827', fontSize: 11 }}>{d.person.emergencyName}</Txt>
          <Txt style={small}>{d.person.emergencyPhone ?? ''}</Txt>
        </View>
      ) : null}
      <Txt style={small}>{returnNote(d, t)}</Txt>
      {t.fields.address ? <Txt style={small}>{[schoolPlace(d), d.school.phone, d.school.email].filter(Boolean).join('\n')}</Txt> : null}
      {t.fields.barcode ? <Barcode value={d.person.idNumber} width={w - 24} /> : null}
      <View style={{ flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'center', gap: 16 }}>
      {verifyUrl(d, t) ? <Qr value={verifyUrl(d, t)!} size={Math.round(w * 0.3)} /> : null}
      {t.fields.signature ? (
        <View style={{ alignItems: 'center' }}>
          {t.signatureUrl ? <Image source={{ uri: t.signatureUrl }} style={{ width: 90, height: 28 }} resizeMode="contain" /> : <View style={{ height: 20 }} />}
          <View style={{ borderTopWidth: 1, borderTopColor: '#9ca3af', paddingTop: 2, paddingHorizontal: 12 }}>
            <Txt style={{ color: '#4b5563', fontSize: 9 }}>{t.signatoryTitle}</Txt>
          </View>
        </View>
      ) : null}
      </View>
    </View>
  )
}

/** Scan to open the school's page confirming whose card this is. */
function Qr({ value, size }: { value: string; size: number }) {
  const p = qrPath(value)
  if (!p) return null
  return (
    <View style={{ alignItems: 'center' }}>
      <Svg width={size} height={size} viewBox={`0 0 ${p.n} ${p.n}`}>
        <Rect width={p.n} height={p.n} fill="#fff" />
        <Path d={p.d} fill="#111827" />
      </Svg>
      <Txt style={{ color: '#374151', fontSize: 7, fontWeight: '700' }}>{tr('SCAN TO VERIFY')}</Txt>
    </View>
  )
}

/** Code 128 drawn with plain views, so it scans from the screen too. */
function Barcode({ value, width }: { value: string; width: number }) {
  const widths = code128(value)
  const total = widths.reduce((a, b) => a + b, 0)
  const unit = width / total
  return (
    <View style={{ alignItems: 'center' }}>
      <View style={{ flexDirection: 'row', height: 34, width, backgroundColor: '#fff' }}>
        {widths.map((wd, i) => (
          <View key={i} style={{ width: wd * unit, height: '100%', backgroundColor: i % 2 === 0 ? '#111827' : '#fff' }} />
        ))}
      </View>
      <Txt style={{ color: '#111827', fontSize: 10, letterSpacing: 1 }}>{value}</Txt>
    </View>
  )
}
