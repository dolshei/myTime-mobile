import { AppError } from '@/lib/app-error';
import { MINUTES_PER_DAY, MINUTE_STEP, type TimeRange } from '@/lib/planner-day';

const MAX_TITLE = 100;

export const invalid = (message: string) => new AppError('INVALID_INPUT', message);
export const notFound = () => new AppError('NOT_FOUND', '이미 지워졌거나 찾을 수 없어요.');

export function cleanTitle(title: string, empty = '이름을 입력해 주세요.'): string {
  const clean = title.trim();
  if (!clean) {
    throw invalid(empty);
  }
  if (clean.length > MAX_TITLE) {
    throw invalid(`이름은 ${MAX_TITLE}자까지 쓸 수 있어요.`);
  }
  return clean;
}

export function checkRange({ start, end }: TimeRange) {
  if (start < 0 || end > MINUTES_PER_DAY) {
    throw invalid('하루는 새벽 3시에 끝나요. 새벽 3시 안에 마치도록 맞춰 주세요.');
  }
  if (start >= end) {
    throw invalid('종료 시각은 시작 시각보다 늦어야 해요.');
  }
  if (start % MINUTE_STEP || end % MINUTE_STEP) {
    throw invalid('시간은 10분 단위로 맞춰 주세요.');
  }
}
