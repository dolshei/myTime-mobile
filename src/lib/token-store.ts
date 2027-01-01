import * as SecureStore from 'expo-secure-store';

/** 휴대폰에만 두는 값. 로그아웃하면 모두 지운다. */
const store = (key: string) => ({
  read: () => SecureStore.getItemAsync(key),
  write: (value: string) => SecureStore.setItemAsync(key, value),
  clear: () => SecureStore.deleteItemAsync(key),
});

export const tokenStore = store('mytime.token');
export const deviceStore = store('mytime.device');
