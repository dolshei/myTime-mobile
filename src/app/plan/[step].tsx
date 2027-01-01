import { router, useLocalSearchParams } from 'expo-router';
import type { ReactNode } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { Button } from '@/components/button';
import { FormScreen } from '@/components/form-screen';
import { LoadState } from '@/components/load-state';
import { StepFixed } from '@/components/plan/step-fixed';
import { StepFree } from '@/components/plan/step-free';
import { StepPlace } from '@/components/plan/step-place';
import type { StepProps } from '@/components/plan/step-props';
import { StepTodos } from '@/components/plan/step-todos';
import { colors } from '@/constants/theme';
import { useAlertPermission } from '@/lib/alert-permission';
import { goBack } from '@/lib/navigation';
import { minutesFor, remaining, type Week } from '@/lib/plan';
import { plannerDateOf } from '@/lib/planner-day';
import { useMe, usePlan } from '@/lib/queries';
import { formatDuration, weekStartOf } from '@/lib/week';

type Step = {
  title: string;
  description: string;
  next: string;
  Body: (props: StepProps) => ReactNode;
  status?: (week: Week) => string | null;
};

const steps: Step[] = [
  {
    title: '머릿속 할 일 전부 꺼내기',
    description: '이번 주에 해야 할 일과 하고 싶은 일을 모두 적어요.',
    next: '다음: 고정 시간 표시',
    Body: StepTodos,
    status: ({ todos }) => {
      const minutes = todos.reduce((sum, todo) => sum + minutesFor(todo) * todo.targetCount, 0);
      return todos.length ? `할 일 ${todos.length}개 · 모두 하면 약 ${formatDuration(minutes)}` : null;
    },
  },
  {
    title: '고정 시간 표시하기',
    description: '출근, 수업, 약속처럼 이미 정해진 일정을 넣어요.',
    next: '다음: 가용 시간 찾기',
    Body: StepFixed,
  },
  {
    title: '자유로운 가용 시간 찾기',
    description: '고정 일정 사이의 빈 시간을 모두 찾았어요.',
    next: '다음: 중요한 일 배치',
    Body: StepFree,
  },
  {
    title: '중요한 일 먼저 챙기기',
    description: '별표한 일부터 빈 시간에 넣어요.',
    next: '계획 완성하기',
    Body: StepPlace,
    status: ({ todos }) => {
      const left = todos.filter((todo) => todo.important && remaining(todo) > 0).length;
      return left ? `중요한 일 ${left}개가 아직 남았어요. 넣거나 다음 주로 미뤄 보세요.` : null;
    },
  },
];

/** 주간 계획 STEP 1~4. week가 없으면 이번 주를 계획한다. */
export default function PlanScreen() {
  const params = useLocalSearchParams<{ step: string; week?: string }>();
  const me = useMe();
  const today = plannerDateOf(new Date());
  const start = params.week ?? (me.data && weekStartOf(today, me.data.weekStartDay));
  const { data, error, retry } = usePlan(start);
  const { permission, ask } = useAlertPermission();
  const number = Math.min(steps.length, Math.max(1, Number(params.step) || 1));
  const { title, description, next, Body, status } = steps[number - 1];

  if (!data || !start) {
    return <LoadState error={error} retry={retry} />;
  }
  const message = status?.(data.week);

  /** 알릴 계획이 생긴 이때 처음 한 번 알림을 허용할지 묻는다. */
  const finish = async () => {
    router.dismissTo({ pathname: '/week', params: { week: start } });
    if (permission === 'undetermined') {
      await ask();
    }
  };
  return (
    <FormScreen
      title={title}
      description={description}
      onBack={goBack}
      top={
        <View accessible accessibilityLabel={`4단계 중 ${number}단계`} style={styles.progress}>
          {steps.map((step, i) => (
            <View key={step.title} style={[styles.bar, i < number && styles.done]} />
          ))}
        </View>
      }
      footer={
        <>
          {message ? <Text style={styles.status}>{message}</Text> : null}
          <Button
            label={next}
            onPress={() => {
              if (number < steps.length) {
                router.push({ pathname: '/plan/[step]', params: { step: number + 1, week: start } });
              } else {
                void finish();
              }
            }}
          />
        </>
      }>
      <Body {...data} today={today} />
    </FormScreen>
  );
}

const styles = StyleSheet.create({
  progress: { flex: 1, flexDirection: 'row', gap: 6, paddingHorizontal: 12 },
  bar: { flex: 1, height: 4, borderRadius: 2, backgroundColor: colors.line },
  done: { backgroundColor: colors.ink },
  status: { textAlign: 'center', fontSize: 14, lineHeight: 20, color: colors.sub },
});
