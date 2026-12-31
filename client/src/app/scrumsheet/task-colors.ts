import { ScrumTaskDraft } from '@_shared/types';

// Dark enough for white text.
const TASK_COLORS: Record<string, string> = {
  red: '[--task:var(--color-red-600)]',
  orange: '[--task:var(--color-orange-700)]',
  amber: '[--task:var(--color-amber-700)]',
  yellow: '[--task:var(--color-yellow-700)]',
  lime: '[--task:var(--color-lime-700)]',
  green: '[--task:var(--color-green-700)]',
  teal: '[--task:var(--color-teal-700)]',
  cyan: '[--task:var(--color-cyan-700)]',
  blue: '[--task:var(--color-blue-600)]',
  indigo: '[--task:var(--color-indigo-600)]',
  purple: '[--task:var(--color-purple-600)]',
  pink: '[--task:var(--color-pink-600)]',
  rose: '[--task:var(--color-rose-600)]',
  gray: '[--task:var(--color-gray-500)]',
};

export const DEFAULT_TASK_COLOR = 'blue';

/** Busy time is filled in and free time only outlined. */
export function taskColorClass({
  color,
  isFree,
}: Pick<ScrumTaskDraft, 'color' | 'isFree'>): string {
  const look = isFree
    ? 'border-(--task) bg-background text-foreground'
    : 'border-(--task) bg-(--task) text-white';

  return `${TASK_COLORS[color] ?? TASK_COLORS[DEFAULT_TASK_COLOR]} ${look}`;
}
