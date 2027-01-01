import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import type { StepProps } from '@/components/plan/step-props';
import { Button } from '@/components/button';
import { CategoryChoices } from '@/components/category-choices';
import { ErrorText } from '@/components/error-text';
import { TextField } from '@/components/text-field';
import { TodoList } from '@/components/todo-list';
import { api } from '@/lib/api';
import { useRefreshPlan } from '@/lib/queries';
import { useSubmit } from '@/lib/use-submit';
import { formatDuration } from '@/lib/week';

/** STEP 1. 이름만 적어 빠르게 추가하고, 횟수와 시간은 눌러서 고친다. */
export function StepTodos({ week, categories }: StepProps) {
  const refreshPlan = useRefreshPlan();
  const { busy, error, submit } = useSubmit();
  const [title, setTitle] = useState('');
  const [categoryId, setCategoryId] = useState<number | null>(categories[0]?.id ?? null);

  const add = () =>
    submit(async () => {
      if (!title.trim()) {
        return;
      }
      const body = { title, categoryId, important: false, targetCount: 1, estimatedMinutes: null };
      await api('POST', `/api/todos?week=${week.startDate}`, body);
      setTitle('');
      await refreshPlan();
    });

  return (
    <>
      <View style={styles.form}>
        <View style={styles.input}>
          <TextField
            label="떠오르는 일"
            value={title}
            onChangeText={setTitle}
            placeholder="한 줄로 적으세요"
            maxLength={100}
            returnKeyType="done"
            submitBehavior="submit"
            onSubmitEditing={add}
          />
        </View>
        <Button label="추가" busy={busy} disabled={!title.trim()} onPress={add} />
      </View>
      <CategoryChoices categories={categories} value={categoryId} onChange={setCategoryId} />
      <ErrorText message={error} />
      <TodoList
        todos={week.todos}
        categories={categories}
        week={week.startDate}
        busy={busy}
        submit={submit}
        detail={(todo) =>
          `${todo.targetCount}회 · ${todo.estimatedMinutes ? formatDuration(todo.estimatedMinutes) : '시간 미정'}`
        }
      />
    </>
  );
}

const styles = StyleSheet.create({
  form: { flexDirection: 'row', alignItems: 'flex-end', gap: 8 },
  input: { flex: 1 },
});
