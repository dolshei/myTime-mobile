import { Platform } from 'react-native';

export type Provider = 'GOOGLE' | 'APPLE' | 'EMAIL';
export type Member = {
  id: number;
  name: string;
  email: string | null;
  providers: Provider[];
  sleepStartMinute: number;
  sleepEndMinute: number;
  weekStartDay: number;
  onboarded: boolean;
};
export type Category = { id: number; name: string; color: string };

/** Android 에뮬레이터에서는 10.0.2.2가 개발 컴퓨터를 가리킨다. */
const localUrl = Platform.select({ android: 'http://10.0.2.2:8080', web: '', default: 'http://localhost:8080' });
const baseUrl = process.env.EXPO_PUBLIC_API_URL || localUrl;
const TIMEOUT_MS = 15_000;

/** code는 서버의 ApiException과 같다. message는 사용자에게 그대로 보여준다. */
export class ApiError extends Error {
  constructor(
    readonly status: number,
    readonly code: string,
    message: string,
  ) {
    super(message);
  }
}

let token: string | null = null;
let onExpired: () => void = () => {};

export function setApiToken(next: string | null) {
  token = next;
}

export function setOnExpired(handler: () => void) {
  onExpired = handler;
}

export async function api<T = void>(method: string, path: string, body?: unknown): Promise<T> {
  const sentToken = path.startsWith('/api/auth/') && path !== '/api/auth/logout' ? null : token;
  const abort = new AbortController();
  const timer = setTimeout(() => abort.abort(), TIMEOUT_MS);
  let response: Response;
  let text: string;
  try {
    response = await fetch(baseUrl + path, {
      method,
      headers: {
        ...(body === undefined ? {} : { 'Content-Type': 'application/json' }),
        ...(sentToken ? { Authorization: `Bearer ${sentToken}` } : {}),
      },
      body: body === undefined ? undefined : JSON.stringify(body),
      signal: abort.signal,
    });
    text = await response.text();
  } catch {
    throw new ApiError(0, 'NETWORK', '서버에 연결하지 못했어요. 인터넷 연결을 확인해 주세요.');
  } finally {
    clearTimeout(timer);
  }
  if (response.ok) {
    return (text ? JSON.parse(text) : undefined) as T;
  }
  if (response.status === 401 && sentToken && sentToken === token) {
    onExpired();
  }
  throw toApiError(response.status, text);
}

function toApiError(status: number, text: string): ApiError {
  try {
    const problem = JSON.parse(text) as { code?: string; detail?: string };
    if (problem.code && problem.detail) {
      return new ApiError(status, problem.code, problem.detail);
    }
  } catch {
    // 서버가 아닌 곳(프록시 등)에서 온 응답
  }
  return new ApiError(status, 'UNKNOWN', '문제가 생겼어요. 잠시 후 다시 시도해 주세요.');
}

export function errorMessage(error: unknown): string {
  return error instanceof ApiError ? error.message : '문제가 생겼어요. 잠시 후 다시 시도해 주세요.';
}
