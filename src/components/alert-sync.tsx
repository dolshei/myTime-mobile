import { router, type Href } from 'expo-router';
import { useEffect } from 'react';

import { useAlertPermission } from '@/lib/alert-permission';
import { planAlerts } from '@/lib/alerts';
import type { Member } from '@/lib/api';
import { useDeviceSettings } from '@/lib/device-settings';
import { scheduleAlerts, useOpenedAlert } from '@/lib/notifications';
import { plannerDateOf } from '@/lib/planner-day';
import { useWeek } from '@/lib/queries';
import { addDays, weekStartOf } from '@/lib/week';

/** 계획, 설정, 알림 허용 상태가 바뀔 때마다 알림을 다시 예약하고, 누른 알림의 화면을 연다. */
export function AlertSync({ me }: { me: Member }) {
  const today = plannerDateOf(new Date());
  const start = weekStartOf(today, me.weekStartDay);
  const current = useWeek(start).data;
  const next = useWeek(addDays(start, 7)).data;
  const { permission } = useAlertPermission();
  const alerts = useDeviceSettings().settings?.alerts;

  useEffect(() => {
    if (current && next && alerts && permission) {
      scheduleAlerts(planAlerts({ weeks: [current, next], me, alerts, today, now: new Date() }));
    }
  }, [current, next, alerts, permission, me, today]);

  const opened = useOpenedAlert();
  const url = opened?.url;
  useEffect(() => {
    if (url) {
      opened.done();
      router.navigate(url as Href);
    }
    // 같은 알림을 두 번 열지 않도록 주소가 바뀔 때만 실행한다.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [url]);
  return null;
}
