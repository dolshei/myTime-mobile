import { useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { Button } from '@/components/button';
import { Choices } from '@/components/choice';
import { ErrorText } from '@/components/error-text';
import { TextField } from '@/components/text-field';
import { categoryPalette, colors, radius, spacing } from '@/constants/theme';
import { api, type Category } from '@/lib/api';
import { useRefreshPlan } from '@/lib/queries';
import { useSubmit } from '@/lib/use-submit';

type Draft = { id: number | null; name: string; color: string };

type Props = {
  categories: Category[];
  /** 있으면 영역을 눌러 고르고, 고른 영역을 아래 버튼으로 고친다. 없으면 누른 영역을 바로 고친다. */
  pick?: { value: number | null; onChange: (id: number | null) => void; onEditing: (editing: boolean) => void };
};

const NEW = 0;

export function CategoryEditor({ categories, pick }: Props) {
  const queryClient = useQueryClient();
  const refreshPlan = useRefreshPlan();
  const { busy, error, submit } = useSubmit();
  const [draft, setDraft] = useState<Draft | null>(null);

  function edit(next: Draft | null) {
    setDraft(next);
    pick?.onEditing(next !== null);
  }

  const picked = categories.find((category) => category.id === pick?.value);

  function finish(action: () => Promise<unknown>) {
    return submit(async () => {
      await action();
      await queryClient.invalidateQueries({ queryKey: ['categories'] });
      await refreshPlan();
      edit(null);
    });
  }

  function save({ id, name, color }: Draft) {
    return finish(async () => {
      const saved = id
        ? await api<Category>('PUT', `/api/categories/${id}`, { name, color })
        : await api<Category>('POST', '/api/categories', { name, color });
      pick?.onChange(saved.id);
    });
  }

  function startNew() {
    const unused = categoryPalette.find((color) => !categories.some((category) => category.color === color));
    edit({ id: null, name: '', color: unused ?? categoryPalette[0] });
  }

  return (
    <View style={styles.editor}>
      <Choices<number | null>
        options={[
          ...categories.map(({ id, name, color }) => ({ value: id, label: name, color })),
          ...(pick ? [{ value: null, label: '없음', color: colors.uncategorized }] : []),
          { value: NEW, label: '+ 추가' },
        ]}
        selected={(id) => (draft ? (draft.id ?? NEW) === id : pick !== undefined && pick.value === id)}
        onPress={(id) => {
          const category = categories.find((item) => item.id === id);
          if (id === NEW) {
            startNew();
          } else if (pick) {
            edit(null);
            pick.onChange(id);
          } else if (category) {
            edit({ ...category });
          }
        }}
      />
      {picked && !draft ? (
        <Button kind="plain" label={`‘${picked.name}’ 영역 고치기·삭제`} onPress={() => edit({ ...picked })} />
      ) : null}
      {draft ? (
        <View style={styles.form}>
          <TextField
            label="영역 이름"
            value={draft.name}
            onChangeText={(name) => edit({ ...draft, name })}
            maxLength={20}
            placeholder="예: 가족"
            returnKeyType="done"
            onSubmitEditing={() => draft.name.trim() && save(draft)}
          />
          <View style={styles.colors}>
            {categoryPalette.map((color, i) => (
              <Pressable
                key={color}
                accessibilityRole="button"
                accessibilityLabel={`색 ${i + 1}`}
                accessibilityState={{ selected: draft.color === color }}
                onPress={() => edit({ ...draft, color })}
                style={[styles.color, { backgroundColor: color }, draft.color === color && styles.selected]}
              />
            ))}
          </View>
          <ErrorText message={error} />
          <Button
            label={draft.id ? '영역 저장' : '영역 추가'}
            busy={busy}
            disabled={!draft.name.trim()}
            onPress={() => save(draft)}
          />
          {draft.id ? (
            <Button
              kind="plain"
              label="영역 삭제(할 일은 남아요)"
              disabled={busy}
              onPress={() =>
                finish(async () => {
                  await api('DELETE', `/api/categories/${draft.id}`);
                  pick?.onChange(null);
                })
              }
            />
          ) : null}
          <Button kind="plain" label="닫기" disabled={busy} onPress={() => edit(null)} />
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  editor: { gap: spacing.md },
  form: { gap: spacing.md, backgroundColor: colors.ground, borderRadius: radius.button, padding: spacing.md },
  colors: { flexDirection: 'row', justifyContent: 'space-between' },
  color: { width: 36, height: 36, borderRadius: 18 },
  selected: { borderWidth: 3, borderColor: colors.ink },
});
