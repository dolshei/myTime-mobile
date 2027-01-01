import { Choices } from '@/components/choice';
import { colors } from '@/constants/theme';
import type { Category } from '@/lib/api';
import type { DoRecord, Todo } from '@/lib/plan';

type Props = { categories: Category[]; value: number | null; onChange: (id: number | null) => void };

export function CategoryChoices({ categories, value, onChange }: Props) {
  return (
    <Choices<number | null>
      options={[
        ...categories.map(({ id, name, color }) => ({ value: id, label: name, color })),
        { value: null, label: '없음', color: colors.uncategorized },
      ]}
      selected={(id) => id === value}
      onPress={onChange}
    />
  );
}

export function categoryColor(categories: Category[], id: number | null): string {
  return categories.find((category) => category.id === id)?.color ?? colors.uncategorized;
}

export const todoColor = (categories: Category[], todos: Todo[], todoId: number) =>
  categoryColor(categories, todos.find((todo) => todo.id === todoId)?.categoryId ?? null);

/** 고정 일정은 노란색, 계획에 없던 일은 붉은색, 할 일은 영역의 색. */
export function recordColor(categories: Category[], { kind, categoryId }: Pick<DoRecord, 'kind' | 'categoryId'>): string {
  return kind === 'FIXED' ? colors.fixed : kind === 'OTHER' ? colors.free : categoryColor(categories, categoryId);
}
