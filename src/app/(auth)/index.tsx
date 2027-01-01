import * as AppleAuthentication from 'expo-apple-authentication';
import { Link, router } from 'expo-router';
import { useState } from 'react';
import { Platform, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Button } from '@/components/button';
import { ErrorText } from '@/components/error-text';
import { FormScreen } from '@/components/form-screen';
import { TermsAgreement, allAgreed, noTerms } from '@/components/terms-agreement';
import { colors, defaultCategories, radius, spacing } from '@/constants/theme';
import { ApiError, api } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { signInWithApple, signInWithGoogle, type SocialCredential } from '@/lib/social';
import { useSubmit } from '@/lib/use-submit';

export default function WelcomeScreen() {
  const { signIn } = useAuth();
  const { busy, error, submit } = useSubmit();
  const [newcomer, setNewcomer] = useState<SocialCredential | null>(null);
  const [terms, setTerms] = useState(noTerms);

  async function send(credential: SocialCredential, agreedToTerms: boolean) {
    const { provider, idToken, name } = credential;
    const { token } = await api<{ token: string }>('POST', `/api/auth/${provider}`, { idToken, name, agreedToTerms });
    await signIn(token);
  }

  /** 처음 가입하는 계정이면 서버가 TERMS_REQUIRED로 답하고, 이때만 약관 동의를 보여준다. */
  async function start(getCredential: () => Promise<SocialCredential | null>) {
    const credential = await getCredential();
    if (!credential) {
      return;
    }
    try {
      await send(credential, false);
    } catch (e) {
      if (!(e instanceof ApiError && e.code === 'TERMS_REQUIRED')) {
        throw e;
      }
      setTerms(noTerms);
      setNewcomer(credential);
    }
  }

  if (newcomer) {
    return (
      <FormScreen
        title={'약관에 동의하면\n바로 시작할 수 있어요'}
        description="처음 가입할 때만 보여요."
        onBack={() => setNewcomer(null)}
        footer={
          <Button
            label="동의하고 계속하기"
            busy={busy}
            disabled={!allAgreed(terms)}
            onPress={() => submit(() => send(newcomer, true))}
          />
        }>
        <TermsAgreement value={terms} onChange={setTerms} />
        <ErrorText message={error} />
      </FormScreen>
    );
  }

  return (
    <SafeAreaView style={styles.safe}>
      <View style={styles.intro}>
        <View>
          <Text style={styles.brand}>MyTime</Text>
          <Text accessibilityRole="header" style={styles.title}>
            내 시간이 <Text style={styles.highlight}>어디서 새는지</Text>
            {'\n'}한눈에 보세요
          </Text>
        </View>
        <Preview />
      </View>
      <View style={styles.actions}>
        <ErrorText message={error} />
        <Button kind="secondary" label="Google로 계속하기" busy={busy} onPress={() => submit(() => start(signInWithGoogle))} />
        {Platform.OS === 'ios' ? (
          <AppleAuthentication.AppleAuthenticationButton
            buttonType={AppleAuthentication.AppleAuthenticationButtonType.CONTINUE}
            buttonStyle={AppleAuthentication.AppleAuthenticationButtonStyle.BLACK}
            cornerRadius={radius.button}
            style={styles.apple}
            onPress={() => submit(() => start(signInWithApple))}
          />
        ) : null}
        <Button kind="secondary" label="이메일로 계속하기" disabled={busy} onPress={() => router.push('/signup')} />
        <Text style={styles.member}>
          이미 회원이신가요?{' '}
          <Link href="/login" style={styles.link}>
            로그인
          </Link>
        </Text>
      </View>
    </SafeAreaView>
  );
}

const [health, study] = defaultCategories;
const preview = [
  { hour: '7시', plan: ['저녁', colors.fixed], actual: ['저녁', colors.fixed] },
  { hour: '8시', plan: ['AI 강의', study.color], actual: ['유튜브', colors.free] },
  { hour: '9시', plan: ['스트레칭', health.color], actual: ['AI 강의', study.color] },
] as const;

function Preview() {
  return (
    <View accessible accessibilityRole="image" accessibilityLabel="계획과 실제를 나란히 비교한 저녁 시간표" style={styles.preview}>
      <View style={styles.previewRow}>
        <Text style={[styles.cell, styles.muted]}>PLAN</Text>
        <Text style={styles.hour} />
        <Text style={[styles.cell, styles.muted]}>DO</Text>
      </View>
      {preview.map(({ hour, plan, actual }) => (
        <View key={hour} style={styles.previewRow}>
          <Text style={[styles.cell, { backgroundColor: plan[1] }]}>{plan[0]}</Text>
          <Text style={styles.hour}>{hour}</Text>
          <Text style={[styles.cell, { backgroundColor: actual[1] }]}>{actual[0]}</Text>
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.paper, paddingHorizontal: 24 },
  intro: { flex: 1, justifyContent: 'center', gap: spacing.xl },
  brand: { fontSize: 17, fontWeight: '700', color: colors.ink, marginBottom: 14 },
  title: { fontSize: 28, lineHeight: 38, fontWeight: '700', color: colors.ink },
  highlight: { backgroundColor: colors.free },
  preview: { gap: 5 },
  previewRow: { flexDirection: 'row', gap: 6 },
  cell: { flex: 1, fontSize: 13, fontWeight: '500', color: colors.ink, paddingVertical: 7, paddingHorizontal: 10 },
  hour: { width: 40, fontSize: 13, color: colors.sub, textAlign: 'center', paddingVertical: 7 },
  muted: { color: colors.sub, paddingHorizontal: 0, paddingVertical: 0 },
  actions: { gap: 10, paddingBottom: spacing.lg },
  apple: { height: 52 },
  member: { marginTop: spacing.sm, textAlign: 'center', fontSize: 14, color: colors.sub },
  link: { fontWeight: '600', color: colors.ink, textDecorationLine: 'underline' },
});
