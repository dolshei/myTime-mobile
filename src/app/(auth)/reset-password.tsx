import { router } from 'expo-router';
import { useState } from 'react';

import { Button } from '@/components/button';
import { CodeField, isCode } from '@/components/code-field';
import { ErrorText } from '@/components/error-text';
import { FormScreen } from '@/components/form-screen';
import { TextField } from '@/components/text-field';
import { api } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { useSubmit } from '@/lib/use-submit';

export default function ResetPasswordScreen() {
  const { signIn } = useAuth();
  const { busy, error, submit } = useSubmit();
  const [email, setEmail] = useState('');
  const [requestId, setRequestId] = useState<string | null>(null);
  const [code, setCode] = useState('');
  const [newPassword, setNewPassword] = useState('');

  async function requestCode() {
    const sent = await api<{ requestId: string }>('POST', '/api/auth/password-reset', { email: email.trim() });
    setCode('');
    setRequestId(sent.requestId);
  }

  async function confirm() {
    const body = { requestId, code, newPassword };
    const { token } = await api<{ token: string }>('POST', '/api/auth/password-reset/confirm', body);
    await signIn(token);
  }

  if (requestId) {
    return (
      <FormScreen
        title="새 비밀번호 정하기"
        description={`${email.trim()}(으)로 가입했다면 확인 번호가 도착해요. 비밀번호를 바꾸면 다른 기기에서는 로그아웃돼요.`}
        onBack={() => setRequestId(null)}
        footer={
          <>
            <Button
              label="비밀번호 바꾸기"
              busy={busy}
              disabled={!isCode(code) || newPassword.length < 8}
              onPress={() => submit(confirm)}
            />
            <Button kind="plain" label="번호 다시 받기" disabled={busy} onPress={() => submit(requestCode)} />
          </>
        }>
        <CodeField value={code} onChange={setCode} />
        <TextField
          label="새 비밀번호"
          value={newPassword}
          onChangeText={setNewPassword}
          placeholder="8자 이상"
          secureTextEntry
          autoComplete="new-password"
        />
        <ErrorText message={error} />
      </FormScreen>
    );
  }

  return (
    <FormScreen
      title="비밀번호 재설정"
      description="가입한 이메일로 확인 번호를 보내드려요."
      onBack={() => router.back()}
      footer={<Button label="확인 번호 받기" busy={busy} disabled={!email.trim()} onPress={() => submit(requestCode)} />}>
      <TextField
        label="이메일"
        value={email}
        onChangeText={setEmail}
        placeholder="name@example.com"
        keyboardType="email-address"
        autoComplete="email"
      />
      <ErrorText message={error} />
    </FormScreen>
  );
}
