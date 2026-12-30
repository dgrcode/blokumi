import { QueryClient, QueryObserver, useQuery } from '@tanstack/react-query';
import { getLoggedDayNutrition } from '@/db/queries/read-models';
import { useCalendarTargetStatuses } from '../day-data';

jest.mock('@tanstack/react-query', () => ({
  ...jest.requireActual('@tanstack/react-query'),
  useQuery: jest.fn(),
}));
jest.mock('@/db', () => ({ db: {} }));
jest.mock('@/db/queries/read-models', () => ({
  getLoggedDayNutrition: jest.fn(),
}));
jest.mock('@/db/queries/targets', () => ({
  getTargetsInRange: jest.fn(() => [
    { calories: 2000, effectiveFrom: new Date('2026-11-20T00:00:00') },
  ]),
}));
jest.mock('@/lib/auth', () => ({
  useSession: () => ({ data: { user: { id: 'user' } } }),
}));

it('refreshes cached dots after a write when the calendar opens', async () => {
  const client = new QueryClient({
    defaultOptions: { queries: { staleTime: Infinity } },
  });
  const date = '2026-11-20';
  const totals = {
    caloriesKcal: 10,
    proteinGrams: 0,
    carbohydrateGrams: 0,
    fatGrams: 0,
  };
  jest.mocked(getLoggedDayNutrition).mockReturnValueOnce(
    new Map([
      ['2026-11-19', totals],
      [date, totals],
      ['2026-11-21', { ...totals, caloriesKcal: 0 }],
    ])
  );

  useCalendarTargetStatuses('2026-11-01', date, true);
  const [options] = jest.mocked(useQuery).mock.calls[0]!;
  expect(options.subscribed).toBe(true);
  client.setQueryData(options.queryKey, { '2026-11-19': 'met' });
  await client.invalidateQueries({ queryKey: ['nutrition'] });
  const observer = new QueryObserver(client, options);
  const unsubscribe = observer.subscribe(() => {});

  try {
    expect(observer.getCurrentResult().fetchStatus).toBe('fetching');
    const refreshed = await observer.refetch({ cancelRefetch: false });
    expect(refreshed.data).toEqual({ [date]: 'under' });
  } finally {
    unsubscribe();
    client.clear();
  }
});

it('does not subscribe while the calendar is closed', () => {
  jest.mocked(useQuery).mockClear();
  useCalendarTargetStatuses('2026-11-01', '2026-11-20', false);
  const [options] = jest.mocked(useQuery).mock.calls[0]!;
  expect(options.subscribed).toBe(false);
});
