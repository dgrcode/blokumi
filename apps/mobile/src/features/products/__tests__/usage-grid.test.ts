import { buildUsageGrid, usageGridStart, usageLevel } from '../usage-grid';

describe('usage grid', () => {
  const wednesday = new Date(2026, 9, 28, 18, 30);

  it('starts on the Monday of the first week', () => {
    expect(usageGridStart(wednesday, 1)).toBe('2026-10-26');
    expect(usageGridStart(wednesday, 3)).toBe('2026-10-12');
    expect(usageGridStart(new Date(2026, 10, 1), 1)).toBe('2026-10-26');
  });

  it('puts days in weeks, Monday first, and marks the days after today', () => {
    const weeks = buildUsageGrid([], wednesday, 2);
    expect(weeks).toHaveLength(2);
    expect(weeks[0]!.map(day => day.localDate)).toEqual([
      '2026-10-19',
      '2026-10-20',
      '2026-10-21',
      '2026-10-22',
      '2026-10-23',
      '2026-10-24',
      '2026-10-25',
    ]);
    expect(weeks[1]!.map(day => day.future)).toEqual([
      false,
      false,
      false,
      true,
      true,
      true,
      true,
    ]);
  });

  it('scales each day against the busiest day in four steps', () => {
    expect([0, 1, 25, 26, 50, 75, 100].map(g => usageLevel(g, 100))).toEqual([
      0, 1, 1, 2, 2, 3, 4,
    ]);
    const [week] = buildUsageGrid(
      [
        { localDate: '2026-10-26', grams: 30 },
        { localDate: '2026-10-27', grams: 120 },
      ],
      wednesday,
      1
    );
    expect(week!.map(day => day.level)).toEqual([1, 4, 0, 0, 0, 0, 0]);
  });
});
