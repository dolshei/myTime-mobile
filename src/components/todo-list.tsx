import { router } from 'expo-router';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { Star } from '@/components/star';
import { colors } from '@/constants/theme';
import { api, type Category } from '@/lib/api';
import type { Todo } from '@/lib/plan';
import { useRefreshPlan } from '@/lib/queries';

type Props = {
  todos: Todo[];
  categories: Category[];
  week: string;
  detail: (todo: Todo) => string;
  busy: boolean;
  submit: (action: () => Promise<void>) => Promise<void>;
};

/** 영역별로 묶은 할 일. 누르면 고치고, 별을 누르면 중요 표시를 바꾼다. */
export function TodoList({ todos, categories, week, detail, busy, submit }: Props) {
  const refreshPlan = useRefreshPlan();
  const groups = [...categories, { id: null, name: '영역 없음', color: colors.uncategorized as string }]
    .map((category) => ({ ...category, todos: todos.filter((todo) => todo.categoryId === category.id) }))
    .filter((group) => group.todos.length > 0);

  async function toggleImportant(todo: Todo) {
    const { title, categoryId, important, targetCount, estimatedMinutes } = todo;
    await api('PUT', `/api/todos/${todo.id}`, { title, categoryId, important: !important, targetCount, estimatedMinutes });
    await refreshPlan();
  }

  return (
    <View style={styles.list}>
      {groups.map((group) => (
        <View key={group.id ?? 'none'}>
          <Text accessibilityRole="header" style={[styles.chip, { backgroundColor: group.color }]}>
            {group.name}
          </Text>
          {group.todos.map((todo) => (
            <View key={todo.id} style={styles.row}>
              <Star
                title={todo.title}
                on={todo.important}
                disabled={busy}
                onPress={() => submit(() => toggleImportant(todo))}
              />
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={`${todo.title}, ${detail(todo)}, 고치기`}
                onPress={() => router.push({ pathname: '/todo', params: { week, id: todo.id } })}
                style={styles.body}>
                <Text style={styles.title}>{todo.title}</Text>
                <Text style={styles.detail}>{detail(todo)}</Text>
              </Pressable>
            </View>
          ))}
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  list: { gap: 16 },
  chip: { alignSelf: 'flex-start', borderRadius: 4, paddingHorizontal: 7, paddingVertical: 2, fontSize: 13, fontWeight: '600', color: colors.ink },
  row: { flexDirection: 'row', alignItems: 'center', marginLeft: -10, borderBottomWidth: 1, borderBottomColor: colors.line },
  body: { flex: 1, minHeight: 48, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10 },
  title: { flexShrink: 1, fontSize: 15, fontWeight: '500', color: colors.ink },
  detail: { fontSize: 13, color: colors.sub },
});
