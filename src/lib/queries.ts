import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';

import { store } from '@/data/store';
import { errorMessage } from '@/lib/app-error';
import { nextStatus, type Block, type Fixed, type Status } from '@/lib/plan';
import { addDays, addMonths } from '@/lib/week';

export const useMe = () => useQuery({ queryKey: ['me'], queryFn: () => store().me() });

export const useCategories = () => useQuery({ queryKey: ['categories'], queryFn: () => store().categories() });

export const useWeek = (start: string | undefined) =>
  useQuery({ queryKey: ['week', start], queryFn: () => store().period(start!, addDays(start!, 6)), enabled: !!start });

export const useMonth = (month: string) =>
  useQuery({ queryKey: ['month', month], queryFn: () => store().period(`${month}-01`, addDays(`${addMonths(month, 1)}-01`, -1)) });

/** 주간 계획 화면에 필요한 데이터를 한꺼번에 불러온다. */
export function usePlan(start: string | undefined) {
  const me = useMe();
  const categories = useCategories();
  const week = useWeek(start);
  const queries = [me, categories, week];
  return {
    data:
      me.data && categories.data && week.data
        ? { me: me.data, categories: categories.data, week: week.data }
        : null,
    error: queries.find((query) => query.error && !query.data)?.error ?? null,
    retry: () => queries.forEach((query) => query.error && query.refetch()),
  };
}

/** 계획이나 기록을 바꾼 뒤 모든 주와 달을 다시 불러온다. 미룬 할 일은 다음 주에도 영향을 준다. */
export function useRefreshPlan() {
  const queryClient = useQueryClient();
  return () =>
    Promise.all([
      queryClient.invalidateQueries({ queryKey: ['week'] }),
      queryClient.invalidateQueries({ queryKey: ['month'] }),
    ]);
}

/** PLAN을 누를 때마다 완료 표시를 바꾼다. */
export function useMark() {
  const refreshPlan = useRefreshPlan();
  const [error, setError] = useState<string | null>(null);

  function save(action: () => void) {
    try {
      action();
      setError(null);
    } catch (e) {
      setError(errorMessage(e));
    }
    void refreshPlan();
  }

  return {
    error,
    markBlock: (block: Block) => save(() => store().markBlock(block.id, nextStatus(block.status))),
    markFixed: (fixed: Fixed, date: string, current: Status) =>
      save(() => store().markFixed(fixed.id, date, nextStatus(current))),
  };
}
