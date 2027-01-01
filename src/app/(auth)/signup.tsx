import { router } from 'expo-router';
import { useState } from 'react';

import { Button } from '@/components/button';
import { CodeField, isCode } from '@/components/code-field';
import { ErrorText } from '@/components/error-text';
import { FormScreen } from '@/components/form-screen';
import { TermsAgreement, allAgreed, noTerms } from '@/components/terms-agreement';
import { TextField } from '@/components/text-field';
import { api } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { useSubmit } from '@/lib/use-submit';

export default function SignupScreen() {
  const { signIn } = useAuth();
  const { busy, error, submit } = useSubmit();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [terms, setTerms] = useState(noTerms);
  const [requestId, setRequestId] = useState<string | null>(null);
  const [code, setCode] = useState('');

  async function requestCode() {
    const sent = await api<{ requestId: string }>('POST', '/api/auth/signup', {
      email: email.trim(),
      password,
      agreedToTerms: allAgreed(terms),
    });
    setCode('');
    setRequestId(sent.requestId);
  }

  async function confirm() {
    const { token } = await api<{ token: string }>('POST', '/api/auth/signup/confirm', { requestId, code });
    await signIn(token);
  }

  if (requestId) {
    return (
      <FormScreen
        title="메일을 확인해 주세요"
        description={`${email.trim()}(으)로 확인 번호를 보냈어요. 10분 안에 입력해 주세요.`}
        onBack={() => setRequestId(null)}
        footer={
          <>
            <Button label="확인하고 시작하기" busy={busy} disabled={!isCode(code)} onPress={() => submit(confirm)} />
            <Button kind="plain" label="번호 다시 받기" disabled={busy} onPress={() => submit(requestCode)} />
          </>
        }>
        <CodeField value={code} onChange={setCode} />
        <ErrorText message={error} />
      </FormScreen>
    );
  }

  return (
    <FormScreen
      title="이메일로 가입"
      description="가입하면 확인 메일을 보내드려요."
      onBack={() => router.back()}
      footer={
        <Button
          label="가입하고 계속하기"
          busy={busy}
          disabled={!email.trim() || password.length < 8 || !allAgreed(terms)}
          onPress={() => submit(requestCode)}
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
        label="비밀번호"
        value={password}
        onChangeText={setPassword}
        placeholder="8자 이상"
        secureTextEntry
        autoComplete="new-password"
      />
      <TermsAgreement value={terms} onChange={setTerms} />
      <ErrorText message={error} />
    </FormScreen>
  );
}
