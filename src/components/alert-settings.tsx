import { Linking, StyleSheet, Switch, Text, View } from 'react-native';

import { Button } from '@/components/button';
import { Section } from '@/components/section';
import { colors } from '@/constants/theme';
import { useAlertPermission } from '@/lib/alert-permission';
import { dailyRecordOffset } from '@/lib/alerts';
import type { Member } from '@/lib/api';
import { useDeviceSettings, type AlertKind } from '@/lib/device-settings';
import { formatTime } from '@/lib/planner-day';
import { DAY_NAMES } from '@/lib/week';

/** 알림을 종류별로 켜고 끈다. 휴대폰마다 따로 저장한다. */
export function AlertSettings({ me }: { me: Member }) {
  const { settings, change } = useDeviceSettings();
  const { permission, ask } = useAlertPermission();
  if (!settings || !permission) {
    return null;
  }
  const { alerts } = settings;
  const eve = DAY_NAMES[(me.weekStartDay + 5) % 7];
  const kinds: { kind: AlertKind; title: string; detail: string }[] = [
    { kind: 'planStart', title: '일정 시작', detail: '배치한 할 일과 한 번만 있는 일정의 시작 10분 전' },
    { kind: 'dailyRecord', title: '하루 기록', detail: `취침 1시간 전, ${formatTime(dailyRecordOffset(me))}` },
    { kind: 'weeklyPlan', title: '주간 계획', detail: `한 주 시작 전날, ${eve}요일 오후 8:00` },
  ];
  const allow = () => (permission === 'denied' ? Linking.openSettings() : ask());
  return (
    <Section
      title="알림"
      hint={
        permission === 'unavailable'
          ? '알림은 휴대폰 앱에서 받을 수 있어요.'
          : permission === 'granted'
            ? undefined
            : '아직 이 휴대폰에서 알림을 허용하지 않았어요.'
      }>
      {permission === 'denied' || permission === 'undetermined' ? (
        <Button kind="secondary" label={permission === 'denied' ? '휴대폰 설정 열기' : '알림 허용하기'} onPress={allow} />
      ) : null}
      <View>
        {kinds.map(({ kind, title, detail }) => (
          <View key={kind} style={styles.row}>
            <View style={styles.fill}>
              <Text style={styles.title}>{title}</Text>
              <Text style={styles.detail}>{detail}</Text>
            </View>
            <Switch
              accessibilityLabel={`${title} 알림`}
              value={alerts[kind]}
              onValueChange={(on) => change({ alerts: { ...alerts, [kind]: on } })}
              trackColor={{ true: colors.ink, false: colors.control }}
              thumbColor={colors.paper}
              style={styles.toggle}
            />
          </View>
        ))}
      </View>
    </Section>
  );
}

const styles = StyleSheet.create({
  row: { minHeight: 60, flexDirection: 'row', alignItems: 'center', gap: 12, borderBottomWidth: 1, borderBottomColor: colors.line },
  fill: { flex: 1 },
  // iOS의 Switch는 기본으로 위쪽에 붙는다.
  toggle: { alignSelf: 'center' },
  title: { fontSize: 15, lineHeight: 21, fontWeight: '500', color: colors.ink },
  detail: { fontSize: 13, lineHeight: 19, color: colors.sub },
});
