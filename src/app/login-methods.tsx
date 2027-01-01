import { useQueryClient } from '@tanstack/react-query';
import { router } from 'expo-router';
import { useState } from 'react';
import { Platform, StyleSheet, Text, View } from 'react-native';

import { Button } from '@/components/button';
import { CodeField, isCode } from '@/components/code-field';
import { ErrorText } from '@/components/error-text';
import { FormScreen } from '@/components/form-screen';
import { TextField } from '@/components/text-field';
import { colors, spacing } from '@/constants/theme';
import { ApiError, api, errorMessage, type Provider } from '@/lib/api';
import { useMe } from '@/lib/queries';
import { providerNames, signInWithApple, signInWithGoogle } from '@/lib/social';
import { useSubmit } from '@/lib/use-submit';

const ALL: Provider[] = ['GOOGLE', 'APPLE', 'EMAIL'];
const pathOf = (provider: Provider) => `/api/me/identities/${provider.toLowerCase()}`;
const usable = (provider: Provider) => provider !== 'APPLE' || Platform.OS === 'ios';

type Step = { name: 'list' } | { name: 'email' } | { name: 'code'; requestId: string } | { name: 'unlink'; provider: Provider };

export default function LoginMethodsScreen() {
  const queryClient = useQueryClient();
  const me = useMe();
  const { busy, error, submit } = useSubmit();
  const [step, setStep] = useState<Step>({ name: 'list' });
  /** 본인 확인을 마치면 이어서 할 일. */
  const [waiting, setWaiting] = useState<(() => Promise<void>) | null>(null);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [currentPassword, setCurrentPassword] = useState('');
  const [code, setCode] = useState('');

  const linked = me.data?.providers ?? [];

  /** 로그인한 지 오래됐으면 서버가 VERIFY_REQUIRED로 답하고, 이때만 본인 확인을 보여준다. */
  async function change(action: () => Promise<void>) {
    try {
      await action();
    } catch (e) {
      if (!(e instanceof ApiError && e.code === 'VERIFY_REQUIRED')) {
        throw e;
      }
      setCurrentPassword('');
      setWaiting(() => action);
    }
  }

  async function finish() {
    setStep({ name: 'list' });
    setEmail('');
    setPassword('');
    await queryClient.invalidateQueries({ queryKey: ['me'] });
  }

  async function idTokenOf(provider: Provider) {
    const credential = await (provider === 'APPLE' ? signInWithApple() : signInWithGoogle());
    return credential?.idToken;
  }

  async function link(provider: Provider) {
    if (provider === 'EMAIL') {
      setStep({ name: 'email' });
      return;
    }
    const idToken = await idTokenOf(provider);
    if (idToken) {
      await change(async () => {
        await api('POST', pathOf(provider), { idToken });
        await finish();
      });
    }
  }

  async function requestCode() {
    const { requestId } = await api<{ requestId: string }>('POST', pathOf('EMAIL'), { email: email.trim(), password });
    setCode('');
    setStep({ name: 'code', requestId });
  }

  async function unlink(provider: Provider) {
    await api('DELETE', pathOf(provider));
    await finish();
  }

  async function verify(provider: Provider) {
    const proof = provider === 'EMAIL' ? { password: currentPassword } : { idToken: await idTokenOf(provider) };
    if (provider !== 'EMAIL' && !proof.idToken) {
      return;
    }
    await api('POST', `${pathOf(provider)}/verify`, proof);
    const next = waiting;
    setWaiting(null);
    await next?.();
  }

  if (waiting) {
    return (
      <FormScreen
        title="본인을 확인해 주세요"
        description="로그인한 지 시간이 지나 한 번 더 확인해요."
        onBack={() => setWaiting(null)}
        footer={linked.filter(usable).map((provider) => (
          <Button
            key={provider}
            kind={provider === 'EMAIL' ? 'primary' : 'secondary'}
            label={provider === 'EMAIL' ? '비밀번호로 확인' : `${providerNames[provider]}로 확인`}
            busy={busy}
            disabled={provider === 'EMAIL' && !currentPassword}
            onPress={() => submit(() => verify(provider))}
          />
        ))}>
        {linked.includes('EMAIL') ? (
          <TextField
            label="지금 쓰는 비밀번호"
            value={currentPassword}
            onChangeText={setCurrentPassword}
            secureTextEntry
            autoComplete="current-password"
          />
        ) : null}
        <ErrorText message={error} />
      </FormScreen>
    );
  }

  if (step.name === 'email') {
    return (
      <FormScreen
        title="이메일 연결"
        description="앞으로 이 이메일과 비밀번호로도 로그인할 수 있어요."
        onBack={() => setStep({ name: 'list' })}
        footer={
          <Button
            label="확인 번호 받기"
            busy={busy}
            disabled={!email.trim() || password.length < 8}
            onPress={() => submit(() => change(requestCode))}
          />
        }>
        <TextField
          label="이메일"
          value={email}
          onChangeText={setEmail}
          placeholder="name@example.com"
          keyboardType="email-address"
          autoComplete="email"
        />
        <TextField
          label="새 비밀번호"
          value={password}
          onChangeText={setPassword}
          placeholder="8자 이상"
          secureTextEntry
          autoComplete="new-password"
        />
        <ErrorText message={error} />
      </FormScreen>
    );
  }

  if (step.name === 'code') {
    const { requestId } = step;
    return (
      <FormScreen
        title="메일을 확인해 주세요"
        description={`${email.trim()}(으)로 확인 번호를 보냈어요. 10분 안에 입력해 주세요.`}
        onBack={() => setStep({ name: 'email' })}
        footer={
          <>
            <Button
              label="연결하기"
              busy={busy}
              disabled={!isCode(code)}
              onPress={() =>
                submit(async () => {
                  await api('POST', `${pathOf('EMAIL')}/confirm`, { requestId, code });
                  await finish();
                })
              }
            />
            <Button kind="plain" label="번호 다시 받기" disabled={busy} onPress={() => submit(() => change(requestCode))} />
          </>
        }>
        <CodeField value={code} onChange={setCode} />
        <ErrorText message={error} />
      </FormScreen>
    );
  }

  if (step.name === 'unlink') {
    const { provider } = step;
    const name = providerNames[provider];
    return (
      <FormScreen
        title={`${name} 연결을 해제할까요?`}
        description={`앞으로 ${name}로 로그인할 수 없어요. 계획과 기록은 그대로 남아요.`}
        onBack={() => setStep({ name: 'list' })}
        footer={
          <>
            <Button label="연결 해제하기" busy={busy} onPress={() => submit(() => change(() => unlink(provider)))} />
            <Button kind="secondary" label="그대로 두기" disabled={busy} onPress={() => setStep({ name: 'list' })} />
          </>
        }>
        <ErrorText message={error} />
      </FormScreen>
    );
  }

  return (
    <FormScreen
      title="로그인 방법"
      description="여러 방법을 연결하면 어느 쪽으로 로그인해도 같은 계정이 열려요."
      onBack={() => router.back()}>
      {me.data ? (
        <View>
          {ALL.filter((provider) => linked.includes(provider) || usable(provider)).map((provider) => (
            <View key={provider} style={styles.row}>
              <View style={styles.text}>
                <Text style={styles.name}>{providerNames[provider]}</Text>
                <Text style={styles.state}>{linked.includes(provider) ? '연결됨' : '연결 안 됨'}</Text>
              </View>
              {!linked.includes(provider) ? (
                <Button
                  kind="secondary"
                  label={`${providerNames[provider]} 연결`}
                  disabled={busy}
                  onPress={() => submit(() => link(provider))}
                />
              ) : linked.length > 1 ? (
                <Button
                  kind="plain"
                  label={`${providerNames[provider]} 해제`}
                  disabled={busy}
                  onPress={() => submit(async () => setStep({ name: 'unlink', provider }))}
                />
              ) : null}
            </View>
          ))}
        </View>
      ) : null}
      <ErrorText message={error ?? (me.error ? errorMessage(me.error) : null)} />
    </FormScreen>
  );
}

const styles = StyleSheet.create({
  row: {
    minHeight: 72,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.md,
    borderBottomWidth: 1,
    borderBottomColor: colors.line,
  },
  text: { flex: 1, gap: 2 },
  name: { fontSize: 16, fontWeight: '600', color: colors.ink },
  state: { fontSize: 14, color: colors.sub },
});
