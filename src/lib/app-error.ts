/** 사용자에게 그대로 보여줄 수 있는 오류. code는 앱 안에서 오류를 구분할 때 쓴다. */
export class AppError extends Error {
  constructor(
    readonly code: string,
    message: string,
  ) {
    super(message);
  }
}

export function errorMessage(error: unknown): string {
  return error instanceof AppError ? error.message : '문제가 생겼어요. 잠시 후 다시 시도해 주세요.';
}
