import * as Notifications from 'expo-notifications';
import { AndroidImportance } from 'expo-notifications';
import { Platform } from 'react-native';

import type { Alert } from '@/lib/alerts';

export type AlertPermission = 'granted' | 'undetermined' | 'denied' | 'unavailable';

const CHANNEL = 'plan';

Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowBanner: true,
    shouldShowList: true,
    shouldPlaySound: false,
    shouldSetBadge: false,
  }),
});

const toPermission = ({ granted, canAskAgain }: { granted: boolean; canAskAgain: boolean }): AlertPermission =>
  granted ? 'granted' : canAskAgain ? 'undetermined' : 'denied';

/** Android 13부터는 채널을 먼저 만들어야 허용 창이 뜬다. */
async function prepareChannel() {
  if (Platform.OS === 'android') {
    await Notifications.setNotificationChannelAsync(CHANNEL, {
      name: '계획과 기록',
      importance: AndroidImportance.HIGH,
    });
  }
}

export const alertPermission = async () => toPermission(await Notifications.getPermissionsAsync());

export async function askAlertPermission(): Promise<AlertPermission> {
  await prepareChannel();
  return toPermission(
    await Notifications.requestPermissionsAsync({ ios: { allowAlert: true, allowSound: true, allowBadge: false } }),
  );
}

/** 겹쳐 실행되면 알림이 중복되므로 앞선 예약이 끝난 뒤 이어서 한다. */
let queue: Promise<void> = Promise.resolve();

/** 이전 예약을 모두 지우고 다시 예약한다. */
export function scheduleAlerts(alerts: Alert[]): Promise<void> {
  queue = queue
    .then(async () => {
      await Notifications.cancelAllScheduledNotificationsAsync();
      if (!alerts.length || (await alertPermission()) !== 'granted') {
        return;
      }
      await prepareChannel();
      for (const { at, title, body, url } of alerts) {
        await Notifications.scheduleNotificationAsync({
          content: { title, body, data: { url } },
          trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date: at, channelId: CHANNEL },
        });
      }
    })
    .catch(() => {});
  return queue;
}

/** 누른 알림이 가리키는 화면을 한 번만 돌려준다. */
export function useOpenedAlert(): { url: string; done: () => void } | null {
  const response = Notifications.useLastNotificationResponse();
  const url = response?.notification.request.content.data?.url;
  return typeof url === 'string' ? { url, done: () => void Notifications.clearLastNotificationResponseAsync() } : null;
}
