import { useEffect, useRef, useState, type ComponentRef } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { colors, radius } from '@/constants/theme';

const ROW = 44;
const SETTLE_MS = 120;
/** 끝없이 도는 것처럼 보이도록 목록을 되풀이하고, 멈출 때마다 가운데 목록으로 옮긴다. */
const COPIES = 7;

type Props = { label: string; items: string[]; index: number; onChange: (index: number) => void };

/** 위아래로 이어서 돌리거나 숫자를 눌러 고르는 다이얼. 가운데 줄이 고른 값이다. */
export function Wheel({ label, items, index, onChange }: Props) {
  const size = items.length;
  const middle = Math.floor(COPIES / 2) * size;
  const scroll = useRef<ComponentRef<typeof ScrollView>>(null);
  // 값이 바뀔 때마다 스크롤이 다시 맞춰지지 않도록 처음 위치를 고정한다.
  const [initial] = useState({ x: 0, y: (middle + index) * ROW });
  const offset = useRef(initial.y);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  // 두 다이얼을 연달아 돌려도 멈춘 시점의 최신 값으로 반영한다.
  const latest = useRef({ index, onChange });

  useEffect(() => {
    latest.current = { index, onChange };
  });

  useEffect(() => {
    if (Math.round(offset.current / ROW) % size !== index) {
      scroll.current?.scrollTo({ y: (middle + index) * ROW, animated: false });
    }
  }, [index, middle, size]);

  useEffect(() => () => clearTimeout(timer.current), []);

  function settle() {
    const row = Math.min(size * COPIES - 1, Math.max(0, Math.round(offset.current / ROW)));
    const next = row % size;
    if (Math.abs(offset.current - row * ROW) > 1) {
      scroll.current?.scrollTo({ y: row * ROW, animated: true });
    } else if (row !== middle + next) {
      scroll.current?.scrollTo({ y: (middle + next) * ROW, animated: false });
    }
    if (next !== latest.current.index) {
      latest.current.onChange(next);
    }
  }

  function step(by: number) {
    onChange((index + by + size) % size);
  }

  return (
    <View
      accessible
      accessibilityRole="adjustable"
      accessibilityLabel={label}
      accessibilityValue={{ text: items[index] }}
      accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]}
      onAccessibilityAction={({ nativeEvent }) => step(nativeEvent.actionName === 'increment' ? 1 : -1)}
      // 다른 다이얼이 도는 동안 만지면 바깥 스크롤 화면이 터치를 가져가므로 알리지 않는다.
      onTouchStart={(event) => event.stopPropagation()}
      style={styles.wheel}>
      <View style={styles.selected} />
      <ScrollView
        ref={scroll}
        nestedScrollEnabled
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
        snapToInterval={ROW}
        decelerationRate="fast"
        scrollEventThrottle={16}
        contentOffset={initial}
        onLayout={() => scroll.current?.scrollTo({ y: (middle + index) * ROW, animated: false })}
        onScroll={({ nativeEvent }) => {
          offset.current = nativeEvent.contentOffset.y;
          clearTimeout(timer.current);
          timer.current = setTimeout(settle, SETTLE_MS);
        }}
        contentContainerStyle={styles.content}>
        {Array.from({ length: size * COPIES }, (_, row) => (
          <Pressable key={row} onPress={() => onChange(row % size)} style={styles.row}>
            <Text style={[styles.text, row % size === index && styles.selectedText]}>{items[row % size]}</Text>
          </Pressable>
        ))}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  wheel: { flex: 1, height: ROW * 3 },
  selected: { position: 'absolute', left: 0, right: 0, top: ROW, height: ROW, borderRadius: radius.control, backgroundColor: colors.fixed },
  content: { paddingVertical: ROW },
  row: { height: ROW, alignItems: 'center', justifyContent: 'center' },
  text: { fontSize: 19, color: colors.sub },
  selectedText: { fontSize: 22, fontWeight: '700', color: colors.ink },
});
