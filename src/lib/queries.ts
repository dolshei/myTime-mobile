import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useRef, useState } from 'react';

import { api, errorMessage, type Category, type Member } from '@/lib/api';
import { nextStatus, type Block, type Fixed, type Period, type Status, type Week } from '@/lib/plan';

export const useMe = () => useQuery({ queryKey: ['me'], queryFn: () => api<Member>('GET', '/api/me') });

export const useCategories = () =>
  useQuery({ queryKey: ['categories'], queryFn: () => api<Category[]>('GET', '/api/categories') });

export const useWeek = (start: string | undefined) =>
  useQuery({ queryKey: ['week', start], queryFn: () => api<Week>('GET', `/api/weeks/${start}`), enabled: !!start });

export const useMonth = (month: string) =>
  useQuery({ queryKey: ['month', month], queryFn: () => api<Period>('GET', `/api/months/${month}`) });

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

/** 완료 표시를 화면에 먼저 반영하고, 빠르게 여러 번 눌러도 누른 순서대로 저장한다. */
export function useMark(start: string | undefined) {
  const queryClient = useQueryClient();
  const refreshPlan = useRefreshPlan();
  const queue = useRef<Promise<unknown>>(Promise.resolve());
  const pending = useRef(0);
  const [error, setError] = useState<string | null>(null);

  function save(path: string, status: Status, update: (week: Week) => Week) {
    setError(null);
    queryClient.cancelQueries({ queryKey: ['week', start] });
    queryClient.setQueryData<Week>(['week', start], (week) => week && update(week));
    pending.current += 1;
    queue.current = queue.current
      .then(() => api('PUT', path, { status }))
      .catch((e) => setError(errorMessage(e)))
      .then(() => {
        pending.current -= 1;
        return pending.current ? undefined : refreshPlan();
      });
  }

  return {
    error,
    markBlock(block: Block) {
      const status = nextStatus(block.status);
      save(`/api/plan-blocks/${block.id}/status`, status, (week) => ({
        ...week,
        blocks: week.blocks.map((item) => (item.id === block.id ? { ...item, status } : item)),
      }));
    },
    markFixed(fixed: Fixed, date: string, current: Status) {
      const status = nextStatus(current);
      save(`/api/fixed-schedules/${fixed.id}/checks/${date}`, status, (week) => ({
        ...week,
        checks: [...week.checks.filter((c) => c.fixedId !== fixed.id || c.date !== date), { fixedId: fixed.id, date, status }],
      }));
    },
  };
}
