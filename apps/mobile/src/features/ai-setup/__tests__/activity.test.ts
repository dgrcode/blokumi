import type { AgentActivity } from '@/db/queries/agents';
import {
  activityDescription,
  activityTitle,
  groupActivityByDay,
} from '../activity';

const verified = (at: Date): AgentActivity => ({
  kind: 'product-verified',
  at,
  productName: 'Oats',
});

describe('groupActivityByDay', () => {
  it('puts items of the same local day in one group, in input order', () => {
    const late = verified(new Date(2026, 9, 26, 21, 0));
    const early = verified(new Date(2026, 9, 26, 8, 0));
    const dayBefore = verified(new Date(2026, 9, 25, 23, 59));

    expect(groupActivityByDay([late, early, dayBefore])).toEqual([
      { localDate: '2026-10-26', items: [late, early] },
      { localDate: '2026-10-25', items: [dayBefore] },
    ]);
  });

  it('returns no groups for no activity', () => {
    expect(groupActivityByDay([])).toEqual([]);
  });
});

describe('activity text', () => {
  const at = new Date(2026, 9, 26, 12, 0);

  it('gives the title and the description of a logged entry', () => {
    const item: AgentActivity = {
      kind: 'entry',
      at,
      entryProductCount: 1,
      slot: 'lunch',
      title: 'Chicken sandwich',
    };

    expect(activityTitle(item)).toBe('Chicken sandwich');
    expect(activityDescription(item)).toBe(
      'Parsed by Blokumi agent · 1 product · Lunch'
    );
  });

  it('marks an added product that needs verification', () => {
    const item: AgentActivity = {
      kind: 'product-created',
      at,
      productName: 'Oats',
      needsVerification: true,
    };

    expect(activityTitle(item)).toBe('Oats');
    expect(activityDescription(item)).toBe(
      'Added by Blokumi agent · to verify'
    );
  });

  it('names a verification by the user', () => {
    expect(activityTitle(verified(at))).toBe('Oats');
    expect(activityDescription(verified(at))).toBe('Verified by you');
  });
});
