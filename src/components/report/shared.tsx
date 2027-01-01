import { StyleSheet, Text, View } from 'react-native';

import { categoryColor } from '@/components/category-choices';
import { colors } from '@/constants/theme';
import type { Category } from '@/lib/plan';

export function CategoryTag({ categories, id }: { categories: Category[]; id: number | null }) {
  return (
    <Tag label={categories.find((category) => category.id === id)?.name ?? '영역 없음'} color={categoryColor(categories, id)} />
  );
}

export function Tag({ label, color }: { label: string; color: string }) {
  return (
    <View style={styles.tagBox}>
      <Text numberOfLines={1} style={[styles.tag, { backgroundColor: color }]}>
        {label}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  tagBox: { width: 72, alignItems: 'flex-start' },
  tag: { borderRadius: 4, overflow: 'hidden', paddingHorizontal: 8, paddingVertical: 3, fontSize: 13, fontWeight: '600', color: colors.ink },
});

export const reportStyles = StyleSheet.create({
  report: { gap: 24 },
  step: { alignSelf: 'flex-start', backgroundColor: colors.fixed, paddingHorizontal: 8, paddingVertical: 2, fontSize: 13, fontWeight: '800', color: colors.ink },
  headline: { marginTop: 8, fontSize: 23, lineHeight: 34, fontWeight: '700', color: colors.ink },
  line: { minHeight: 48, flexDirection: 'row', alignItems: 'center', gap: 10, borderBottomWidth: 1, borderBottomColor: colors.line },
  lineText: { flex: 1, fontSize: 15, lineHeight: 21, color: colors.ink },
  value: { fontSize: 15, fontWeight: '700', color: colors.ink },
  sub: { width: 132, textAlign: 'right', fontSize: 13, color: colors.sub },
});
