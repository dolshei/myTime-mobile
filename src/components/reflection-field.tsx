import { useState } from 'react';
import { StyleSheet, TextInput } from 'react-native';

import { Button } from '@/components/button';
import { ErrorText } from '@/components/error-text';
import { Section } from '@/components/section';
import { colors, radius } from '@/constants/theme';
import { api } from '@/lib/api';
import type { Period, Reflection } from '@/lib/plan';
import { useRefreshPlan } from '@/lib/queries';
import { useSubmit } from '@/lib/use-submit';

type Props = { title: string; placeholder: string; week: Period; period: Reflection['period']; startDate: string };

/** 하루나 한 주의 회고. 날짜를 옮기면 새로 그리도록 key에 날짜를 넣어 쓴다. */
export function ReflectionField({ title, placeholder, week, period, startDate }: Props) {
  const saved = week.reflections.find((item) => item.period === period && item.startDate === startDate)?.content ?? '';
  const [draft, setDraft] = useState<string | null>(null);
  const refreshPlan = useRefreshPlan();
  const { busy, error, submit } = useSubmit();
  const content = draft ?? saved;

  const save = () =>
    submit(async () => {
      await api('PUT', '/api/reflections', { period, startDate, content });
      await refreshPlan();
      setDraft(null);
    });

  return (
    <Section title={title}>
      <TextInput
        accessibilityLabel={title}
        multiline
        maxLength={2000}
        editable={!busy}
        value={content}
        onChangeText={setDraft}
        placeholder={placeholder}
        placeholderTextColor={colors.sub}
        style={styles.input}
      />
      <ErrorText message={error} />
      {content.trim() !== saved ? <Button kind="secondary" label="돌아보기 저장" busy={busy} onPress={save} /> : null}
    </Section>
  );
}

const styles = StyleSheet.create({
  input: {
    minHeight: 88,
    borderWidth: 1,
    borderColor: colors.control,
    borderRadius: radius.control,
    padding: 14,
    fontSize: 16,
    lineHeight: 23,
    textAlignVertical: 'top',
    color: colors.ink,
  },
});
