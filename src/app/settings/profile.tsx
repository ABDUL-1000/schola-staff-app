import { useState } from 'react'
import { Alert, Image, Pressable, ScrollView, View } from 'react-native'
import { KeyboardAvoidingView } from 'react-native-keyboard-controller'
import * as ImagePicker from 'expo-image-picker'
import { Ionicons } from '@expo/vector-icons'
import { errorText } from '@/core/api'
import { SelectField } from '@/core/picker'
import { shortDate } from '@/core/date-field'
import { Button, Card, Field, Loading, Notice, Txt, useColors, useBottomSpace } from '@/core/ui'
import { space } from '@/core/theme'
import { EMPLOYMENT, TITLES, uploadPhoto, useProfile, useSaveProfile } from '@/features/profile/api'
import type { Profile } from '@/features/profile/api'

import { tr } from '@/core/i18n'
const NONE = '__none'

/** Profile: photo, title, gender, phone and emergency contact. Name, email and role are set by the school. */
export default function ProfileSettingsScreen() {
  const c = useColors()
  const profile = useProfile()
  if (profile.isLoading) return <Loading />
  if (!profile.data)
    return (
      <View style={{ flex: 1, padding: space(4), gap: space(3), backgroundColor: c.appBg }}>
        <Notice tone="danger" text={errorText(profile.error, "Couldn't load your profile")} />
        <Button title={tr('Try again')} variant="outline" onPress={() => void profile.refetch()} />
      </View>
    )
  // Keyed so the form starts again from the saved values after each save.
  return <ProfileForm key={JSON.stringify([profile.data.title, profile.data.gender, profile.data.phone, profile.data.contract?.nextOfKinName, profile.data.contract?.nextOfKinPhone])} p={profile.data} />
}

