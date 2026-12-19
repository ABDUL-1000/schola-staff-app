import { useState } from 'react'
import { Alert, Modal, Pressable, ScrollView, Switch, View, useWindowDimensions } from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'
import { SvgXml } from 'react-native-svg'
import { Ionicons } from '@expo/vector-icons'
import { errorText, post } from '@/core/api'
import { Button, Field, Txt, useColors } from '@/core/ui'
import { radius, space } from '@/core/theme'
import { Chips } from '@/features/teach/ui'
import { GROUPS, H, TEMPLATES, W, svgDoc } from './diagrams'
import type { Template, Vals } from './diagrams'

import { tr } from '@/core/i18n'
const defaults = (t: Template): Vals => Object.fromEntries(t.fields.map((f) => [f.key, f.def]))

/**
 * Ready-made diagrams (shapes, solids, graphs, physics, chemistry, biology): pick one,
 * type its labels, and it's added to the question as a picture.
 */
export function DiagramSheet({ open, onClose, onAdd }: { open: boolean; onClose: () => void; onAdd: (url: string) => void }) {
  const c = useColors()
  const { width } = useWindowDimensions()
  const [group, setGroup] = useState<string>(GROUPS[0])
  const inGroup = TEMPLATES.filter((t) => t.group === group)
  const [templateId, setTemplateId] = useState(inGroup[0]?.id ?? TEMPLATES[0].id)
  const template = TEMPLATES.find((t) => t.id === templateId) ?? TEMPLATES[0]
  const [vals, setVals] = useState<Record<string, Vals>>({})
  const v = vals[template.id] ?? defaults(template)
  const set = (key: string, value: string | boolean) => setVals((all) => ({ ...all, [template.id]: { ...(all[template.id] ?? defaults(template)), [key]: value } }))
  const [busy, setBusy] = useState(false)

  const svg = drawSafely(template, v)

  const previewW = Math.min(width - space(8), 520)

  const add = async () => {
    setBusy(true)
    try {
      const r = await post<{ url: string }>('/staff/question-tools/diagram', { svg })
      onAdd(r.url)
      onClose()
    } catch (e) {
      Alert.alert(tr('Couldn\'t add the diagram'), errorText(e))
    } finally {
      setBusy(false)
    }
  }

  return (
    <Modal visible={open} animationType="slide" onRequestClose={onClose} presentationStyle="fullScreen">
      <SafeAreaView style={{ flex: 1, backgroundColor: c.appBg }} edges={['top', 'bottom']}>
        <View style={{ flexDirection: 'row', alignItems: 'center', paddingHorizontal: space(4), paddingVertical: space(3), gap: space(2) }}>
          <Txt variant="title" style={{ flex: 1 }}>
            {tr('Add a diagram')}
          </Txt>
          <Pressable onPress={onClose} hitSlop={10} accessibilityRole="button" accessibilityLabel={tr('Close')}>
            <Ionicons name="close" size={26} color={c.text} />
          </Pressable>
        </View>

        <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ paddingHorizontal: space(4), paddingBottom: space(6), gap: space(3) }}>
          <Chips
            options={[...GROUPS]}
            value={group}
            onChange={(g) => {
              setGroup(g)
              const first = TEMPLATES.find((t) => t.group === g)
              if (first) setTemplateId(first.id)
            }}
          />
          <Chips options={inGroup.map((t) => t.id)} value={template.id} onChange={setTemplateId} label={(id) => TEMPLATES.find((t) => t.id === id)?.name ?? id} />

          <View style={{ alignSelf: 'center', borderRadius: radius.md, borderWidth: 1, borderColor: c.border, backgroundColor: '#fff', overflow: 'hidden' }}>
            <SvgXml xml={svg} width={previewW} height={(previewW * H) / W} />
          </View>

          {template.fields.map((f) =>
            f.kind === 'toggle' ? (
              <View key={f.key} style={{ flexDirection: 'row', alignItems: 'center', gap: space(3) }}>
                <Txt style={{ flex: 1 }}>{f.label}</Txt>
                <Switch value={!!v[f.key]} onValueChange={(on) => set(f.key, on)} />
              </View>
            ) : f.kind === 'select' ? (
              <View key={f.key} style={{ gap: space(1.5) }}>
                <Txt variant="small" weight="medium" tone="muted">
                  {f.label}
                </Txt>
                <Chips options={(f.options ?? []).map((o) => o[0])} value={String(v[f.key] ?? f.def)} onChange={(x) => set(f.key, x)} label={(x) => f.options?.find((o) => o[0] === x)?.[1] ?? x} wrap />
              </View>
            ) : (
              <View key={f.key} style={{ gap: 2 }}>
                <Field label={f.label} value={String(v[f.key] ?? '')} onChangeText={(x) => set(f.key, x)} autoCorrect={false} />
                {f.hint ? (
                  <Txt variant="small" tone="muted">
                    {f.hint}
                  </Txt>
                ) : null}
              </View>
            ),
          )}
        </ScrollView>

        <View style={{ flexDirection: 'row', gap: space(2), padding: space(4), paddingTop: space(2), borderTopWidth: 1, borderTopColor: c.border, backgroundColor: c.card }}>
          <Button title={tr('Cancel')} variant="outline" onPress={onClose} style={{ flex: 1 }} />
          <Button title={tr('Add to question')} onPress={() => void add()} loading={busy} style={{ flex: 1 }} />
        </View>
      </SafeAreaView>
    </Modal>
  )
}

function drawSafely(template: (typeof TEMPLATES)[number], v: Vals) {
  try {
    return svgDoc(template.draw(v))
  } catch {
    return svgDoc('')
  }
}
