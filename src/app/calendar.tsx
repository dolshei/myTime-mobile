import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';

import { Button } from '@/components/button';
import { Choices } from '@/components/choice';
import { EmptyState } from '@/components/empty-state';
import { ErrorText } from '@/components/error-text';
import { FormScreen } from '@/components/form-screen';
import { LoadState } from '@/components/load-state';
import { Section } from '@/components/section';
import { colors, radius } from '@/constants/theme';
import { api, errorMessage } from '@/lib/api';
import { fetchCalendars, fetchEvents, importState, type GoogleCalendar } from '@/lib/calendar';
import { useDeviceSettings } from '@/lib/device-settings';
import { calendarToken, connectCalendar, disconnectCalendar } from '@/lib/google-account';
import { goBack } from '@/lib/navigation';
import { formatPlannerDate, formatTime, plannerDateOf } from '@/lib/planner-day';
import { useMe, useRefreshPlan, useWeek } from '@/lib/queries';
import { useSubmit } from '@/lib/use-submit';
import { formatWeek, weekStartOf } from '@/lib/week';

/** Google 캘린더의 일정을 골라 고정 시간으로 가져온다. STEP 2와 설정에서 연다. */
export default function CalendarScreen() {
  const params = useLocalSearchParams<{ week?: string }>();
  const me = useMe();
  const connected = useQuery({ queryKey: ['google', 'connected'], queryFn: async () => !!(await calendarToken()) });
  if (!me.data || connected.isPending) {
    return <LoadState error={me.error} retry={me.refetch} />;
  }
  const week = params.week ?? weekStartOf(plannerDateOf(new Date()), me.data.weekStartDay);
  return connected.data ? <Import week={week} /> : <Connect />;
}

function Connect() {
  const queryClient = useQueryClient();
  const { busy, error, submit } = useSubmit();
  const connect = () =>
    submit(async () => {
      if (await connectCalendar()) {
        await queryClient.resetQueries({ queryKey: ['google'] });
      }
    });
  return (
    <FormScreen
      title="Google 캘린더 연결하기"
      description="캘린더의 약속을 보고, 고른 일정만 고정 시간으로 가져와요."
      onBack={goBack}
      footer={
        <>
          <ErrorText message={error} />
          <Button label="Google 계정 연결하기" busy={busy} onPress={connect} />
        </>
      }>
      <View style={styles.notes}>
        <Text style={styles.note}>· 캘린더 목록과 일정을 읽기만 하고, 바꾸거나 지우지 않아요.</Text>
        <Text style={styles.note}>· 고른 일정의 제목과 시간만 MyTime에 저장해요.</Text>
        <Text style={styles.note}>· Google 연결 정보는 이 휴대폰에만 남아요.</Text>
      </View>
    </FormScreen>
  );
}

const defaultIds = (calendars: GoogleCalendar[]) => calendars.filter(({ primary }) => primary).map(({ id }) => id);

