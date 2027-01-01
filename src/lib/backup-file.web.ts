import { getDocumentAsync } from 'expo-document-picker';

export async function shareBackup(name: string, content: string): Promise<void> {
  const link = document.createElement('a');
  link.href = URL.createObjectURL(new Blob([content], { type: 'application/json' }));
  link.download = name;
  link.click();
  URL.revokeObjectURL(link.href);
}

export async function pickBackup(): Promise<string | null> {
  const picked = await getDocumentAsync({ type: '*/*', base64: false });
  return picked.canceled ? null : ((await picked.assets[0].file?.text()) ?? null);
}
