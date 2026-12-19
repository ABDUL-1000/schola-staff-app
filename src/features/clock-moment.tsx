import { useEffect, useMemo, useState } from 'react'
import { AccessibilityInfo, Animated, Easing, Modal, Pressable, StyleSheet, View } from 'react-native'
import { Ionicons } from '@expo/vector-icons'
import { Button, Txt, useColors } from '@/core/ui'
import { radius, space } from '@/core/theme'

import { tr } from '@/core/i18n'
/**
 * The moment after clocking in or out: a short, friendly card that springs up.
 * Clock in: a welcome for the day. Clock out: thanks, time worked, see you tomorrow.
 */

export interface ClockMoment {
  kind: 'in' | 'out'
  firstName: string
  checkinTime: string | null
  checkoutTime: string | null
  lateMinutes: number
}

const time = (iso: string | null) => (iso ? new Date(iso).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : '–')

/** "8h 05m" / "45m" */
export function worked(fromIso: string | null, toIso: string | null) {
  if (!fromIso || !toIso) return '–'
  const mins = Math.max(0, Math.round((new Date(toIso).getTime() - new Date(fromIso).getTime()) / 60000))
  const h = Math.floor(mins / 60)
  return h ? `${h}h ${String(mins % 60).padStart(2, '0')}m` : `${mins}m`
}

/** Pick a line that stays the same all day (no flicker on re-render), but changes day to day. */
const pickForToday = (lines: string[]) => lines[new Date().getDate() % lines.length]

function words(m: ClockMoment) {
  const day = new Date().getDay() // 5 = Friday, 6 = Saturday
  const hour = new Date().getHours()
  const name = m.firstName ? `, ${m.firstName}` : ''
  if (m.kind === 'in') {
    const hello = hour < 12 ? 'Good morning' : hour < 17 ? 'Good afternoon' : 'Good evening'
    return {
      title: `${hello}${name}!`,
      body: m.lateMinutes
        ? `You're in, ${m.lateMinutes} min after start time. Have a great day all the same!`
        : pickForToday(["You're in, right on time. Have a great day!", "You're in and on time. Your students are lucky to have you.", 'Clocked in on time. Wishing you a smooth day!']),
    }
  }
  const weekend = day === 5 || day === 6
  return {
    title: `Thank you${name}!`,
    body: weekend
      ? pickForToday(['Great work this week. Enjoy your weekend, and see you on Monday!', 'That’s the week done. Rest well this weekend, and see you on Monday!'])
      : pickForToday(['Great work today. Rest well, and see you tomorrow!', 'Thanks for all you did today. Get some rest, and see you tomorrow!', 'Another day done. Go and relax, and see you tomorrow!']),
  }
}

