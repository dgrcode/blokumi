import { QueryClient } from '@tanstack/react-query';
import {
  invalidateLocalDataOnWrite,
  localDataQueryKeys,
} from '@/lib/invalidate-on-write';

describe('invalidateLocalDataOnWrite', () => {
  beforeEach(() => jest.useFakeTimers());
  afterEach(() => jest.useRealTimers());

  const setup = () => {
    const queryClient = new QueryClient();
    const invalidate = jest
      .spyOn(queryClient, 'invalidateQueries')
      .mockResolvedValue(undefined);
    let notifyChange = () => {};
    invalidateLocalDataOnWrite(queryClient, listener => {
      notifyChange = listener;
    });
    return { invalidate, notifyChange: () => notifyChange() };
  };

  it('invalidates every local data query after a change', () => {
    const { invalidate, notifyChange } = setup();
    notifyChange();
    jest.runAllTimers();
    for (const queryKey of localDataQueryKeys) {
      expect(invalidate).toHaveBeenCalledWith({ queryKey });
    }
    expect(invalidate).toHaveBeenCalledTimes(localDataQueryKeys.length);
  });

  it('invalidates once for all the changes of one write', () => {
    const { invalidate, notifyChange } = setup();
    notifyChange();
    notifyChange();
    notifyChange();
    expect(invalidate).not.toHaveBeenCalled();
    jest.runAllTimers();
    expect(invalidate).toHaveBeenCalledTimes(localDataQueryKeys.length);
  });

  it('invalidates again for a later write', () => {
    const { invalidate, notifyChange } = setup();
    notifyChange();
    jest.runAllTimers();
    notifyChange();
    jest.runAllTimers();
    expect(invalidate).toHaveBeenCalledTimes(2 * localDataQueryKeys.length);
  });
});
