import { useState } from 'react'
import { Alert, Share, View } from 'react-native'
import { router, useLocalSearchParams } from 'expo-router'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { errorText } from '@/core/api'
import { Button, Card, Field, Notice, Screen, Txt } from '@/core/ui'
import { DateField, dayKey } from '@/core/date-field'
import { space } from '@/core/theme'
import { Chips } from '@/features/teach/ui'
import { addStudent, type NewStudent } from '@/features/form-class/api'

import { tr } from '@/core/i18n'
const EMPTY = { firstName: '', middleName: '', lastName: '', regNumber: '', email: '', phone: '', gFirst: '', gLast: '', gPhone: '' }
const RELATIONS = ['Parent', 'Father', 'Mother', 'Guardian', 'Other'] as const

/** Add one student to the form teacher's class. Shows the first password to give the student. */
export default function AddStudentScreen() {
  const { classId } = useLocalSearchParams<{ classId: string }>()
  const qc = useQueryClient()
  const [f, setF] = useState(EMPTY)
  const [gender, setGender] = useState<'Male' | 'Female' | ''>('')
  const [dob, setDob] = useState<string | null>(null)
  const [relation, setRelation] = useState<(typeof RELATIONS)[number]>('Parent')
  const [done, setDone] = useState<{ name: string; password?: string; reg?: string } | null>(null)
  const set = (k: keyof typeof EMPTY) => (v: string) => setF((x) => ({ ...x, [k]: v }))

  const hasGuardian = !!(f.gFirst.trim() || f.gLast.trim() || f.gPhone.trim())
  const guardianOk = !hasGuardian || (f.gFirst.trim() && f.gLast.trim() && f.gPhone.trim())
  const valid = !!(f.firstName.trim() && f.lastName.trim() && gender && guardianOk)

  const save = useMutation({
    mutationFn: () => {
      const body: NewStudent = {
        firstName: f.firstName.trim(),
        middleName: f.middleName.trim() || undefined,
        lastName: f.lastName.trim(),
        gender: gender || undefined,
        dateOfBirth: dob || undefined,
        regNumber: f.regNumber.trim() || undefined,
        email: f.email.trim() || undefined,
        phone: f.phone.trim() || undefined,
      }
      if (hasGuardian) body.guardians = [{ firstName: f.gFirst.trim(), lastName: f.gLast.trim(), phone: f.gPhone.trim(), relationship: relation, isPrimary: true }]
      return addStudent(classId, body)
    },
    onSuccess: (res) => {
      void qc.invalidateQueries({ queryKey: ['form-class', classId] })
      setDone({ name: `${f.firstName.trim()} ${f.lastName.trim()}`, password: res?.tempPassword, reg: res?.student?.regNumber })
    },
    onError: (e) => Alert.alert(tr('Could not add the student'), errorText(e)),
  })

  const again = () => {
    setF(EMPTY)
    setGender('')
    setDob(null)
    setDone(null)
  }

  if (done) {
    return (
      <Screen edges={[]}>
        <Card style={{ gap: space(2) }}>
          <Txt variant="title">{tr('{{name}} has been added', { name: done.name })}</Txt>
          {done.reg ? <Txt>{tr('Reg. number:')}{' '}<Txt weight="semibold">{done.reg}</Txt></Txt> : null}
          {done.password ? (
            <>
              <Txt>{tr('First password:')}{' '}<Txt weight="semibold">{done.password}</Txt></Txt>
              <Notice tone="primary" text={tr('Give this password to the student or their parent. It is shown only once; they will change it when they sign in.')} />
              <Button title={tr('Share login details')} variant="outline" onPress={() => void Share.share({ message: `${done.name}\n${done.reg ? `Reg. number: ${done.reg}\n` : ''}First password: ${done.password}` })} />
            </>
          ) : null}
        </Card>
        <Button title={tr('Add another student')} onPress={again} />
        <Button title={tr('Back to the class')} variant="ghost" onPress={() => router.back()} />
      </Screen>
    )
  }

  return (
    <Screen edges={[]}>
      <Card style={{ gap: space(3) }}>
        <Txt weight="semibold">{tr('Student')}</Txt>
        <Field label={tr('First name *')} value={f.firstName} onChangeText={set('firstName')} autoCapitalize="words" />
        <Field label={tr('Middle name')} value={f.middleName} onChangeText={set('middleName')} autoCapitalize="words" />
        <Field label={tr('Last name (surname) *')} value={f.lastName} onChangeText={set('lastName')} autoCapitalize="words" />
        <View style={{ gap: space(1.5) }}>
          <Txt variant="small" weight="medium">{tr('Gender *')}</Txt>
          <Chips options={['Male', 'Female'] as ('Male' | 'Female')[]} value={gender as 'Male' | 'Female'} onChange={setGender} wrap />
        </View>
        <DateField label={tr('Date of birth')} value={dob} onChange={setDob} placeholder={tr('Pick the birthday')} />
        {dob && dob > dayKey(new Date()) ? <Notice text={tr('That birthday is in the future.')} /> : null}
        <Field label={tr('Reg. number')} value={f.regNumber} onChangeText={set('regNumber')} placeholder={tr('Leave blank to make one')} autoCapitalize="characters" />
        <Field label={tr('Student email')} value={f.email} onChangeText={set('email')} keyboardType="email-address" autoCapitalize="none" />
        <Field label={tr('Student phone')} value={f.phone} onChangeText={set('phone')} keyboardType="phone-pad" />
      </Card>

      <Card style={{ gap: space(3) }}>
        <Txt weight="semibold">{tr('Parent or guardian')}</Txt>
        <Txt variant="small" tone="muted">{tr('Optional. If you fill it in, put the first name, last name and phone.')}</Txt>
        <Field label={tr('First name')} value={f.gFirst} onChangeText={set('gFirst')} autoCapitalize="words" />
        <Field label={tr('Last name')} value={f.gLast} onChangeText={set('gLast')} autoCapitalize="words" />
        <Field label={tr('Phone')} value={f.gPhone} onChangeText={set('gPhone')} keyboardType="phone-pad" />
        <Chips options={[...RELATIONS]} value={relation} onChange={setRelation} wrap />
        {!guardianOk ? <Notice text={tr('Fill in the parent\'s first name, last name and phone, or leave all three empty.')} /> : null}
      </Card>

      <Button title={tr('Add student')} onPress={() => save.mutate()} loading={save.isPending} disabled={!valid} />
    </Screen>
  )
}
