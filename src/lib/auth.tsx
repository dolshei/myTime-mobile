import { useQueryClient } from '@tanstack/react-query';
import { createContext, use, useCallback, useEffect, useMemo, useState, type ReactNode } from 'react';

import { api, setApiToken, setOnExpired } from '@/lib/api';
import { disconnectCalendar } from '@/lib/google-account';
import { scheduleAlerts } from '@/lib/notifications';
import { deviceStore, tokenStore } from '@/lib/token-store';

type Auth = {
  status: 'loading' | 'signedOut' | 'signedIn';
  signIn: (token: string) => Promise<void>;
  signOut: () => Promise<void>;
  withdraw: () => Promise<void>;
};

const AuthContext = createContext<Auth | null>(null);

export function useAuth(): Auth {
  const auth = use(AuthContext);
  if (!auth) {
    throw new Error('AuthProvider가 필요합니다');
  }
  return auth;
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const queryClient = useQueryClient();
  const [status, setStatus] = useState<Auth['status']>('loading');

  /** 다음 사람이 로그인했을 때 이전 회원의 데이터가 보이지 않도록 캐시, 알림, 캘린더 연결도 지운다. */
  const forget = useCallback(async () => {
    setApiToken(null);
    setStatus('signedOut');
    queryClient.clear();
    await tokenStore.clear();
    await Promise.allSettled([deviceStore.clear(), scheduleAlerts([]), disconnectCalendar()]);
  }, [queryClient]);

  useEffect(() => {
    setOnExpired(() => void forget());
    tokenStore
      .read()
      .catch(() => null)
      .then((token) => {
        setApiToken(token);
        setStatus(token ? 'signedIn' : 'signedOut');
      });
  }, [forget]);

  const auth = useMemo<Auth>(
    () => ({
      status,
      signIn: async (token) => {
        await tokenStore.write(token);
        setApiToken(token);
        setStatus('signedIn');
      },
      signOut: async () => {
        // 연결이 끊겨 있어도 이 기기에서는 로그아웃한다.
        await api('POST', '/api/auth/logout').catch(() => {});
        await forget();
      },
      withdraw: async () => {
        await api('DELETE', '/api/me');
        await forget();
      },
    }),
    [status, forget],
  );

  return <AuthContext value={auth}>{children}</AuthContext>;
}
