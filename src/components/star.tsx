import { Pressable, StyleSheet, Text } from 'react-native';

import { colors } from '@/constants/theme';

type Props = { title: string; on: boolean; onPress: () => void; disabled?: boolean };

export function Star({ title, on, onPress, disabled }: Props) {
  return (
    <Pressable
      accessibilityRole="checkbox"
      accessibilityLabel={`${title} 중요 표시`}
      accessibilityState={{ checked: on }}
      aria-checked={on}
      disabled={disabled}
      onPress={onPress}
      style={styles.button}>
      <Text style={[styles.star, on && styles.on]}>{on ? '★' : '☆'}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  star: { width: 26, lineHeight: 26, borderRadius: 4, textAlign: 'center', fontSize: 18, color: colors.sub, overflow: 'hidden' },
  on: { backgroundColor: colors.fixed, color: colors.ink },
});
