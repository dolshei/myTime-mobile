import { router } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { AlertSettings } from '@/components/alert-settings';
import { Button } from '@/components/button';
import { ErrorText } from '@/components/error-text';
import { FormScreen } from '@/components/form-screen';
import { colors, spacing } from '@/constants/theme';
import { errorMessage } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { useMe } from '@/lib/queries';
import { providerNames } from '@/lib/social';
import { useSubmit } from '@/lib/use-submit';

export default function SettingsScreen() {
  const { signOut, withdraw } = useAuth();
  const { busy, error, submit } = useSubmit();
  const [withdrawing, setWithdrawing] = useState(false);
  const me = useMe();

  if (withdrawing) {
    return (
      <FormScreen
        title="정말 탈퇴할까요?"
        description="할 일, 계획, 기록, 회고가 모두 지워지고 되돌릴 수 없어요."
        onBack={() => setWithdrawing(false)}
        footer={
          <>
            <Button label="모두 지우고 탈퇴하기" busy={busy} onPress={() => submit(withdraw)} />
            <Button kind="secondary" label="계속 사용하기" disabled={busy} onPress={() => setWithdrawing(false)} />
          </>
        }>
        <ErrorText message={error} />
      </FormScreen>
    );
  }

  return (
    <FormScreen
      title="설정"
      onBack={() => router.back()}
      footer={
        <>
          <Button kind="secondary" label="로그아웃" busy={busy} onPress={() => submit(signOut)} />
          <Button kind="plain" label="회원 탈퇴" disabled={busy} onPress={() => setWithdrawing(true)} />
        </>
      }>
      {me.data ? (
        <View>
          <Row label="이름" value={me.data.name} />
          <Row label="이메일" value={me.data.email ?? '없음'} />
          <Row label="로그인 방식" value={me.data.providers.map((provider) => providerNames[provider]).join(', ')} />
        </View>
      ) : null}
      {me.data ? <AlertSettings me={me.data} /> : null}
      <Button kind="secondary" label="로그인 방법 바꾸기" onPress={() => router.push('/login-methods')} />
      <Button kind="secondary" label="Google 캘린더 일정 가져오기" onPress={() => router.push('/calendar')} />
      <Button kind="secondary" label="수면 시간, 시작 요일, 영역 바꾸기" onPress={() => router.push('/setup')} />
      <ErrorText message={me.error ? errorMessage(me.error) : null} />
    </FormScreen>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.row}>
      <Text style={styles.label}>{label}</Text>
      <Text style={styles.value}>{value}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    minHeight: 48,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.md,
    borderBottomWidth: 1,
    borderBottomColor: colors.line,
  },
  label: { fontSize: 15, color: colors.sub },
  value: { flexShrink: 1, fontSize: 15, fontWeight: '500', color: colors.ink },
});