export function ClockMomentSheet({ moment, onClose }: { moment: ClockMoment | null; onClose: () => void }) {
  const c = useColors()
  // Made once; kept in state (not refs) so they can be used while rendering.
  const [{ fade, rise, pop, glow, items }] = useState(() => ({
    fade: new Animated.Value(0),
    rise: new Animated.Value(0),
    pop: new Animated.Value(0),
    glow: new Animated.Value(0),
    items: [0, 1, 2].map(() => new Animated.Value(0)),
  }))
  const text = useMemo(() => (moment ? words(moment) : null), [moment])

  useEffect(() => {
    if (!moment) return
    let loop: Animated.CompositeAnimation | null = null
    let cancelled = false
    for (const v of [fade, rise, pop, glow, ...items]) v.setValue(0)
    void AccessibilityInfo.isReduceMotionEnabled().then((reduce) => {
      if (cancelled) return
      if (reduce) {
        // No movement: just show it.
        for (const v of [fade, rise, pop, ...items]) v.setValue(1)
        return
      }
      Animated.sequence([
        Animated.parallel([
          Animated.timing(fade, { toValue: 1, duration: 220, useNativeDriver: true }),
          Animated.spring(rise, { toValue: 1, damping: 16, stiffness: 140, mass: 0.9, useNativeDriver: true }),
        ]),
        Animated.spring(pop, { toValue: 1, damping: 9, stiffness: 160, useNativeDriver: true }),
        Animated.stagger(90, items.map((v) => Animated.timing(v, { toValue: 1, duration: 260, easing: Easing.out(Easing.cubic), useNativeDriver: true }))),
      ]).start()
      // A soft halo that keeps breathing behind the icon.
      loop = Animated.loop(
        Animated.sequence([
          Animated.timing(glow, { toValue: 1, duration: 1400, easing: Easing.inOut(Easing.quad), useNativeDriver: true }),
          Animated.timing(glow, { toValue: 0, duration: 1400, easing: Easing.inOut(Easing.quad), useNativeDriver: true }),
        ]),
      )
      loop.start()
    })
    return () => {
      cancelled = true
      loop?.stop()
    }
  }, [moment, fade, rise, pop, glow, items])

  const close = () => {
    Animated.parallel([
      Animated.timing(fade, { toValue: 0, duration: 180, useNativeDriver: true }),
      Animated.timing(rise, { toValue: 0, duration: 200, useNativeDriver: true }),
    ]).start(() => onClose())
  }

  if (!moment || !text) return null
  const out = moment.kind === 'out'
  const tint = out ? c.primary : moment.lateMinutes ? c.warning : c.success
  const soft = out ? c.primarySoft : moment.lateMinutes ? c.warningSoft : c.successSoft
  const fadeUp = (v: Animated.Value) => ({ opacity: v, transform: [{ translateY: v.interpolate({ inputRange: [0, 1], outputRange: [10, 0] }) }] })

  return (
    <Modal transparent visible animationType="none" statusBarTranslucent onRequestClose={close}>
      <Animated.View style={[StyleSheet.absoluteFill, { backgroundColor: 'rgba(0,0,0,0.45)', opacity: fade }]}>
        <Pressable style={StyleSheet.absoluteFill} onPress={close} accessibilityLabel={tr('Close')} />
      </Animated.View>
      <View style={{ flex: 1, justifyContent: 'flex-end' }} pointerEvents="box-none">
        <Animated.View
          accessibilityViewIsModal
          style={{
            backgroundColor: c.card,
            borderTopLeftRadius: radius.lg * 2,
            borderTopRightRadius: radius.lg * 2,
            paddingHorizontal: space(6),
            paddingTop: space(8),
            paddingBottom: space(10),
            alignItems: 'center',
            gap: space(3),
            opacity: fade,
            transform: [{ translateY: rise.interpolate({ inputRange: [0, 1], outputRange: [360, 0] }) }],
          }}
        >
          <View style={{ width: 112, height: 112, alignItems: 'center', justifyContent: 'center' }}>
            <Animated.View
              style={{
                position: 'absolute',
                width: 112,
                height: 112,
                borderRadius: 56,
                backgroundColor: soft,
                opacity: glow.interpolate({ inputRange: [0, 1], outputRange: [0.5, 1] }),
                transform: [{ scale: glow.interpolate({ inputRange: [0, 1], outputRange: [0.85, 1.05] }) }],
              }}
            />
            <Animated.View
              style={{
                width: 76,
                height: 76,
                borderRadius: 38,
                backgroundColor: tint,
                alignItems: 'center',
                justifyContent: 'center',
                transform: [{ scale: pop }, { rotate: pop.interpolate({ inputRange: [0, 1], outputRange: [out ? '-30deg' : '30deg', '0deg'] }) }],
              }}
            >
              <Ionicons name={out ? 'moon' : 'sunny'} size={38} color={c.white} />
            </Animated.View>
          </View>

          <Animated.View style={[{ alignItems: 'center', gap: space(1.5) }, fadeUp(items[0])]}>
            <Txt variant="display" style={{ textAlign: 'center' }}>
              {text.title}
            </Txt>
            <Txt tone="muted" style={{ textAlign: 'center', maxWidth: 320 }}>
              {text.body}
            </Txt>
          </Animated.View>

          <Animated.View style={[{ flexDirection: 'row', gap: space(2), alignSelf: 'stretch', marginTop: space(2) }, fadeUp(items[1])]}>
            {(out
              ? [
                  ['log-in-outline', 'In', time(moment.checkinTime)],
                  ['log-out-outline', 'Out', time(moment.checkoutTime)],
                  ['hourglass-outline', 'Worked', worked(moment.checkinTime, moment.checkoutTime)],
                ]
              : [
                  ['log-in-outline', 'Clocked in', time(moment.checkinTime)],
                  [moment.lateMinutes ? 'alarm-outline' : 'checkmark-circle-outline', moment.lateMinutes ? 'Late by' : 'Status', moment.lateMinutes ? `${moment.lateMinutes} min` : 'On time'],
                ]
            ).map(([icon, label, value]) => (
              <View key={label} style={{ flex: 1, alignItems: 'center', gap: 2, paddingVertical: space(3), borderRadius: radius.md, backgroundColor: c.appBg }}>
                <Ionicons name={icon as React.ComponentProps<typeof Ionicons>['name']} size={18} color={tint} />
                <Txt weight="semibold">{value}</Txt>
                <Txt variant="small" tone="muted">
                  {label}
                </Txt>
              </View>
            ))}
          </Animated.View>

          <Animated.View style={[{ alignSelf: 'stretch', marginTop: space(2) }, fadeUp(items[2])]}>
            <Button title={out ? tr('Goodbye for now') : tr('Let\'s go')} onPress={close} />
          </Animated.View>
        </Animated.View>
      </View>
    </Modal>
  )
}
