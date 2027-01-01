import { useQueryClient } from '@tanstack/react-query';
import { router } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, Text } from 'react-native';

import { Button } from '@/components/button';
import { CategoryEditor } from '@/components/category-editor';
import { Choices } from '@/components/choice';
import { ErrorText } from '@/components/error-text';
import { FormScreen } from '@/components/form-screen';
import { LoadState } from '@/components/load-state';
import { Section } from '@/components/section';
import { TimeRangePicker } from '@/components/time-range-picker';
import { colors, radius } from '@/constants/theme';
import { store } from '@/data/store';
import { goBack } from '@/lib/navigation';
import type { Category, Me } from '@/lib/plan';
import { useCategories, useMe, useRefreshPlan } from '@/lib/queries';
import { useSubmit } from '@/lib/use-submit';
import { DAY_NAMES } from '@/lib/week';

/** 처음 한 번은 앱을 처음 열 때, 그 뒤로는 설정에서 연다. */
export default function SetupScreen() {
  const me = useMe();
  const categories = useCategories();
  if (!me.data || !categories.data) {
    const failed = [me, categories].filter((query) => query.error);
    return <LoadState error={failed[0]?.error} retry={() => failed.forEach((query) => query.refetch())} />;
  }
  return <SetupForm me={me.data} categories={categories.data} />;
}

function SetupForm({ me, categories }: { me: Me; categories: Category[] }) {
  const queryClient = useQueryClient();
  const refreshPlan = useRefreshPlan();
  const { busy, error, submit } = useSubmit();
  // 저장하면 me.onboarded가 바뀌므로 처음 열었을 때의 상태를 기억한다.
  const [first] = useState(!me.onboarded);
  const [sleep, setSleep] = useState({ start: me.sleepStartMinute, end: me.sleepEndMinute });
  const [weekStartDay, setWeekStartDay] = useState(me.weekStartDay);

  async function save(values: { sleep: typeof sleep; weekStartDay: number }) {
    store().changeSettings({
      sleepStartMinute: values.sleep.start,
      sleepEndMinute: values.sleep.end,
      weekStartDay: values.weekStartDay,
    });
    queryClient.setQueryData(['me'], store().me());
    await refreshPlan();
  }

  const same = sleep.start === sleep.end;
  return (
    <FormScreen
      title={first ? '나에게 맞게 설정하기' : '시간과 영역'}
      description={first ? '나중에 설정에서 바꿀 수 있어요.' : undefined}
      onBack={first ? undefined : goBack}
      footer={
        <>
          <ErrorText message={same ? '취침 시각과 기상 시각을 다르게 맞춰 주세요.' : error} />
          <Button
            label={first ? '이번 주 계획 시작하기' : '저장'}
            busy={busy}
            disabled={same}
            onPress={() =>
              submit(async () => {
                await save({ sleep, weekStartDay });
                if (first) {
                  // 탭 화면을 먼저 깔아 두어야 계획을 완성한 뒤 계획 단계들이 남지 않는다.
                  router.replace('/');
                  router.push('/plan/1');
                } else {
                  goBack();
                }
              })
            }
          />
          {first ? (
            <>
              <Button kind="secondary" label="백업 파일에서 복원하기" disabled={busy} onPress={() => router.push('/backup')} />
              <Button
                kind="plain"
                label="기본값으로 건너뛰기"
                disabled={busy}
                onPress={() =>
                  submit(async () => {
                    await save({ sleep: { start: me.sleepStartMinute, end: me.sleepEndMinute }, weekStartDay: me.weekStartDay });
                    router.replace('/');
                  })
                }
              />
            </>
          ) : null}
        </>
      }>
      <Section title="보통 언제 주무시나요?">
        <TimeRangePicker kind="sleep" value={sleep} onChange={setSleep} />
      </Section>
      <Section title="한 주를 무슨 요일에 시작할까요?">
        <Choices
          fill
          options={DAY_NAMES.map((label, i) => ({ value: i + 1, label }))}
          selected={(day) => day === weekStartDay}
          onPress={setWeekStartDay}
        />
      </Section>
      <Section title="어떤 영역을 관리할까요?" hint="영역을 누르면 이름과 색을 바꿀 수 있어요.">
        <CategoryEditor categories={categories} />
      </Section>
      <Text style={styles.note}>하루는 새벽 3시에 시작해요. 자정을 넘긴 일도 그날의 기록에 남습니다.</Text>
    </FormScreen>
  );
}

const styles = StyleSheet.create({
  note: { backgroundColor: colors.ground, borderRadius: radius.control, padding: 14, fontSize: 14, lineHeight: 21, color: colors.ink },
});
