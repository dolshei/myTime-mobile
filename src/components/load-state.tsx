import { ActivityIndicator, StyleSheet, View } from 'react-native';

import { Button } from '@/components/button';
import { ErrorText } from '@/components/error-text';
import { colors, spacing } from '@/constants/theme';
import { errorMessage } from '@/lib/app-error';

/** 데이터를 불러오는 중이거나 실패했을 때 화면 대신 보여준다. */
export function LoadState({ error, retry }: { error: unknown; retry: () => void }) {
  return (
    <View style={styles.box}>
      {error ? (
        <>
          <ErrorText message={errorMessage(error)} />
          <Button kind="secondary" label="다시 시도" onPress={retry} />
        </>
      ) : (
        <ActivityIndicator accessibilityLabel="불러오는 중" color={colors.ink} />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  box: { flex: 1, justifyContent: 'center', padding: spacing.lg, gap: spacing.md, backgroundColor: colors.paper },
});
