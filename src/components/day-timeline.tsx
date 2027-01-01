import { Pressable, StyleSheet, Text, View } from 'react-native';

import { todoColor } from '@/components/category-choices';
import { colors, radius } from '@/constants/theme';
import type { Category } from '@/lib/api';
import type { Block, DayPlan, Todo } from '@/lib/plan';
import { formatTime, type TimeRange } from '@/lib/planner-day';
import { formatDuration } from '@/lib/week';

type Props = {
  day: DayPlan;
  todos: Todo[];
  categories: Category[];
  onPressBlock?: (block: Block) => void;
  onPressFree?: (slot: TimeRange) => void;
  /** 빈 시간을 눌러 배치할 할 일의 이름. */
  placing?: string;
};

/** 하루의 고정 일정, 배치한 일, 빈 시간을 시간 순서로 보여준다. */
export function DayTimeline({ day, todos, categories, onPressBlock, onPressFree, placing }: Props) {
  const rows = [
    ...day.fixed.map((item) => ({
      key: `f${item.id}`,
      start: item.startMinute,
      end: item.endMinute,
      title: item.title,
      detail: '고정',
      color: colors.fixed as string,
      free: false,
      onPress: undefined as (() => void) | undefined,
    })),
    ...day.blocks.map((block) => ({
      key: `b${block.id}`,
      start: block.startMinute,
      end: block.endMinute,
      title: block.title,
      detail: formatDuration(block.endMinute - block.startMinute),
      color: todoColor(categories, todos, block.todoId),
      free: false,
      onPress: onPressBlock && (() => onPressBlock(block)),
    })),
    ...day.free.map((slot) => ({
      key: `e${slot.start}`,
      ...slot,
      title: placing ? '여기에 넣기' : '빈 시간',
      detail: formatDuration(slot.end - slot.start),
      color: colors.free as string,
      free: true,
      onPress: placing && onPressFree ? () => onPressFree(slot) : undefined,
    })),
  ].sort((a, b) => a.start - b.start);

  return (
    <View style={styles.list}>
      {rows.map(({ key, start, end, title, detail, color, free, onPress }) => (
        <View key={key} style={styles.row}>
          <Text style={styles.time}>{formatTime(start)}</Text>
          <Pressable
            accessibilityRole={onPress ? 'button' : undefined}
            accessibilityLabel={`${formatTime(start)}부터 ${formatTime(end)}까지 ${free && placing ? `빈 시간에 ${placing} 넣기` : title}`}
            disabled={!onPress}
            onPress={onPress}
            style={({ pressed }) => [
              styles.block,
              { backgroundColor: color },
              free && placing && styles.target,
              pressed && styles.pressed,
            ]}>
            <Text numberOfLines={2} style={[styles.title, free && styles.freeText]}>
              {title}
            </Text>
            <Text style={[styles.detail, free && styles.freeText]}>{detail}</Text>
          </Pressable>
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  list: { gap: 4 },
  row: { flexDirection: 'row', gap: 10 },
  time: { width: 66, paddingTop: 2, fontSize: 13, color: colors.sub },
  block: {
    flex: 1,
    minHeight: 44,
    borderRadius: radius.block,
    paddingHorizontal: 12,
    paddingVertical: 8,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  target: { borderWidth: 2, borderStyle: 'dashed', borderColor: colors.freeText },
  pressed: { opacity: 0.6 },
  title: { flexShrink: 1, fontSize: 15, fontWeight: '500', color: colors.ink },
  detail: { fontSize: 13, color: colors.ink },
  freeText: { color: colors.freeText },
});
