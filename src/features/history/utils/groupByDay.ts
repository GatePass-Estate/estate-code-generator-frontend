import { formatDateWithOrdinal, parseLogDate } from '@/src/shared/utils/schedule';

export type DayGroup<T> = { label: string; items: T[] };

const startOfDay = (date: Date) => new Date(date.getFullYear(), date.getMonth(), date.getDate());

/** "Today", "Yesterday", otherwise "27th May 2026". */
export function dayLabel(value: string, now = new Date()): string {
  const date = parseLogDate(value);
  if (Number.isNaN(date.getTime())) return 'Earlier';
  const days = Math.round((startOfDay(now).getTime() - startOfDay(date).getTime()) / 86_400_000);
  if (days === 0) return 'Today';
  if (days === 1) return 'Yesterday';
  return formatDateWithOrdinal(date);
}

/** Groups entries (newest first) under day headings, keeping their order. */
export function groupLogsByDay<T>(
  items: T[],
  getTimestamp: (item: T) => string,
  now = new Date()
): DayGroup<T>[] {
  const groups: DayGroup<T>[] = [];
  for (const item of items) {
    const label = dayLabel(getTimestamp(item), now);
    const last = groups[groups.length - 1];
    if (last && last.label === label) last.items.push(item);
    else groups.push({ label, items: [item] });
  }
  return groups;
}
