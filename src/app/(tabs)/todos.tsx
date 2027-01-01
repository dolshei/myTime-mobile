import { router } from 'expo-router';
import { StyleSheet, Text } from 'react-native';

import { Button } from '@/components/button';
import { EmptyState } from '@/components/empty-state';
import { ErrorText } from '@/components/error-text';
import { LoadState } from '@/components/load-state';
import { Screen } from '@/components/screen';
import { TodoList } from '@/components/todo-list';
import { colors } from '@/constants/theme';
import { plannerDateOf } from '@/lib/planner-day';
import { useMe, usePlan } from '@/lib/queries';
import { useSubmit } from '@/lib/use-submit';
import { weekStartOf } from '@/lib/week';

export default function TodosScreen() {
  const { busy, error: submitError, submit } = useSubmit();
  const me = useMe();
  const start = me.data && weekStartOf(plannerDateOf(new Date()), me.data.weekStartDay);
  const { data, error, retry } = usePlan(start);
  if (!data || !start) {
    return <LoadState error={error} retry={retry} />;
  }
  const { todos } = data.week;
  const total = todos.reduce((sum, todo) => sum + todo.targetCount, 0);
  const placed = todos.reduce((sum, todo) => sum + todo.placedCount, 0);

  return (
    <Screen
      eyebrow="이번 주"
      title="할 일"
      action={<Button label="+ 추가" onPress={() => router.push({ pathname: '/todo', params: { week: start } })} />}>
      {todos.length ? (
        <Text style={styles.summary}>
          {total}번 중 <Text style={styles.strong}>{placed}번</Text>을 계획에 넣었어요.
        </Text>
      ) : (
        <EmptyState title="머릿속 할 일을 모두 꺼내 보세요" description="이번 주에 해야 할 일과 하고 싶은 일을 여기에 모아요." />
      )}
      <ErrorText message={submitError} />
      <TodoList
        todos={todos}
        categories={data.categories}
        week={start}
        busy={busy}
        submit={submit}
        detail={(todo) => `배치 ${todo.placedCount}/${todo.targetCount}회`}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  summary: { fontSize: 15, color: colors.ink },
  strong: { fontWeight: '700' },
});
