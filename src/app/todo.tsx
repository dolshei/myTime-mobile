import { useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { Button } from '@/components/button';
import { CategoryEditor } from '@/components/category-editor';
import { Choices } from '@/components/choice';
import { DurationPicker } from '@/components/duration-picker';
import { ErrorText } from '@/components/error-text';
import { FormScreen } from '@/components/form-screen';
import { LoadState } from '@/components/load-state';
import { Section } from '@/components/section';
import { TextField } from '@/components/text-field';
import { api, type Category } from '@/lib/api';
import { goBack } from '@/lib/navigation';
import { remaining, type Todo } from '@/lib/plan';
import { usePlan, useRefreshPlan } from '@/lib/queries';
import { useSubmit } from '@/lib/use-submit';

const COUNTS = [1, 2, 3, 4, 5, 6, 7];

export default function TodoScreen() {
  const { week, id } = useLocalSearchParams<{ week: string; id?: string }>();
  const { data, error, retry } = usePlan(week);
  if (!data) {
    return <LoadState error={error} retry={retry} />;
  }
  return <TodoForm week={week} todo={data.week.todos.find((todo) => String(todo.id) === id)} categories={data.categories} />;
}

function TodoForm({ week, todo, categories }: { week: string; todo?: Todo; categories: Category[] }) {
  const refreshPlan = useRefreshPlan();
  const { busy, error, submit } = useSubmit();
  const [title, setTitle] = useState(todo?.title ?? '');
  const [categoryId, setCategoryId] = useState(todo ? todo.categoryId : (categories[0]?.id ?? null));
  const [important, setImportant] = useState(todo?.important ?? false);
  const [targetCount, setTargetCount] = useState(todo?.targetCount ?? 1);
  const [estimatedMinutes, setEstimatedMinutes] = useState(todo?.estimatedMinutes ?? null);

  const [editingCategory, setEditingCategory] = useState(false);

  const finish = (action: () => Promise<unknown>) =>
    submit(async () => {
      await action();
      goBack();
      await refreshPlan();
    });
  const body = { title, categoryId, important, targetCount, estimatedMinutes };

  return (
    <FormScreen
      title={todo ? '할 일 고치기' : '할 일 추가'}
      onBack={goBack}
      footer={
        <>
          <ErrorText message={editingCategory ? '쓰고 있는 영역을 먼저 저장하거나 닫아 주세요.' : error} />
          <Button
            label={todo ? '저장' : '추가'}
            busy={busy}
            disabled={!title.trim() || estimatedMinutes === 0 || editingCategory}
            onPress={() =>
              finish(() => (todo ? api('PUT', `/api/todos/${todo.id}`, body) : api('POST', `/api/todos?week=${week}`, body)))
            }
          />
        </>
      }>
      <TextField label="할 일" value={title} onChangeText={setTitle} maxLength={100} placeholder="예: 스트레칭" autoFocus={!todo} />
      <Section title="영역">
        <CategoryEditor categories={categories} pick={{ value: categoryId, onChange: setCategoryId, onEditing: setEditingCategory }} />
      </Section>
      <Section title="중요도">
        <Choices
          options={[
            { value: 1, label: '★ 중요해요' },
            { value: 0, label: '보통' },
          ]}
          selected={(value) => Boolean(value) === important}
          onPress={(value) => setImportant(Boolean(value))}
        />
      </Section>
      <Section title="이번 주에 몇 번 할까요?">
        <Choices
          fill
          options={[...new Set([...COUNTS, targetCount])].map((count) => ({ value: count, label: String(count) }))}
          selected={(count) => count === targetCount}
          onPress={setTargetCount}
        />
      </Section>
      <Section title="한 번에 얼마나 걸리나요?" hint="정하지 않으면 1시간으로 배치해요.">
        <DurationPicker value={estimatedMinutes} onChange={setEstimatedMinutes} />
      </Section>
      {todo ? (
        <View style={styles.more}>
          {remaining(todo) > 0 ? (
            <Button
              kind="secondary"
              label={todo.placedCount ? `남은 ${remaining(todo)}번을 다음 주로 미루기` : '다음 주로 미루기'}
              disabled={busy}
              onPress={() => finish(() => api('POST', `/api/todos/${todo.id}/defer`))}
            />
          ) : null}
          <Button
            kind="plain"
            label="할 일 삭제"
            disabled={busy}
            onPress={() => finish(() => api('DELETE', `/api/todos/${todo.id}`))}
          />
          {todo.placedCount ? <Text style={styles.note}>삭제하면 배치한 시간 {todo.placedCount}개도 함께 지워져요.</Text> : null}
        </View>
      ) : null}
    </FormScreen>
  );
}

const styles = StyleSheet.create({
  more: { gap: 8 },
  note: { textAlign: 'center', fontSize: 13 },
});
