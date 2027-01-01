import { router } from 'expo-router';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import type { StepProps } from '@/components/plan/step-props';
import { Button } from '@/components/button';
import { colors } from '@/constants/theme';
import { groupFixed, type FixedGroup } from '@/lib/plan';
import { formatPlannerDate, formatTime } from '@/lib/planner-day';
import { formatDays } from '@/lib/week';

/** STEP 2. 반복 일정은 매주 그대로 이어지므로 새 일정만 더하면 된다. */
export function StepFixed({ week }: StepProps) {
  const groups = groupFixed(week.fixed);
  const open = (id?: number) =>
    router.push({ pathname: '/fixed', params: { week: week.startDate, ...(id ? { id } : {}) } });
  return (
    <>
      <GroupList title="매주 반복" groups={groups.filter((group) => !group.date)} onPress={open} />
      <GroupList title="이번 한 번만" groups={groups.filter((group) => group.date)} onPress={open} />
      <Button kind="secondary" label="+ 고정 시간 추가" onPress={() => open()} />
      <Button
        kind="secondary"
        label="Google 캘린더에서 가져오기"
        onPress={() => router.push({ pathname: '/calendar', params: { week: week.startDate } })}
      />
    </>
  );
}

function GroupList({ title, groups, onPress }: { title: string; groups: FixedGroup[]; onPress: (id: number) => void }) {
  if (!groups.length) {
    return null;
  }
  return (
    <View>
      <Text accessibilityRole="header" style={styles.heading}>
        {title}
      </Text>
      {groups.map((group) => {
        const when = group.date ? formatPlannerDate(group.date) : formatDays(group.days);
        const time = `${formatTime(group.start)}~${formatTime(group.end)}`;
        return (
          <Pressable
            key={group.ids[0]}
            accessibilityRole="button"
            accessibilityLabel={`${group.title}, ${when}, ${time}, 고치기`}
            onPress={() => onPress(group.ids[0])}
            style={styles.row}>
            <Text style={styles.title}>{group.title}</Text>
            <View>
              <Text style={styles.when}>{when}</Text>
              <Text style={styles.time}>{time}</Text>
            </View>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  heading: { fontSize: 15, fontWeight: '700', color: colors.ink },
  row: {
    minHeight: 56,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
    borderBottomWidth: 1,
    borderBottomColor: colors.line,
  },
  title: { flexShrink: 1, backgroundColor: colors.fixed, paddingHorizontal: 6, fontSize: 15, lineHeight: 22, fontWeight: '500', color: colors.ink },
  when: { textAlign: 'right', fontSize: 13, color: colors.sub },
  time: { textAlign: 'right', fontSize: 13, color: colors.ink },
});
