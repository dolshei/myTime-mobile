import { useQuery, useQueryClient } from '@tanstack/react-query';

import { alertPermission, askAlertPermission } from '@/lib/notifications';

const KEY = ['alert-permission'];

/** 이 휴대폰의 알림 허용 상태. 허용하면 AlertSync가 바로 예약하도록 한곳에서 지켜본다. */
export function useAlertPermission() {
  const queryClient = useQueryClient();
  const { data } = useQuery({ queryKey: KEY, queryFn: alertPermission, networkMode: 'always' });
  return {
    permission: data,
    async ask() {
      queryClient.setQueryData(KEY, await askAlertPermission());
    },
  };
}
