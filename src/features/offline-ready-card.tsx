import { View } from 'react-native'
import { Ionicons } from '@expo/vector-icons'
import { useNetInfo } from '@react-native-community/netinfo'
import { Button, Card, Txt, useColors } from '@/core/ui'
import { space } from '@/core/theme'
import { tr } from '@/core/i18n'
import { downloadForOffline, useOfflineReady } from './offline-download'

/** Home: what's saved for use without internet, and a button to update it before going offline. */
export function OfflineReadyCard() {
  const c = useColors()
  const net = useNetInfo()
  const { ready, running } = useOfflineReady()
  const offline = net.isConnected === false
  const at = ready ? new Date(ready.at).toLocaleString([], { weekday: 'short', hour: '2-digit', minute: '2-digit' }) : ''

  const line = running
    ? tr('Saving your classes, registers and score sheets on this phone…')
    : ready
      ? tr('Saved {{at}} · {{classes}} registers · {{sheets}} score sheets · timetable', { at, classes: ready.classes, sheets: ready.sheets })
      : offline
        ? tr('Nothing saved yet. Connect to the internet once to save your classes on this phone.')
        : tr('Not saved yet.')

  return (
    <Card>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: space(2) }}>
        <Ionicons name={ready && !running ? 'cloud-done-outline' : 'cloud-download-outline'} size={20} color={ready ? c.success : c.muted} />
        <Txt variant="title" style={{ flex: 1 }}>
          {tr('Ready for offline')}
        </Txt>
      </View>
      <Txt tone="muted">{line}</Txt>
      {ready && ready.failed > 0 && !running ? <Txt tone="muted">{tr('{{failed}} could not be saved. They will be tried again when you are online.', { failed: ready.failed })}</Txt> : null}
      {!offline && <Button title={tr('Update now')} variant="outline" loading={running} onPress={() => void downloadForOffline()} />}
    </Card>
  )
}
