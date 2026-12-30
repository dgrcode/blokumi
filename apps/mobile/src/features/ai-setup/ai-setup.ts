import * as SecureStore from 'expo-secure-store';
import { modelChoiceSchema } from '@workspace/shared/schemas/model-catalog';
import type { ModelChoice } from '@workspace/shared/types/model-catalog';
import { environmentStorageKey } from '@/lib/runtime';

/** Whether the user can choose their own model and key on this device. */
export const modelSetupEnabled = false;

/**
 * The model setup held on this device: the model the user chose, how the
 * parse reaches it, and the key for that connection.
 */
interface AiSetup {
  choice: ModelChoice;
  key: string;
}

/** The query that reads the stored setup of one account, shared by every screen that shows it. */
export function aiSetupQueryKey(userId: string | undefined) {
  return ['ai-setup', userId] as const;
}

/** The storage keys of the setup of one account. */
function storageKeys(userId: string) {
  return {
    key: environmentStorageKey(`model:key:${userId}`),
    provider: environmentStorageKey(`model:provider:${userId}`),
    model: environmentStorageKey(`model:id:${userId}`),
  };
}

/**
 * Shows enough of a key to recognise it without revealing it: the first four
 * characters and the last four. A key too short to split is shown as dots
 * alone, so a short value never appears whole.
 */
export function maskModelKey(key: string): string {
  if (key.length < 12) return '••••••••';
  return `${key.slice(0, 4)}…${key.slice(-4)}`;
}

/**
 * The setup of one account on this device, or null when none is stored or the
 * stored choice is no longer one the catalog offers.
 */
export async function readAiSetup(userId: string): Promise<AiSetup | null> {
  const keys = storageKeys(userId);
  const [key, provider, model] = await Promise.all([
    SecureStore.getItemAsync(keys.key),
    SecureStore.getItemAsync(keys.provider),
    SecureStore.getItemAsync(keys.model),
  ]);
  if (!key) return null;

  const choice = modelChoiceSchema.safeParse({ provider, model });
  return choice.success ? { choice: choice.data, key } : null;
}

/**
 * The stored setup as a screen shows it: the choice and the masked key. It
 * never holds the key itself, so the key stays out of the query cache.
 */
interface AiSetupSummary {
  choice: ModelChoice;
  maskedKey: string;
}

export async function readAiSetupSummary(
  userId: string
): Promise<AiSetupSummary | null> {
  const setup = await readAiSetup(userId);
  return setup
    ? { choice: setup.choice, maskedKey: maskModelKey(setup.key) }
    : null;
}

/**
 * Writes the setup one item at a time, and the key last. A write that fails
 * part of the way never leaves a new key under an old choice.
 */
export async function saveAiSetup(
  userId: string,
  { choice, key }: AiSetup
): Promise<void> {
  const keys = storageKeys(userId);
  await SecureStore.setItemAsync(keys.provider, choice.provider);
  await SecureStore.setItemAsync(keys.model, choice.model);
  await SecureStore.setItemAsync(keys.key, key.trim());
}

/** Deletes the key first, so a delete that fails part of the way leaves no key. */
export async function clearAiSetup(userId: string): Promise<void> {
  const keys = storageKeys(userId);
  await SecureStore.deleteItemAsync(keys.key);
  await SecureStore.deleteItemAsync(keys.provider);
  await SecureStore.deleteItemAsync(keys.model);
}
