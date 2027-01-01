import * as AppleAuthentication from 'expo-apple-authentication';
import { Platform } from 'react-native';

import { ApiError, type Provider } from '@/lib/api';

export type SocialCredential = { provider: 'google' | 'apple'; idToken: string; name?: string };

export const providerNames: Record<Provider, string> = { GOOGLE: 'Google', APPLE: 'Apple', EMAIL: '이메일' };

const webClientId = process.env.EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID;

/** 사용자가 창을 닫으면 null을 돌려준다. */
export async function signInWithGoogle(): Promise<SocialCredential | null> {
  if (!webClientId || Platform.OS === 'web') {
    throw new ApiError(0, 'PROVIDER_UNAVAILABLE', 'Google 로그인은 아직 준비 중이에요.');
  }
  // 네이티브 모듈이 없는 Expo Go에서도 앱이 열리도록 쓸 때 불러온다.
  const { GoogleSignin } = await import('@react-native-google-signin/google-signin');
  GoogleSignin.configure({ webClientId, iosClientId: process.env.EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID });
  await GoogleSignin.hasPlayServices({ showPlayServicesUpdateDialog: true });
  const result = await GoogleSignin.signIn();
  if (result.type !== 'success' || !result.data.idToken) {
    return null;
  }
  return { provider: 'google', idToken: result.data.idToken, name: result.data.user.name ?? undefined };
}

/** Apple은 이름을 처음 로그인할 때 한 번만 알려준다. */
export async function signInWithApple(): Promise<SocialCredential | null> {
  try {
    const { identityToken, fullName } = await AppleAuthentication.signInAsync({
      requestedScopes: [
        AppleAuthentication.AppleAuthenticationScope.FULL_NAME,
        AppleAuthentication.AppleAuthenticationScope.EMAIL,
      ],
    });
    const name = [fullName?.familyName, fullName?.givenName].filter(Boolean).join('');
    return identityToken ? { provider: 'apple', idToken: identityToken, name: name || undefined } : null;
  } catch (error) {
    if ((error as { code?: string }).code === 'ERR_REQUEST_CANCELED') {
      return null;
    }
    throw error;
  }
}
