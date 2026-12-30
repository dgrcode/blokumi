import { __keys, __reset, setItemAsync } from '@/__mocks__/expo-secure-store';
import {
  clearAiSetup,
  maskModelKey,
  readAiSetup,
  saveAiSetup,
} from '../ai-setup';

const luna = { provider: 'openai', model: 'gpt-6-luna' } as const;
const userId = 'user-1';

beforeEach(() => {
  __reset();
});

describe('maskModelKey', () => {
  it('shows the ends of a long key so it can be recognised', () => {
    expect(maskModelKey('AIzaSyB1234567890abcd')).toBe('AIza…abcd');
  });

  it('never shows any part of a key too short to split', () => {
    expect(maskModelKey('short')).toBe('••••••••');
    expect(maskModelKey('short')).not.toContain('s');
  });
});

describe('the stored setup', () => {
  it('is absent before anything is saved', async () => {
    await expect(readAiSetup(userId)).resolves.toBeNull();
  });

  it('comes back with the model choice it was saved with', async () => {
    await saveAiSetup(userId, { choice: luna, key: 'vck_1234567890abcd' });

    await expect(readAiSetup(userId)).resolves.toEqual({
      choice: luna,
      key: 'vck_1234567890abcd',
    });
  });

  it('loses the surrounding spaces of a pasted key', async () => {
    await saveAiSetup(userId, { choice: luna, key: '  vck_1234567890abcd \n' });

    await expect(readAiSetup(userId)).resolves.toMatchObject({
      key: 'vck_1234567890abcd',
    });
  });

  it('is namespaced per environment, under keys the keychain accepts', async () => {
    await saveAiSetup(userId, { choice: luna, key: 'vck_1234567890abcd' });

    for (const key of __keys()) {
      expect(key).toMatch(/^[A-Za-z0-9._-]+$/);
      expect(key).toContain('development');
    }
  });

  it('is gone after it is cleared', async () => {
    await saveAiSetup(userId, { choice: luna, key: 'vck_1234567890abcd' });
    await clearAiSetup(userId);

    await expect(readAiSetup(userId)).resolves.toBeNull();
    expect(__keys()).toHaveLength(0);
  });

  it('is treated as absent when the model is no longer one we offer', async () => {
    await saveAiSetup(userId, { choice: luna, key: 'vck_1234567890abcd' });
    await setItemAsync('blokumi.development.model.id.user-1', 'retired-model');

    await expect(readAiSetup(userId)).resolves.toBeNull();
  });

  it('belongs to one account', async () => {
    await saveAiSetup(userId, { choice: luna, key: 'vck_1234567890abcd' });

    await expect(readAiSetup('user-2')).resolves.toBeNull();
    await clearAiSetup('user-2');
    await expect(readAiSetup(userId)).resolves.toMatchObject({
      key: 'vck_1234567890abcd',
    });
  });
});
