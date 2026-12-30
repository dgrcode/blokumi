import KVStore from 'expo-sqlite/kv-store';
import { create } from 'zustand';
import { environmentStorageKey } from '@/lib/runtime';
import { createStoredFlag } from '@/lib/stored-flag';

/**
 * Whether the app sends anonymous usage statistics. The app sends error reports
 * with both values.
 */
export const useShareUsage = createStoredFlag('privacy.share-usage', true);

const mealSharersKey = environmentStorageKey('privacy.meal-sharers');

function readMealSharers(): string[] {
  try {
    const stored = JSON.parse(KVStore.getItemSync(mealSharersKey) ?? '[]');
    return Array.isArray(stored) ? stored : [];
  } catch {
    return [];
  }
}

/**
 * The ids of the accounts that let the server store the descriptions, the
 * photos and the results of their meals.
 */
const useMealSharers = create(() => ({ userIds: readMealSharers() }));

export function sharesMeals(userId: string): boolean {
  return useMealSharers.getState().userIds.includes(userId);
}

export function useSharesMeals(userId: string | undefined): boolean {
  return useMealSharers(
    state => userId !== undefined && state.userIds.includes(userId)
  );
}

export function setSharesMeals(userId: string, shares: boolean) {
  const others = useMealSharers.getState().userIds.filter(id => id !== userId);
  const userIds = shares ? [...others, userId] : others;
  useMealSharers.setState({ userIds });
  try {
    KVStore.setItemSync(mealSharersKey, JSON.stringify(userIds));
  } catch {}
}
