import { StyleSheet, Text } from 'react-native';

import { colors } from '@/constants/theme';

export function ErrorText({ message }: { message: string | null }) {
  return message ? (
    <Text accessibilityRole="alert" accessibilityLiveRegion="polite" style={styles.text}>
      {message}
    </Text>
  ) : null;
}

const styles = StyleSheet.create({
  text: { fontSize: 14, lineHeight: 20, color: colors.freeText },
});
