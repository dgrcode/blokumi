import KVStore from 'expo-sqlite/kv-store';
import { setSharesMeals, sharesMeals } from '@/lib/privacy-choices';
import { environmentStorageKey } from '@/lib/runtime';

const storageKey = environmentStorageKey('privacy.meal-sharers');

function sharesMealsAfterRestart(userId: string): boolean {
  let shares = false;
  jest.isolateModules(() => {
    const store = jest.requireActual('expo-sqlite/kv-store').default;
    store.setItemSync(storageKey, KVStore.getItemSync(storageKey) ?? '');
    shares = jest.requireActual('@/lib/privacy-choices').sharesMeals(userId);
  });
  return shares;
}

beforeEach(() => {
  setSharesMeals('user-1', false);
  setSharesMeals('user-2', false);
});

describe('the choice to share meals', () => {
  it('is off until the account turns it on', () => {
    expect(sharesMeals('user-1')).toBe(false);
  });

  it('belongs to one account', () => {
    setSharesMeals('user-1', true);

    expect(sharesMeals('user-1')).toBe(true);
    expect(sharesMeals('user-2')).toBe(false);
  });

  it('turns off for one account only', () => {
    setSharesMeals('user-1', true);
    setSharesMeals('user-2', true);
    setSharesMeals('user-1', false);

    expect(sharesMeals('user-1')).toBe(false);
    expect(sharesMeals('user-2')).toBe(true);
  });

  it('stays after an app restart', () => {
    setSharesMeals('user-1', true);

    expect(sharesMealsAfterRestart('user-1')).toBe(true);
    expect(sharesMealsAfterRestart('user-2')).toBe(false);
  });

  it('is off when the stored value is not valid', () => {
    KVStore.setItemSync(storageKey, 'not json');

    expect(sharesMealsAfterRestart('user-1')).toBe(false);
  });
});