function Import({ week }: { week: string }) {
  const queryClient = useQueryClient();
  const refreshPlan = useRefreshPlan();
  const plan = useWeek(week);
  const { settings, change } = useDeviceSettings();
  const { busy, error, submit } = useSubmit();
  const [unchecked, setUnchecked] = useState<string[]>([]);
  const [notice, setNotice] = useState<string | null>(null);

  const calendars = useQuery({ queryKey: ['google', 'calendars'], queryFn: fetchCalendars });
  const available = calendars.data ?? [];
  const ids = settings?.calendarIds?.filter((id) => available.some((calendar) => calendar.id === id)) ?? defaultIds(available);
  const events = useQuery({
    queryKey: ['google', 'events', week, [...ids].sort()],
    queryFn: () => fetchEvents(ids, week),
    enabled: !!calendars.data && !!settings && ids.length > 0,
  });

  const items = (ids.length ? (events.data ?? []) : []).map((item) => ({ ...item, state: importState(item, plan.data?.fixed ?? []) }));
  const chosen = items.filter((item) => item.state !== 'imported' && !unchecked.includes(item.externalId));
  const failed = [plan, calendars, events].find((query) => query.error);
  const loading = !failed && (!plan.data || !calendars.data || events.isLoading);

  const toggleCalendar = (id: string) =>
    change({ calendarIds: ids.includes(id) ? ids.filter((other) => other !== id) : [...ids, id] });
  const toggle = (id: string) => {
    setNotice(null);
    setUnchecked(unchecked.includes(id) ? unchecked.filter((other) => other !== id) : [...unchecked, id]);
  };
  const save = () =>
    submit(async () => {
      setNotice(null);
      const { skipped } = await api<{ skipped: string[] }>('POST', '/api/fixed-schedules/import', {
        events: chosen.map(({ externalId, title, date, start, end }) => ({ externalId, title, date, startMinute: start, endMinute: end })),
      });
      await refreshPlan();
      if (skipped.length) {
        setNotice(`시간이 겹쳐 가져오지 못했어요: ${skipped.join(', ')}`);
      } else {
        goBack();
      }
    });
  const disconnect = () =>
    submit(async () => {
      await disconnectCalendar();
      await change({ calendarIds: null });
      await queryClient.resetQueries({ queryKey: ['google'] });
    });

  return (
    <FormScreen
      title="Google 캘린더에서 가져오기"
      description={formatWeek(week)}
      onBack={goBack}
      footer={
        <>
          <ErrorText message={error ?? notice} />
          <Button
            label={chosen.length ? `${chosen.length}개 가져오기` : '가져올 일정 없음'}
            busy={busy}
            disabled={!chosen.length || !plan.data}
            onPress={save}
          />
        </>
      }>
      {available.length ? (
        <Section title="어떤 캘린더를 볼까요?">
          <Choices
            options={available.map(({ id, summary, summaryOverride }) => ({ value: id, label: summaryOverride ?? summary }))}
            selected={(id) => ids.includes(id)}
            onPress={toggleCalendar}
          />
        </Section>
      ) : null}
      {failed ? (
        <>
          <ErrorText message={errorMessage(failed.error)} />
          <Button kind="secondary" label="다시 시도" onPress={() => failed.refetch()} />
        </>
      ) : loading ? (
        <ActivityIndicator accessibilityLabel="불러오는 중" color={colors.ink} />
      ) : items.length ? (
        <Section title="가져올 일정을 골라 주세요" hint="종일 일정은 시간이 없어 보여주지 않아요.">
          <View>
            {items.map(({ externalId, title, date, start, end, state }) => {
              const done = state === 'imported';
              const on = done || !unchecked.includes(externalId);
              const when = `${formatPlannerDate(date)} ${formatTime(start)}~${formatTime(end)}`;
              const status = done ? '가져옴' : state === 'changed' ? '시간 바뀜' : '';
              return (
                <Pressable
                  key={externalId}
                  accessibilityRole="checkbox"
                  accessibilityLabel={[title, when, status].filter(Boolean).join(', ')}
                  accessibilityState={{ checked: on, disabled: done }}
                  aria-checked={on}
                  disabled={done}
                  onPress={() => toggle(externalId)}
                  style={styles.row}>
                  <View style={[styles.box, on && styles.boxOn, done && styles.boxDone]}>
                    <Text style={styles.check}>{on ? '✓' : ''}</Text>
                  </View>
                  <View style={styles.fill}>
                    <Text style={styles.title}>{title}</Text>
                    <Text style={styles.when}>{when}</Text>
                  </View>
                  {status ? <Text style={styles.status}>{status}</Text> : null}
                </Pressable>
              );
            })}
          </View>
        </Section>
      ) : (
        <EmptyState title="가져올 일정이 없어요" description="이 주에 시간이 정해진 일정이 없거나 고른 캘린더가 없어요." />
      )}
      <Button kind="plain" label="Google 캘린더 연결 끊기" disabled={busy} onPress={disconnect} />
    </FormScreen>
  );
}

const styles = StyleSheet.create({
  notes: { gap: 8, backgroundColor: colors.ground, borderRadius: radius.button, padding: 16 },
  note: { fontSize: 15, lineHeight: 22, color: colors.ink },
  row: { minHeight: 60, flexDirection: 'row', alignItems: 'center', gap: 12, borderBottomWidth: 1, borderBottomColor: colors.line },
  box: { width: 24, height: 24, borderRadius: 6, borderWidth: 2, borderColor: colors.control, alignItems: 'center', justifyContent: 'center' },
  boxOn: { backgroundColor: colors.fixed, borderColor: colors.ink },
  boxDone: { backgroundColor: colors.sleep, borderColor: colors.sleep },
  check: { fontSize: 14, lineHeight: 18, fontWeight: '800', color: colors.ink },
  fill: { flex: 1 },
  title: { fontSize: 15, lineHeight: 21, fontWeight: '500', color: colors.ink },
  when: { fontSize: 13, lineHeight: 19, color: colors.sub },
  status: { fontSize: 13, fontWeight: '600', color: colors.sub },
});
