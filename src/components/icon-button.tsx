import { SymbolView, type SymbolViewProps } from 'expo-symbols';
import { Pressable, StyleSheet } from 'react-native';

import { colors } from '@/constants/theme';

type Props = { label: string; icon: SymbolViewProps['name']; onPress: () => void };

export function IconButton({ label, icon, onPress }: Props) {
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={label} onPress={onPress} style={styles.button}>
      <SymbolView name={icon} tintColor={colors.ink} size={22} />
    </Pressable>
  );
}

/** 이전과 다음 기간으로 옮기는 화살표. */
export function PeriodArrows({ unit, onMove }: { unit: string; onMove: (step: 1 | -1) => void }) {
  return (
    <>
      <IconButton
        label={`이전 ${unit}`}
        icon={{ ios: 'chevron.left', android: 'chevron_left', web: 'chevron_left' }}
        onPress={() => onMove(-1)}
      />
      <IconButton
        label={`다음 ${unit}`}
        icon={{ ios: 'chevron.right', android: 'chevron_right', web: 'chevron_right' }}
        onPress={() => onMove(1)}
      />
    </>
  );
}

const styles = StyleSheet.create({ button: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' } });
