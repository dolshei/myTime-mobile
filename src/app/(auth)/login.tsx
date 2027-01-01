import { router } from 'expo-router';
import { useState } from 'react';

import { Button } from '@/components/button';
import { ErrorText } from '@/components/error-text';
import { FormScreen } from '@/components/form-screen';
import { TextField } from '@/components/text-field';
import { api } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { useSubmit } from '@/lib/use-submit';

export default function LoginScreen() {
  const { signIn } = useAuth();
  const { busy, error, submit } = useSubmit();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');

  async function login() {
    const { token } = await api<{ token: string }>('POST', '/api/auth/login', { email: email.trim(), password });
    await signIn(token);
  }

  return (
    <FormScreen
      title="이메일로 로그인"
      description="Google이나 Apple로 가입했다면 이전 화면에서 같은 버튼을 눌러 주세요."
      onBack={() => router.back()}
      footer={
        <>
          <Button label="로그인" busy={busy} disabled={!email.trim() || !password} onPress={() => submit(login)} />
          <Button kind="plain" label="비밀번호를 잊었어요" disabled={busy} onPress={() => router.push('/reset-password')} />
        </>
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
        label="비밀번호"
        value={password}
        onChangeText={setPassword}
        secureTextEntry
        autoComplete="current-password"
      />
      <ErrorText message={error} />
    </FormScreen>
  );
}
