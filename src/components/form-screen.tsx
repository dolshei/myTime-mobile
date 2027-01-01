import { SymbolView } from 'expo-symbols';
import { useState, type ReactNode } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { KeyboardAvoidingView, useWindowDimensions } from 'react-native-keyboard-controller';
import { SafeAreaView } from 'react-native-safe-area-context';

import { colors, spacing } from '@/constants/theme';

type Props = {
  title: string;
  description?: string;
  onBack?: () => void;
  top?: ReactNode;
  children?: ReactNode;
  footer?: ReactNode;
};

/** 이전 버튼과 아래쪽 고정 버튼이 있는 입력 화면. */
export function FormScreen({ title, description, onBack, top, children, footer }: Props) {
  const window = useWindowDimensions();
  const [height, setHeight] = useState(window.height);
  return (
    <SafeAreaView style={styles.safe} onLayout={({ nativeEvent }) => setHeight(nativeEvent.layout.height)}>
      <KeyboardAvoidingView
        style={styles.fill}
        behavior="padding"
        // iOS의 모달은 화면 위쪽에 틈을 두고 뜨므로, 그만큼 더해야 아래 버튼이 키보드에 가려지지 않는다.
        keyboardVerticalOffset={window.height - height}>
        <View style={styles.bar}>
          {onBack ? (
            <Pressable accessibilityRole="button" accessibilityLabel="이전" onPress={onBack} style={styles.back}>
              <SymbolView
                name={{ ios: 'chevron.left', android: 'arrow_back_ios_new', web: 'arrow_back_ios_new' }}
                tintColor={colors.ink}
                size={22}
              />
            </Pressable>
          ) : null}
          {top}
        </View>
        <ScrollView contentContainerStyle={styles.body} keyboardShouldPersistTaps="handled">
          <View style={styles.heading}>
            <Text accessibilityRole="header" style={styles.title}>
              {title}
            </Text>
            {description ? <Text style={styles.description}>{description}</Text> : null}
          </View>
          {children}
        </ScrollView>
        <View style={styles.footer}>{footer}</View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.paper },
  fill: { flex: 1 },
  bar: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: spacing.sm, paddingTop: spacing.sm },
  back: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  body: { paddingHorizontal: 24, paddingTop: spacing.sm, paddingBottom: spacing.lg, gap: 18 },
  heading: { gap: 6 },
  title: { fontSize: 26, lineHeight: 35, fontWeight: '700', color: colors.ink },
  description: { fontSize: 14, lineHeight: 21, color: colors.sub },
  footer: { paddingHorizontal: 24, paddingTop: 14, paddingBottom: spacing.lg, gap: spacing.sm },
});
