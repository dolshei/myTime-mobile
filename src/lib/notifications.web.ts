import type { Alert } from '@/lib/alerts';
import type { AlertPermission } from '@/lib/notifications';

/** 웹은 화면 확인용이라 알림을 보내지 않는다. */
export const alertPermission = async (): Promise<AlertPermission> => 'unavailable';
export const askAlertPermission = alertPermission;
export const scheduleAlerts = async (_alerts: Alert[]) => {};
export const useOpenedAlert = (): { url: string; done: () => void } | null => null;
