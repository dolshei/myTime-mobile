import { getDocumentAsync } from 'expo-document-picker';
import { File, Paths } from 'expo-file-system';
import { shareAsync } from 'expo-sharing';

/** 백업 파일을 만들어 공유 창을 연다. 저장하지 않고 닫았는지는 알 수 없다. */
export async function shareBackup(name: string, content: string): Promise<void> {
  const file = new File(Paths.cache, name);
  file.create({ overwrite: true });
  file.write(content);
  await shareAsync(file.uri, { mimeType: 'application/json', UTI: 'public.json', dialogTitle: '백업 파일 저장' });
}

/** 고른 파일의 내용. 고르지 않고 닫으면 null. */
export async function pickBackup(): Promise<string | null> {
  // 드라이브나 메신저를 거치면 파일 형식이 바뀌어 보일 수 있어 모든 파일에서 고르게 한다.
  const picked = await getDocumentAsync({ type: '*/*', copyToCacheDirectory: true });
  if (picked.canceled) {
    return null;
  }
  const file = new File(picked.assets[0].uri);
  try {
    return await file.text();
  } finally {
    file.delete();
  }
}
