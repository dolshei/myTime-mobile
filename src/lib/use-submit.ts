import { useState } from 'react';

import { errorMessage } from '@/lib/app-error';

/** 버튼 하나로 보내는 요청의 진행 상태와 오류 문구를 다룬다. */
export function useSubmit() {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function submit(action: () => Promise<void>) {
    if (busy) {
      return;
    }
    setBusy(true);
    setError(null);
    try {
      await action();
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setBusy(false);
    }
  }

  return { busy, error, submit };
}