function ProfileForm({ p }: { p: Profile }) {
  const c = useColors()
  // Room for the phone's buttons under the last thing (none while the keyboard is up).
  const bottomSpace = useBottomSpace(space(10))
  const save = useSaveProfile()
  const [title, setTitle] = useState(p.title ?? NONE)
  const [gender, setGender] = useState(p.gender ?? NONE)
  const [phone, setPhone] = useState(p.phone ?? '')
  const [kinName, setKinName] = useState(p.contract?.nextOfKinName ?? '')
  const [kinPhone, setKinPhone] = useState(p.contract?.nextOfKinPhone ?? '')
  const [photoBusy, setPhotoBusy] = useState(false)

  const dirty =
    title !== (p.title ?? NONE) ||
    gender !== (p.gender ?? NONE) ||
    phone.trim() !== (p.phone ?? '') ||
    kinName.trim() !== (p.contract?.nextOfKinName ?? '') ||
    kinPhone.trim() !== (p.contract?.nextOfKinPhone ?? '')

  const submit = () => {
    if (!phone.trim()) return Alert.alert(tr('Phone number needed'), tr('Enter your phone number.'))
    if (!!kinName.trim() !== !!kinPhone.trim()) return Alert.alert(tr('Emergency contact'), tr('Enter both a name and a phone number, or leave both empty.'))
    save.mutate(
      {
        title: title === NONE ? null : title,
        gender: gender === NONE ? null : gender,
        phone: phone.trim(),
        nextOfKinName: kinName.trim() || null,
        nextOfKinPhone: kinPhone.trim() || null,
      },
      { onSuccess: () => Alert.alert(tr('Saved'), tr('Your profile is updated.')), onError: (e) => Alert.alert(tr('Couldn\'t save'), errorText(e)) },
    )
  }

  const pickPhoto = async () => {
    const perm = await ImagePicker.requestMediaLibraryPermissionsAsync()
    if (!perm.granted) return Alert.alert(tr('Allow photo access'), tr('To choose a photo, allow Schola Staff to use your photos in Settings.'))
    const res = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], allowsEditing: true, aspect: [1, 1], quality: 0.7 })
    if (res.canceled || !res.assets[0]) return
    const asset = res.assets[0]
    if (asset.fileSize && asset.fileSize > 5 * 1024 * 1024) return Alert.alert(tr('Photo too big'), tr('Choose a photo under 5MB.'))
    setPhotoBusy(true)
    try {
      const url = await uploadPhoto(asset)
      await save.mutateAsync({ profileImage: url })
    } catch (e) {
      Alert.alert(tr('Couldn\'t change the photo'), errorText(e))
    } finally {
      setPhotoBusy(false)
    }
  }

  const removePhoto = () =>
    Alert.alert(tr('Remove your photo?'), tr('Your initials show instead, including on your ID card.'), [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Remove', style: 'destructive', onPress: () => save.mutate({ profileImage: null }, { onError: (e) => Alert.alert(tr('Couldn\'t remove it'), errorText(e)) }) },
    ])

  const role = p.contract?.jobTitle || 'Teacher'
  const employment = [p.contract?.employmentType ? EMPLOYMENT[p.contract.employmentType] : null, p.contract?.startDate ? `since ${shortDate(p.contract.startDate)}` : null].filter(Boolean).join(', ')

  return (
    <KeyboardAvoidingView style={{ flex: 1, backgroundColor: c.appBg }} behavior="padding" automaticOffset>
      <ScrollView contentContainerStyle={{ padding: space(4), gap: space(3), paddingBottom: bottomSpace }} keyboardShouldPersistTaps="handled">
        <Card style={{ alignItems: 'center', gap: space(2) }}>
          <Pressable onPress={() => void pickPhoto()} disabled={photoBusy} accessibilityRole="button" accessibilityLabel={tr('Change photo')}>
            {p.profileImage ? (
              <Image source={{ uri: p.profileImage }} style={{ width: 96, height: 96, borderRadius: 48 }} />
            ) : (
              <View style={{ width: 96, height: 96, borderRadius: 48, backgroundColor: c.primarySoft, alignItems: 'center', justifyContent: 'center' }}>
                <Ionicons name="person" size={44} color={c.primary} />
              </View>
            )}
            <View style={{ position: 'absolute', right: -2, bottom: -2, width: 34, height: 34, borderRadius: 17, backgroundColor: c.primary, borderWidth: 3, borderColor: c.card, alignItems: 'center', justifyContent: 'center' }}>
              <Ionicons name={photoBusy ? 'hourglass-outline' : 'camera'} size={16} color={c.white} />
            </View>
          </Pressable>
          <Txt variant="title">
            {p.title ? `${p.title}. ` : ''}
            {p.fullname}
          </Txt>
          <Txt tone="muted">
            {role}
            {p.school?.schoolName ? ` · ${p.school.schoolName}` : ''}
          </Txt>
          {p.profileImage ? <Button title={tr('Remove photo')} variant="ghost" onPress={removePhoto} style={{ minHeight: 36 }} /> : null}
        </Card>

        <Card style={{ gap: space(3) }}>
          <Txt weight="semibold">{tr('Profile')}</Txt>
          <Txt variant="small" tone="muted">
            {tr('How your name appears to students, parents and on your ID card.')}
          </Txt>
          <SelectField label={tr('Title')} value={title} onChange={setTitle} options={[{ label: 'None', value: NONE }, ...TITLES.map((t) => ({ label: t, value: t }))]} />
          <SelectField
            label={tr('Gender')}
            value={gender}
            onChange={setGender}
            options={[
              { label: 'Not set', value: NONE },
              { label: 'Male', value: 'Male' },
              { label: 'Female', value: 'Female' },
            ]}
          />
          <Field label={tr('Phone number')} value={phone} onChangeText={setPhone} keyboardType="phone-pad" autoComplete="tel" textContentType="telephoneNumber" placeholder="0803 123 4567" />
        </Card>

        <Card style={{ gap: space(3) }}>
          <Txt weight="semibold">{tr('Emergency contact')}</Txt>
          <Txt variant="small" tone="muted">
            {tr('Who the school should call in an emergency. It also prints on the back of your ID card.')}
          </Txt>
          <Field label={tr('Name')} value={kinName} onChangeText={setKinName} placeholder={tr('e.g. Mrs. Kemi Adeyemi')} autoCapitalize="words" />
          <Field label={tr('Phone number')} value={kinPhone} onChangeText={setKinPhone} keyboardType="phone-pad" placeholder="0805 987 6543" />
        </Card>

        <Button title={tr('Save changes')} loading={save.isPending && !photoBusy} disabled={!dirty} onPress={submit} />

        <Card>
          <Info label={tr('Full name')} value={p.fullname} />
          <Info label={tr('Email (used to sign in)')} value={p.email} />
          <Info label={tr('Role')} value={role} />
          <Info label={tr('Department')} value={p.department?.name} />
          <Info label={tr('Branch')} value={p.branch?.name} />
          <Info label={tr('Employment')} value={employment} />
          <Txt variant="small" tone="muted">
            {tr('Your name, email, role and department are set by the school office. Ask them if any of these is wrong.')}
          </Txt>
        </Card>
      </ScrollView>
    </KeyboardAvoidingView>
  )
}

function Info({ label, value }: { label: string; value: string | null | undefined }) {
  return (
    <View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: space(3), paddingVertical: 2 }}>
      <Txt tone="muted">{label}</Txt>
      <Txt weight="medium" style={{ flexShrink: 1, textAlign: 'right' }}>
        {value || '—'}
      </Txt>
    </View>
  )
}
