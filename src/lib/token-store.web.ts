/** 웹은 개발 중 화면 확인용이라 탭을 닫으면 로그인이 풀리는 저장소를 쓴다. */
const store = (key: string) => ({
  read: async () => sessionStorage.getItem(key),
  write: async (value: string) => sessionStorage.setItem(key, value),
  clear: async () => sessionStorage.removeItem(key),
});

export const tokenStore = store('mytime.token');
export const deviceStore = store('mytime.device');
