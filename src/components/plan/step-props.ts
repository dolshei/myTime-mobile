import type { Category, Me, Week } from '@/lib/plan';

export type StepProps = { me: Me; categories: Category[]; week: Week; today: string };
