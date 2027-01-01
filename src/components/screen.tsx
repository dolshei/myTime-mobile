import type { ReactNode } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { KeyboardAwareScrollView } from 'react-native-keyboard-controller';
import { SafeAreaView } from 'react-native-safe-area-context';

import { colors, spacing } from '@/constants/theme';

type Props = { title: string; eyebrow?: string; action?: ReactNode; children?: ReactNode };

/** 입력칸 아래에 나타나는 저장 버튼까지 키보드 위로 보이게 하는 높이. */
const BELOW_INPUT = 96;

export function Screen({ title, eyebrow, action, children }: Props) {
  return (
    <SafeAreaView style={styles.safe} edges={['top', 'left', 'right']}>
      <View style={styles.header}>
        <View style={styles.heading}>
          {eyebrow ? <Text style={styles.eyebrow}>{eyebrow}</Text> : null}
          <Text accessibilityRole="header" style={styles.title}>
            {title}
          </Text>
        </View>
        {action}
      </View>
      <KeyboardAwareScrollView
        bottomOffset={BELOW_INPUT}
        contentContainerStyle={styles.body}
        keyboardShouldPersistTaps="handled">
        {children}
      </KeyboardAwareScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.paper },
  header: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: spacing.lg, paddingTop: spacing.lg, paddingBottom: spacing.md },
  heading: { flex: 1 },
  eyebrow: { fontSize: 13, color: colors.sub },
  title: { fontSize: 24, lineHeight: 32, fontWeight: '700', color: colors.ink },
  body: { paddingHorizontal: spacing.lg, paddingBottom: spacing.xl, gap: spacing.md },
});
