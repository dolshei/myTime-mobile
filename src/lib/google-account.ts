import { ApiError } from '@/lib/api';

/** 캘린더 목록과 일정을 읽기만 하는 가장 좁은 권한. */
const SCOPES = [
  'https://www.googleapis.com/auth/calendar.calendarlist.readonly',
  'https://www.googleapis.com/auth/calendar.events.readonly',
];

const webClientId = process.env.EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID;

async function load() {
  if (!webClientId) {
    throw new ApiError(0, 'PROVIDER_UNAVAILABLE', 'Google 캘린더 연결은 아직 준비 중이에요.');
  }
  // 네이티브 모듈이 없는 Expo Go에서도 앱이 열리도록 쓸 때 불러온다.
  const { GoogleSignin } = await import('@react-native-google-signin/google-signin');
  GoogleSignin.configure({ webClientId, iosClientId: process.env.EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID, scopes: SCOPES });
  return GoogleSignin;
}

const allowed = (scopes: string[] | undefined) => SCOPES.every((scope) => scopes?.includes(scope));

/** 연결되어 있으면 캘린더를 읽을 토큰을, 아니면 null을 돌려준다. 토큰은 저장하지 않는다. */
export async function calendarToken(): Promise<string | null> {
  if (!webClientId) {
    return null;
  }
  const google = await load();
  const user = await google.signInSilently();
  if (user.type !== 'success' || !allowed(user.data.scopes)) {
    return null;
  }
  return (await google.getTokens()).accessToken;
}

/** 만료된 토큰을 버리고 새로 받는다. */
export async function renewCalendarToken(expired: string): Promise<string | null> {
  await (await load()).clearCachedAccessToken(expired);
  return calendarToken();
}

/** MyTime 로그인과 별개로 Google 계정을 고르고 캘린더 권한을 받는다. 창을 닫으면 false. */
export async function connectCalendar(): Promise<boolean> {
  const google = await load();
  await google.hasPlayServices({ showPlayServicesUpdateDialog: true });
  const saved = await google.signInSilently();
  const result = saved.type === 'success' ? await google.addScopes({ scopes: SCOPES }) : await google.signIn();
  if (result?.type !== 'success') {
    return false;
  }
  if (!allowed(result.data.scopes)) {
    throw new ApiError(0, 'CALENDAR_DENIED', '일정을 가져오려면 캘린더 보기 권한을 모두 허용해 주세요.');
  }
  return true;
}

export async function disconnectCalendar(): Promise<void> {
  if (webClientId) {
    await (await load()).signOut();
  }
}
