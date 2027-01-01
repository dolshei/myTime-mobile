import { useQuery, useQueryClient } from '@tanstack/react-query';

import { store } from '@/data/store';

export type AlertKind = 'planStart' | 'dailyRecord' | 'weeklyPlan';
export type DeviceSettings = {
  alerts: Record<AlertKind, boolean>;
  /** 일정을 가져올 Google 캘린더. null이면 기본 캘린더만 고른다. */
  calendarIds: string[] | null;
};

const defaults: DeviceSettings = {
  alerts: { planStart: true, dailyRecord: true, weeklyPlan: true },
  calendarIds: null,
};

const KEY = 'preferences';

function read(): DeviceSettings {
  const saved = JSON.parse(store().readDevice(KEY) ?? '{}') as Partial<DeviceSettings>;
  return { ...defaults, ...saved, alerts: { ...defaults.alerts, ...saved.alerts } };
}

/** 알림과 캘린더처럼 휴대폰마다 다른 설정. 백업에는 넣지 않는다. */
export function useDeviceSettings() {
  const queryClient = useQueryClient();
  const { data } = useQuery({ queryKey: ['device'], queryFn: read });
  return {
    settings: data,
    change(part: Partial<DeviceSettings>) {
      const next = { ...read(), ...part };
      store().writeDevice(KEY, JSON.stringify(next));
      queryClient.setQueryData(['device'], next);
    },
  };
}
