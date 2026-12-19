import { useState } from 'react'
import { ActivityIndicator, Alert, Pressable, View } from 'react-native'
import { Ionicons } from '@expo/vector-icons'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { errorText } from '@/core/api'
import { fetchLanguage, setMyLanguage } from '@/core/i18n'
import type { Lang } from '@/core/i18n'
import { Card, Loading, Notice, Screen, Txt, useColors } from '@/core/ui'
import { space } from '@/core/theme'

type Choice = Lang | 'school'
const NAME: Record<Lang, string> = { en: 'English', ar: 'العربية (Arabic)' }

/** Same as the school, English, or Arabic. */
export default function LanguageScreen() {
  const c = useColors()
  const { t } = useTranslation()
  const qc = useQueryClient()
  const info = useQuery({ queryKey: ['language'], queryFn: fetchLanguage })
  const [busy, setBusy] = useState<Choice | null>(null)

  if (info.isLoading) return <Screen edges={['bottom']}><Loading /></Screen>
  if (info.error || !info.data) return <Screen edges={['bottom']}><Notice tone="danger" text={errorText(info.error, t('Could not load your language. Check your connection.'))} /></Screen>

  const current: Choice = info.data.mine ?? 'school'
  const options: { value: Choice; label: string; hint: string }[] = [
    { value: 'school', label: t('Same as the school'), hint: t('The school uses {{language}}', { language: NAME[info.data.school] }) },
    { value: 'en', label: 'English', hint: t('Always English') },
    { value: 'ar', label: 'العربية', hint: t('Always Arabic, right to left') },
  ]

  const pick = async (v: Choice) => {
    if (v === current || busy) return
    setBusy(v)
    try {
      const next = await setMyLanguage(v === 'school' ? null : v)
      qc.setQueryData(['language'], next)
    } catch (e) {
      Alert.alert(t('Could not change the language'), errorText(e))
    } finally {
      setBusy(null)
    }
  }

  return (
    <Screen edges={['bottom']}>
      <Card style={{ padding: 0, gap: 0 }}>
        {options.map((o, i) => {
          const on = o.value === current
          return (
            <Pressable
              key={o.value}
              onPress={() => void pick(o.value)}
              accessibilityRole="radio"
              accessibilityState={{ checked: on }}
              style={({ pressed }) => [{ flexDirection: 'row', alignItems: 'center', gap: space(3), padding: space(4), borderTopWidth: i ? 1 : 0, borderTopColor: c.border }, pressed && { opacity: 0.7 }]}
            >
              <Ionicons name={o.value === 'school' ? 'school-outline' : 'language-outline'} size={22} color={on ? c.primary : c.muted} />
              <View style={{ flex: 1 }}>
                <Txt weight={on ? 'semibold' : 'medium'}>{o.label}</Txt>
                <Txt variant="small" tone="muted">{o.hint}</Txt>
              </View>
              {busy === o.value ? <ActivityIndicator color={c.primary} /> : <Ionicons name={on ? 'radio-button-on' : 'radio-button-off'} size={22} color={on ? c.primary : c.muted} />}
            </Pressable>
          )
        })}
      </Card>
      <Txt variant="small" tone="muted">
        {t('Your choice follows you to the Schola Staff website too. Questions, notes and remarks you type in Arabic show right to left in any language.')}
      </Txt>
      {info.data.language === 'ar' ? <Notice tone="primary" text={t('The Arabic screens are new. Parts not yet translated show in English.')} /> : null}
    </Screen>
  )
}
