import type { Category, Member } from '@/lib/api';
import type { Week } from '@/lib/plan';

export type StepProps = { me: Member; categories: Category[]; week: Week; today: string };
