import { useQuery, useQueryClient } from '@tanstack/react-query';

import { deviceStore } from '@/lib/token-store';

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

async function read(): Promise<DeviceSettings> {
  try {
    const saved = JSON.parse((await deviceStore.read()) ?? '{}') as Partial<DeviceSettings>;
    return { ...defaults, ...saved, alerts: { ...defaults.alerts, ...saved.alerts } };
  } catch {
    return defaults;
  }
}

const KEY = ['device'];

export function useDeviceSettings() {
  const queryClient = useQueryClient();
  const { data } = useQuery({ queryKey: KEY, queryFn: read, networkMode: 'always' });
  return {
    settings: data,
    async change(part: Partial<DeviceSettings>) {
      const next = { ...(queryClient.getQueryData<DeviceSettings>(KEY) ?? (await read())), ...part };
      queryClient.setQueryData(KEY, next);
      await deviceStore.write(JSON.stringify(next));
    },
  };
}
