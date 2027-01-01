import { TextField } from '@/components/text-field';

export const isCode = (code: string) => /^[0-9]{6}$/.test(code);

export function CodeField({ value, onChange }: { value: string; onChange: (code: string) => void }) {
  return (
    <TextField
      label="확인 번호"
      value={value}
      onChangeText={(text) => onChange(text.replace(/[^0-9]/g, '').slice(0, 6))}
      placeholder="6자리 숫자"
      keyboardType="number-pad"
      textContentType="oneTimeCode"
      autoComplete="one-time-code"
      autoFocus
    />
  );
}
