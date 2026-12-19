import { useState } from 'react'
import { View } from 'react-native'
import { router } from 'expo-router'
import { Ionicons } from '@expo/vector-icons'
import { errorText } from '@/core/api'
import { SelectField } from '@/core/picker'
import { Button, Card, Empty, Notice, Screen, Txt, useColors } from '@/core/ui'
import { space } from '@/core/theme'
import { useTeaching, useTerms } from '@/features/grading/api'
import { useIsTertiary } from '@/features/tertiary/api'
import { TertiaryCoursesScreen } from '@/features/tertiary/courses-screen'

import { tr } from '@/core/i18n'
/** The Grades tab: courses for a tertiary institution, class subjects for a basic/secondary school. */
export default function GradesTab() {
  return useIsTertiary() ? <TertiaryCoursesScreen /> : <GradesScreen />
}

/** Grades: score sheets for the subjects the teacher takes, and results for the classes they lead. */
function GradesScreen() {
  const c = useColors()
  const terms = useTerms()
  const teaching = useTeaching()
  const [picked, setPicked] = useState<string | null>(null)
  const termId = picked ?? terms.current?.id ?? null
  const term = terms.terms.find((t) => t.id === termId)

  const loading = terms.isLoading || teaching.isLoading
  const error = terms.error || teaching.error

  return (
    <Screen
      refreshing={terms.isRefetching || teaching.isRefetching}
      onRefresh={() => {
        void terms.refetch()
        void teaching.refetch()
      }}
    >
      <View>
        <Txt variant="display">{tr('Grades')}</Txt>
        <Txt tone="muted">{tr('Enter scores and check your class results.')}</Txt>
      </View>

      {loading ? (
        <Txt tone="muted">{tr('Loading…')}</Txt>
      ) : error ? (
        <>
          <Notice tone="danger" text={errorText(error, "Couldn't load your classes")} />
          <Button
            title={tr('Try again')}
            variant="outline"
            onPress={() => {
              void terms.refetch()
              void teaching.refetch()
            }}
          />
        </>
      ) : (
        <>
          <Card>
            <SelectField label={tr('Term')} value={termId} options={terms.options} onChange={setPicked} placeholder={tr('Choose a term')} />
          </Card>

          {!termId ? (
            <Notice text={tr('Your school hasn\'t set up a term yet.')} />
          ) : (
            <>
              <Txt variant="title" style={{ marginTop: space(2) }}>
                {tr('Score sheets')}
              </Txt>
              {teaching.subjects.length === 0 ? (
                <Empty icon={<Ionicons name="create-outline" size={36} color={c.muted} />} title={tr('No subjects yet')} text={tr('When the school gives you a subject to teach, its score sheet shows here.')} />
              ) : (
                teaching.subjects.map((s) => (
                  <Row
                    key={`${s.classId}:${s.subjectId}`}
                    icon="create-outline"
                    title={s.subjectName}
                    subtitle={s.className}
                    onPress={() =>
                      router.push({
                        pathname: '/grading/[classId]/[subjectId]',
                        params: { classId: s.classId, subjectId: s.subjectId, termId, title: `${s.subjectName} · ${s.className}` },
                      })
                    }
                  />
                ))
              )}

              {teaching.formClasses.length > 0 ? (
                <>
                  <Txt variant="title" style={{ marginTop: space(2) }}>
                    {tr('My class results')}
                  </Txt>
                  <Txt variant="small" tone="muted">
                    {tr('As form teacher: positions, report cards, conduct ratings and your remarks.')}
                  </Txt>
                  {teaching.formClasses.map((fc) => (
                    <Row
                      key={fc.classId}
                      icon="ribbon-outline"
                      title={fc.className}
                      subtitle={term ? `${term.name} · ${term.sessionName}` : tr('Results')}
                      onPress={() => router.push({ pathname: '/results/[classId]', params: { classId: fc.classId, termId, title: fc.className } })}
                    />
                  ))}
                </>
              ) : null}
            </>
          )}
        </>
      )}
    </Screen>
  )
}

function Row({ icon, title, subtitle, onPress }: { icon: React.ComponentProps<typeof Ionicons>['name']; title: string; subtitle: string; onPress: () => void }) {
  const c = useColors()
  return (
    <Card onPress={onPress}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: space(3) }}>
        <View style={{ width: 38, height: 38, borderRadius: 19, backgroundColor: c.primarySoft, alignItems: 'center', justifyContent: 'center' }}>
          <Ionicons name={icon} size={20} color={c.primary} />
        </View>
        <View style={{ flex: 1 }}>
          <Txt weight="semibold">{title}</Txt>
          <Txt variant="small" tone="muted">
            {subtitle}
          </Txt>
        </View>
        <Ionicons name="chevron-forward" size={18} color={c.muted} />
      </View>
    </Card>
  )
}
