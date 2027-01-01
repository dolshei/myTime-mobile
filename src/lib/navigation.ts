import { router } from 'expo-router';

/** 앞선 화면이 없으면(처음 설정 직후 등) 오늘 화면으로 간다. */
export function goBack() {
  if (router.canGoBack()) {
    router.back();
  } else {
    router.replace('/');
  }
}
