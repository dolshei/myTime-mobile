import { useQuery, useQueryClient } from '@tanstack/react-query';
import { router } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { Button } from '@/components/button';
import { ErrorText } from '@/components/error-text';
import { FormScreen } from '@/components/form-screen';
import { LoadState } from '@/components/load-state';
import { Section } from '@/components/section';
import { colors, radius } from '@/constants/theme';
import type { BackupSummary } from '@/data/backup';
import { store } from '@/data/store';
import { pickBackup, shareBackup } from '@/lib/backup-file';
import { goBack } from '@/lib/navigation';
import { useMe } from '@/lib/queries';
import { useSubmit } from '@/lib/use-submit';
import { formatDateTime, stamp } from '@/lib/week';

/** 백업 파일을 만들고, 다른 휴대폰에서 만든 백업으로 바꾼다. 처음 설정할 때도 연다. */
export default function BackupScreen() {
  const me = useMe();
  const status = useQuery({
    queryKey: ['backup'],
    queryFn: () => ({ last: store().lastBackupAt(), undoable: store().undoableAt() }),
  });
  const queryClient = useQueryClient();
  const { busy, error, submit } = useSubmit();
  const [chosen, setChosen] = useState<{ text: string; summary: BackupSummary } | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  if (!me.data || !status.data) {
    return <LoadState error={me.error ?? status.error} retry={() => [me, status].forEach((query) => query.refetch())} />;
  }
  const { last, undoable } = status.data;
  const first = !me.data.onboarded;

  const create = () =>
    submit(async () => {
      setNotice(null);
      await shareBackup(`mytime-backup-${stamp(new Date())}.json`, store().createBackup());
      store().markBackedUp();
      await queryClient.invalidateQueries({ queryKey: ['backup'] });
    });
  const choose = () =>
    submit(async () => {
      setNotice(null);
      const text = await pickBackup();
      if (text !== null) {
        setChosen({ text, summary: store().readBackup(text) });
      }
    });
  const replace = (action: () => void, done: string) =>
    submit(async () => {
      action();
      await queryClient.invalidateQueries();
      setChosen(null);
      if (first) {
        router.replace('/');
      } else {
        setNotice(done);
      }
    });

  if (chosen) {
    const { text, summary } = chosen;
    const counts = [
      `할 일 ${summary.todos}개`,
      `고정 일정 ${summary.fixed}개`,
      `실제 시간 기록 ${summary.records}개`,
      `회고 ${summary.reflections}개`,
    ];
    return (
      <FormScreen
        title="이 백업으로 바꿀까요?"
        description={
          first ? undefined : '지금 휴대폰에 있는 계획과 기록은 모두 백업의 내용으로 바뀌어요. 합치지는 않아요.'
        }
        onBack={() => setChosen(null)}
        footer={
          <>
            <ErrorText message={error} />
            <Button
              label={first ? '복원하기' : '모두 바꾸기'}
              busy={busy}
              onPress={() => replace(() => store().restoreBackup(text), '백업에서 복원했어요.')}
            />
            <Button kind="secondary" label="취소" disabled={busy} onPress={() => setChosen(null)} />
          </>
        }>
        <View style={styles.summary}>
          <Text style={styles.when}>{formatDateTime(summary.createdAt)}에 만든 백업</Text>
          {counts.map((line) => (
            <Text key={line} style={styles.line}>
              · {line}
            </Text>
          ))}
        </View>
      </FormScreen>
    );
  }

  return (
    <FormScreen
      title={first ? '백업에서 복원하기' : '백업과 복원'}
      description="계획과 기록은 이 휴대폰에만 저장돼요."
      onBack={goBack}
      footer={
        <>
          <ErrorText message={error} />
          {notice ? (
            <Text accessibilityLiveRegion="polite" style={styles.notice}>
              {notice}
            </Text>
          ) : null}
        </>
      }>
      {first ? null : (
        <Section
          title="백업 파일 만들기"
          hint="휴대폰을 잃어버리거나 앱을 지우면 백업하지 않은 내용은 되찾을 수 없어요. 드라이브처럼 휴대폰 밖에 저장해 주세요.">
          <Button label="백업 파일 만들기" busy={busy} onPress={create} />
          <Text style={styles.line}>{last ? `마지막으로 만든 때: ${formatDateTime(last)}` : '아직 백업한 적이 없어요.'}</Text>
          <Text style={styles.line}>파일은 잠겨 있지 않아 받은 사람이 내용을 볼 수 있어요.</Text>
        </Section>
      )}
      <Section title="백업에서 복원하기" hint="다른 휴대폰에서 만든 백업 파일을 골라 주세요. 바꾸기 전에 내용을 한 번 더 보여드려요.">
        <Button kind={first ? 'primary' : 'secondary'} label="백업 파일 고르기" disabled={busy} onPress={choose} />
      </Section>
      {undoable ? (
        <Section title="복원 되돌리기" hint={`복원하기 전, ${formatDateTime(undoable)}까지의 내용으로 돌아가요.`}>
          <Button
            kind="secondary"
            label="복원하기 전으로 되돌리기"
            disabled={busy}
            onPress={() => replace(() => store().undoRestore(), '복원하기 전으로 되돌렸어요. 다시 누르면 복원한 내용으로 돌아가요.')}
          />
        </Section>
      ) : null}
    </FormScreen>
  );
}

const styles = StyleSheet.create({
  summary: { gap: 8, backgroundColor: colors.ground, borderRadius: radius.button, padding: 16 },
  when: { fontSize: 16, lineHeight: 23, fontWeight: '700', color: colors.ink },
  line: { fontSize: 14, lineHeight: 20, color: colors.ink },
  notice: { textAlign: 'center', fontSize: 14, lineHeight: 20, fontWeight: '600', color: colors.ink },
});
