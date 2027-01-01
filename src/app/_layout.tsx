import { focusManager, QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { Stack } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useState } from 'react';
import { AppState, Platform } from 'react-native';
import { KeyboardProvider } from 'react-native-keyboard-controller';

SplashScreen.preventAutoHideAsync();

export default function RootLayout() {
  // 데이터가 휴대폰에 있으므로 인터넷이 끊겨도 읽는다.
  const [queryClient] = useState(() => new QueryClient({ defaultOptions: { queries: { networkMode: 'always' } } }));
  useEffect(() => SplashScreen.hide(), []);
  // 휴대폰 설정을 바꾸고 돌아오면 알림 허용 상태를 다시 확인한다. 웹은 라이브러리가 스스로 한다.
  useEffect(() => {
    if (Platform.OS === 'web') {
      return;
    }
    const subscription = AppState.addEventListener('change', (state) => focusManager.setFocused(state === 'active'));
    return () => subscription.remove();
  }, []);
  return (
    <QueryClientProvider client={queryClient}>
      <KeyboardProvider>
        <StatusBar style="dark" />
        <Stack screenOptions={{ headerShown: false }}>
          <Stack.Screen name="(tabs)" />
          <Stack.Screen name="settings" />
          <Stack.Screen name="backup" />
          <Stack.Screen name="setup" />
          <Stack.Screen name="plan/[step]" />
          <Stack.Screen name="todo" options={{ presentation: 'modal' }} />
          <Stack.Screen name="fixed" options={{ presentation: 'modal' }} />
          <Stack.Screen name="calendar" options={{ presentation: 'modal' }} />
          <Stack.Screen name="record" options={{ presentation: 'modal' }} />
          <Stack.Screen name="block" options={{ presentation: 'modal' }} />
        </Stack>
      </KeyboardProvider>
    </QueryClientProvider>
  );
}
