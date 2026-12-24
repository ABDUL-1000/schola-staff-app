import { useState } from 'react'
import { ActivityIndicator, Alert, Image, Pressable, View } from 'react-native'
import * as ImagePicker from 'expo-image-picker'
import { Ionicons } from '@expo/vector-icons'
import { errorText } from '@/core/api'
import { Txt, useColors } from '@/core/ui'
import { uploadPhoto } from '@/features/profile/api'
import { useSetStudentPhoto } from '@/features/form-class/api'
import type { ClassStudent } from '@/features/form-class/api'

import { tr } from '@/core/i18n'

const SIZE = 44

/** A student's passport photo; the form master taps it to take one with the camera or pick one. */
export function StudentPhoto({ classId, student, canEdit }: { classId: string; student: ClassStudent; canEdit: boolean }) {
  const c = useColors()
  const [busy, setBusy] = useState(false)
  const save = useSetStudentPhoto(classId)
  const initials = student.fullname.split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w.charAt(0).toUpperCase()).join('')

  const saveAsset = async (asset: ImagePicker.ImagePickerAsset) => {
    if (asset.fileSize && asset.fileSize > 5 * 1024 * 1024) return Alert.alert(tr('Photo too big'), tr('Choose a photo under 5MB.'))
    setBusy(true)
    try {
      const url = await uploadPhoto(asset, 'student-passports')
      await save.mutateAsync({ studentId: student.id, profileImage: url })
    } catch (e) {
      Alert.alert(tr('Couldn’t save the passport'), errorText(e))
    } finally {
      setBusy(false)
    }
  }

  const fromCamera = async () => {
    const perm = await ImagePicker.requestCameraPermissionsAsync()
    if (!perm.granted) return Alert.alert(tr('Allow the camera'), tr('To take a passport photo, allow Schola Staff to use the camera in Settings.'))
    const res = await ImagePicker.launchCameraAsync({ mediaTypes: ['images'], allowsEditing: true, aspect: [3, 4], quality: 0.7 })
    if (!res.canceled && res.assets[0]) await saveAsset(res.assets[0])
  }
  const fromLibrary = async () => {
    const perm = await ImagePicker.requestMediaLibraryPermissionsAsync()
    if (!perm.granted) return Alert.alert(tr('Allow photo access'), tr('To choose a photo, allow Schola Staff to use your photos in Settings.'))
    const res = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], allowsEditing: true, aspect: [3, 4], quality: 0.7 })
    if (!res.canceled && res.assets[0]) await saveAsset(res.assets[0])
  }
  const choose = () =>
    Alert.alert(tr('Passport for {{name}}', { name: student.fullname }), undefined, [
      { text: tr('Take photo'), onPress: () => void fromCamera() },
      { text: tr('Choose from photos'), onPress: () => void fromLibrary() },
      { text: tr('Cancel'), style: 'cancel' },
    ])

  const face = student.profileImage ? (
    <Image source={{ uri: student.profileImage }} style={{ width: SIZE, height: SIZE, borderRadius: SIZE / 2, backgroundColor: c.primarySoft }} accessibilityIgnoresInvertColors />
  ) : (
    <View style={{ width: SIZE, height: SIZE, borderRadius: SIZE / 2, backgroundColor: c.primarySoft, alignItems: 'center', justifyContent: 'center' }}>
      <Txt variant="small" weight="semibold" tone="muted">{initials}</Txt>
    </View>
  )
  if (!canEdit) return face

  return (
    <Pressable
      onPress={choose}
      disabled={busy}
      accessibilityRole="button"
      accessibilityLabel={student.profileImage ? tr('Change passport') : tr('Add passport')}
      hitSlop={6}
    >
      {face}
      <View
        style={{
          position: 'absolute',
          right: -2,
          bottom: -2,
          width: 20,
          height: 20,
          borderRadius: 10,
          backgroundColor: c.primary,
          alignItems: 'center',
          justifyContent: 'center',
          borderWidth: 2,
          borderColor: c.card,
        }}
      >
        {busy ? <ActivityIndicator size="small" color="#fff" style={{ transform: [{ scale: 0.6 }] }} /> : <Ionicons name="camera" size={11} color="#fff" />}
      </View>
    </Pressable>
  )
}
