import { AppError } from '@/lib/app-error';

/** 웹은 화면 확인용이라 Google 계정을 연결하지 않는다. */
export const calendarToken = async (): Promise<string | null> => null;
export const renewCalendarToken = async (_expired: string): Promise<string | null> => null;
export const connectCalendar = async (): Promise<boolean> => {
  throw new AppError('PROVIDER_UNAVAILABLE', 'Google 캘린더는 휴대폰 앱에서 연결할 수 있어요.');
};
export const disconnectCalendar = async (): Promise<void> => {};
