import type { ReactNode } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { recordColor, todoColor } from '@/components/category-choices';
import { colors, radius } from '@/constants/theme';
import type { Category } from '@/lib/api';
import { checkOf, visibleRange, type Block, type DayPlan, type DoRecord, type Fixed, type Period, type Sleep, type Status } from '@/lib/plan';
import { formatTime, fromOffset } from '@/lib/planner-day';
import { intersect } from '@/lib/report';
import { freeRanges } from '@/lib/week';

const SCALE = 1; // 1분에 1px, 10분 칸은 10px
const TAP_STEP = 30;
const MARKS: Record<Status, { mark: string; label: string }> = {
  NONE: { mark: '', label: '표시 없음' },
  DONE: { mark: '✓', label: '완료' },
  PARTIAL: { mark: '△', label: '일부 완료' },
  MISSED: { mark: '✕', label: '미완료' },
};

type Props = {
  day: DayPlan;
  week: Period;
  sleep: Sleep;
  categories: Category[];
  onMarkFixed: (fixed: Fixed, status: Status) => void;
  onMarkBlock: (block: Block) => void;
  onEditBlock: (block: Block) => void;
  onPressRecord: (record: DoRecord) => void;
  /** 아직 오지 않은 날에는 넘기지 않아 기록 칸을 숨긴다. */
  onPressEmpty?: (start: number) => void;
};

/** PLAN과 DO를 같은 시간 눈금에 나란히 놓는다. */
export function DayCompare({ day, week, sleep, categories, onMarkFixed, onMarkBlock, onEditBlock, onPressRecord, onPressEmpty }: Props) {
  const visible = visibleRange([day], sleep);
  const place = (start: number, end: number) => ({ top: (start - visible.start) * SCALE + 1, height: (end - start) * SCALE - 2 });
  const hours: number[] = [];
  for (let minute = visible.start; minute < visible.end; minute += 60) {
    hours.push(minute);
  }
  const empty = !onPressEmpty ? [] : intersect(freeRanges(day.records.map((r) => ({ start: r.startMinute, end: r.endMinute }))), visible);

  return (
    <View>
      <View style={styles.row}>
        <Text style={[styles.fill, styles.heading]}>PLAN</Text>
        <View style={styles.hours} />
        <Text style={[styles.fill, styles.heading]}>DO</Text>
      </View>
      <View style={[styles.row, { height: (visible.end - visible.start) * SCALE }]}>
        <View style={[styles.fill, styles.column]}>
          {day.fixed.map((item) => {
            const status = checkOf(week, item.id, day.date);
            return (
              <Item
                key={`f${item.id}`}
                item={item}
                color={colors.fixed}
                box={place(item.startMinute, item.endMinute)}
                status={status}
                onPress={() => onMarkFixed(item, status)}
              />
            );
          })}
          {day.blocks.map((block) => (
            <Item
              key={`b${block.id}`}
              item={block}
              color={todoColor(categories, week.todos, block.todoId)}
              box={place(block.startMinute, block.endMinute)}
              status={block.status}
              onPress={() => onMarkBlock(block)}
              onLongPress={() => onEditBlock(block)}
            />
          ))}
        </View>
        <View style={styles.hours}>
          {hours.map((minute) => (
            <Text key={minute} accessibilityLabel={formatTime(minute)} style={[styles.hour, { top: (minute - visible.start) * SCALE }]}>
              {fromOffset(minute).hour}
            </Text>
          ))}
        </View>
        <View style={[styles.fill, styles.column]}>
          {empty.map(({ start, end }) => (
            <Pressable
              key={`e${start}`}
              accessibilityRole="button"
              accessibilityLabel={`${formatTime(start)}부터 ${formatTime(end)}까지 비어 있음, 눌러서 기록하기`}
              onPress={(event) => {
                const steps = Math.floor((event.nativeEvent.locationY || 0) / SCALE / TAP_STEP);
                onPressEmpty?.(Math.min(start + Math.max(0, steps) * TAP_STEP, end - 10));
              }}
              style={({ pressed }) => [styles.item, styles.empty, place(start, end), pressed && styles.pressed]}>
              {end - start >= 40 ? <Text style={styles.emptyText}>눌러서 기록하기</Text> : null}
            </Pressable>
          ))}
          {day.records.map((record) => (
            <Item
              key={record.id}
              item={record}
              color={recordColor(categories, record)}
              box={place(record.startMinute, record.endMinute)}
              note={record.kind === 'OTHER' ? '계획에 없음' : undefined}
              onPress={() => onPressRecord(record)}
            />
          ))}
        </View>
      </View>
    </View>
  );
}

type ItemProps = {
  item: { title: string; startMinute: number; endMinute: number };
  color: string;
  box: { top: number; height: number };
  status?: Status;
  note?: ReactNode;
  onPress: () => void;
  onLongPress?: () => void;
};

function Item({ item, color, box, status, note, onPress, onLongPress }: ItemProps) {
  const time = `${formatTime(item.startMinute)}부터 ${formatTime(item.endMinute)}까지`;
  const tight = box.height < 26;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${status ? 'PLAN' : 'DO'} ${time} ${item.title}${status ? `, ${MARKS[status].label}` : ''}`}
      accessibilityActions={onLongPress ? [{ name: 'longpress', label: '시간 바꾸기' }] : undefined}
      onAccessibilityAction={onLongPress}
      onPress={onPress}
      onLongPress={onLongPress}
      style={({ pressed }) => [styles.item, tight && styles.tight, { backgroundColor: color }, box, pressed && styles.pressed]}>
      <View style={styles.fill}>
        <Text numberOfLines={box.height >= 50 && !note ? 2 : 1} style={[styles.title, tight && styles.small]}>
          {item.title}
        </Text>
        {note && box.height >= 42 ? <Text style={styles.note}>{note}</Text> : null}
      </View>
      {status && status !== 'NONE' ? <Text style={[styles.mark, tight && styles.small]}>{MARKS[status].mark}</Text> : null}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row' },
  fill: { flex: 1 },
  heading: { fontSize: 13, fontWeight: '700', color: colors.ink, marginBottom: 6 },
  column: { backgroundColor: colors.ground, borderRadius: radius.block },
  hours: { width: 30 },
  hour: { position: 'absolute', left: 0, right: 0, textAlign: 'center', fontSize: 12, lineHeight: 16, color: colors.sub },
  item: {
    position: 'absolute',
    left: 0,
    right: 0,
    flexDirection: 'row',
    gap: 4,
    borderRadius: radius.block,
    paddingHorizontal: 8,
    paddingVertical: 5,
    overflow: 'hidden',
  },
  tight: { paddingVertical: 0, alignItems: 'center' },
  pressed: { opacity: 0.6 },
  title: { fontSize: 13, lineHeight: 18, fontWeight: '500', color: colors.ink },
  small: { fontSize: 10, lineHeight: 12 },
  note: { fontSize: 11, lineHeight: 15, color: colors.freeText },
  mark: { fontSize: 15, lineHeight: 18, fontWeight: '800', color: colors.ink },
  empty: { borderWidth: 1, borderStyle: 'dashed', borderColor: colors.control, backgroundColor: colors.paper },
  emptyText: { fontSize: 12, lineHeight: 16, color: colors.sub },
});
