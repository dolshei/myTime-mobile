import { StyleSheet, Text, View } from 'react-native';

import { colors, radius, spacing } from '@/constants/theme';

export function EmptyState({ title, description }: { title: string; description: string }) {
  return (
    <View style={styles.box}>
      <Text style={styles.title}>{title}</Text>
      <Text style={styles.description}>{description}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  box: {
    backgroundColor: colors.ground,
    borderRadius: radius.button,
    padding: spacing.lg,
    gap: spacing.xs,
  },
  title: { fontSize: 16, fontWeight: '600', color: colors.ink },
  description: { fontSize: 14, lineHeight: 21, color: colors.sub },
});
