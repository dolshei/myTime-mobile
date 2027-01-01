import { useQueryClient } from '@tanstack/react-query';
import { router } from 'expo-router';
import { useState } from 'react';

import { AlertSettings } from '@/components/alert-settings';
import { Button } from '@/components/button';
import { ErrorText } from '@/components/error-text';
import { FormScreen } from '@/components/form-screen';
import { LoadState } from '@/components/load-state';
import { Section } from '@/components/section';
import { store } from '@/data/store';
import { disconnectCalendar } from '@/lib/google-account';
import { goBack } from '@/lib/navigation';
import { scheduleAlerts } from '@/lib/notifications';
import { useMe } from '@/lib/queries';
import { useSubmit } from '@/lib/use-submit';

export default function SettingsScreen() {
  const queryClient = useQueryClient();
  const { busy, error, submit } = useSubmit();
  const [erasing, setErasing] = useState(false);
  const me = useMe();
  if (!me.data) {
    return <LoadState error={me.error} retry={me.refetch} />;
  }

  const erase = () =>
    submit(async () => {
      store().eraseAll();
      await Promise.allSettled([scheduleAlerts([]), disconnectCalendar()]);
      if (router.canDismiss()) {
        router.dismissAll();
      }
      router.replace('/setup');
      queryClient.clear();
    });

  if (erasing) {
    return (
      <FormScreen
        title="모든 데이터를 지울까요?"
        description="할 일, 계획, 기록, 회고가 이 휴대폰에서 모두 지워지고 되돌릴 수 없어요. 이미 만든 백업 파일은 지워지지 않아요."
        onBack={() => setErasing(false)}
        footer={
          <>
            <ErrorText message={error} />
            <Button label="모두 지우기" busy={busy} onPress={erase} />
            <Button kind="secondary" label="계속 사용하기" disabled={busy} onPress={() => setErasing(false)} />
          </>
        }
      />
    );
  }

  return (
    <FormScreen title="설정" onBack={goBack} footer={<Button kind="plain" label="모든 데이터 지우기" onPress={() => setErasing(true)} />}>
      <Section title="데이터" hint="계획과 기록은 이 휴대폰에만 저장돼요.">
        <Button kind="secondary" label="백업과 복원" onPress={() => router.push('/backup')} />
      </Section>
      <AlertSettings me={me.data} />
      <Button kind="secondary" label="Google 캘린더 일정 가져오기" onPress={() => router.push('/calendar')} />
      <Button kind="secondary" label="수면 시간, 시작 요일, 영역 바꾸기" onPress={() => router.push('/setup')} />
    </FormScreen>
  );
}
