import { dayLabel, groupLogsByDay } from '@/src/features/history/utils/groupByDay';

jest.mock('@react-native-async-storage/async-storage', () =>
  jest.requireActual('@react-native-async-storage/async-storage/jest/async-storage-mock')
);

const now = new Date(2026, 4, 27, 15, 0, 0); // 27 May 2026, local time
const at = (day: number, hour = 9) => new Date(2026, 4, day, hour).toISOString();

describe('dayLabel', () => {
  it('names today and yesterday, then falls back to the date', () => {
    expect(dayLabel(at(27), now)).toBe('Today');
    expect(dayLabel(at(26), now)).toBe('Yesterday');
    expect(dayLabel(at(20), now)).toBe('20th May 2026');
  });

  it('does not throw on an unreadable timestamp', () => {
    expect(dayLabel('not a date', now)).toBe('Earlier');
  });
});

describe('groupLogsByDay', () => {
  it('puts neighbouring entries from the same day under one heading', () => {
    const items = [
      { id: 'a', at: at(27, 14) },
      { id: 'b', at: at(27, 8) },
      { id: 'c', at: at(26, 20) },
    ];
    const groups = groupLogsByDay(items, (item) => item.at, now);
    expect(groups.map((group) => group.label)).toEqual(['Today', 'Yesterday']);
    expect(groups[0].items.map((item) => item.id)).toEqual(['a', 'b']);
  });
});
