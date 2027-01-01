import { StyleSheet, Text, View } from 'react-native';

import { recordColor, todoColor } from '@/components/category-choices';
import { colors } from '@/constants/theme';
import type { Category } from '@/lib/api';
import { visibleRange, type DayPlan, type Sleep, type Todo } from '@/lib/plan';
import { formatTime, fromOffset } from '@/lib/planner-day';
import { dayName, dayOfMonth, dayOfWeek, formatDuration } from '@/lib/week';

type Props = {
  days: DayPlan[];
  sleep: Sleep;
  todos: Todo[];
  categories: Category[];
  today: string;
  /** free는 가용 시간의 길이, plan은 배치한 일의 이름, compare는 PLAN(왼쪽)과 DO(오른쪽)의 색을 보여준다. */
  mode: 'free' | 'plan' | 'compare';
};

const HOUR_HEIGHT = { free: 24, plan: 34, compare: 20 };
const LABEL_EVERY = 3 * 60;

export function WeekGrid({ days, sleep, todos, categories, today, mode }: Props) {
  const visible = visibleRange(days, sleep);
  const scale = HOUR_HEIGHT[mode] / 60;
  const place = (start: number, end: number) => ({ top: (start - visible.start) * scale + 1, height: (end - start) * scale - 2 });
  const hours: number[] = [];
  for (let minute = Math.ceil(visible.start / LABEL_EVERY) * LABEL_EVERY; minute <= visible.end; minute += LABEL_EVERY) {
    hours.push(minute);
  }

  return (
    <View>
      <View style={styles.header}>
        {days.map(({ date }) => (
          <Text key={date} style={[styles.day, date === today && styles.today]}>
            {dayName(dayOfWeek(date))}
            {'\n'}
            <Text style={styles.date}>{dayOfMonth(date)}</Text>
          </Text>
        ))}
      </View>
      <View style={[styles.grid, { height: (visible.end - visible.start) * scale }]}>
        <View style={styles.hours}>
          {hours.map((minute) => (
            <Text key={minute} accessibilityLabel={formatTime(minute)} style={[styles.hour, { top: (minute - visible.start) * scale - 7 }]}>
              {fromOffset(minute).hour}
            </Text>
          ))}
        </View>
        {days.map((day) => (
          <View key={day.date} style={styles.column}>
            {(mode === 'free' ? day.available : mode === 'plan' ? day.free : []).map(({ start, end }) => (
              <View key={start} style={[styles.block, mode === 'free' ? styles.free : styles.empty, place(start, end)]}>
                {mode === 'free' && end - start >= 60 ? (
                  <Text numberOfLines={2} style={styles.freeText}>
                    {formatDuration(end - start)}
                  </Text>
                ) : null}
              </View>
            ))}
            {day.fixed.map((item) => (
              <Item
                key={`f${item.id}`}
                title={item.title}
                color={colors.fixed}
                half={mode === 'compare' ? 'left' : undefined}
                box={place(item.startMinute, item.endMinute)}
              />
            ))}
            {mode !== 'free'
              ? day.blocks.map((block) => (
                  <Item
                    key={block.id}
                    title={block.title}
                    color={todoColor(categories, todos, block.todoId)}
                    half={mode === 'compare' ? 'left' : undefined}
                    box={place(block.startMinute, block.endMinute)}
                  />
                ))
              : null}
            {mode === 'compare'
              ? day.records.map((record) => (
                  <Item
                    key={`r${record.id}`}
                    title={record.title}
                    color={recordColor(categories, record)}
                    half="right"
                    box={place(record.startMinute, record.endMinute)}
                  />
                ))
              : null}
          </View>
        ))}
      </View>
    </View>
  );
}

type ItemProps = { title: string; color: string; box: { top: number; height: number }; half?: 'left' | 'right' };

function Item({ title, color, box, half }: ItemProps) {
  return (
    <View
      accessible
      accessibilityLabel={half ? `${half === 'left' ? 'PLAN' : 'DO'} ${title}` : title}
      style={[styles.block, half && styles[half], { backgroundColor: color }, box]}>
      {!half && box.height >= 14 ? (
        <Text numberOfLines={Math.max(1, Math.floor(box.height / 13))} style={styles.itemText}>
          {title}
        </Text>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  header: { flexDirection: 'row', paddingLeft: 24, marginBottom: 8 },
  day: { flex: 1, textAlign: 'center', fontSize: 13, lineHeight: 18, fontWeight: '500', color: colors.ink },
  today: { fontWeight: '800', backgroundColor: colors.fixed },
  date: { fontSize: 12, fontWeight: '400', color: colors.sub },
  grid: { flexDirection: 'row', gap: 2 },
  hours: { width: 22 },
  hour: { position: 'absolute', right: 4, fontSize: 11, lineHeight: 14, color: colors.sub },
  column: { flex: 1, backgroundColor: colors.ground },
  block: { position: 'absolute', left: 0, right: 0, overflow: 'hidden' },
  left: { right: '52%' },
  right: { left: '52%' },
  free: { backgroundColor: colors.free, alignItems: 'center', justifyContent: 'center' },
  empty: { backgroundColor: '#FFF1EC' },
  freeText: { fontSize: 11, fontWeight: '700', color: colors.freeText, textAlign: 'center' },
  itemText: { fontSize: 10, lineHeight: 12, paddingHorizontal: 2, paddingTop: 1, color: colors.ink },
});
