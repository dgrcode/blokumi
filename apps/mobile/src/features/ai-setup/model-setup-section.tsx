import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Text, TextInput, View } from 'react-native';
import { APP_NAME } from '@workspace/shared/constants';
import {
  modelCatalog,
  modelProviderValues,
} from '@workspace/shared/schemas/model-catalog';
import type {
  ModelChoice,
  ModelProvider,
} from '@workspace/shared/types/model-catalog';
import { ButtonSecondary, QuickAddChip, SectionLabel } from '@/components/core';
import {
  aiSetupQueryKey,
  clearAiSetup,
  readAiSetup,
  readAiSetupSummary,
  saveAiSetup,
} from './ai-setup';

function firstChoiceFor(provider: ModelProvider): ModelChoice {
  return { provider, model: modelCatalog[provider].models[0]!.id };
}

function sameChoice(a: ModelChoice, b: ModelChoice) {
  return a.provider === b.provider && a.model === b.model;
}

/**
 * The model block of the AI setup screen: choose a provider and a model,
 * store an OpenRouter key on this device, and remove it.
 *
 * The key is never shown again once it is stored. Reading it back only to
 * display it would put a credential on screen for no gain, so a stored key is
 * shown masked and replacing it means typing a new one.
 */
export function ModelSetupSection({ userId }: { userId: string }) {
  const queryClient = useQueryClient();
  const stored = useQuery({
    queryKey: aiSetupQueryKey(userId),
    queryFn: () => readAiSetupSummary(userId),
  });

  /** The choice on screen after the user changes it. `null` shows the stored choice. */
  const [editedChoice, setChoice] = useState<ModelChoice | null>(null);
  const choice =
    editedChoice ??
    stored.data?.choice ??
    firstChoiceFor(modelProviderValues[0]);
  const [draftKey, setDraftKey] = useState('');
  const [error, setError] = useState<string | null>(null);

  const choiceChanged = stored.data
    ? !sameChoice(stored.data.choice, choice)
    : false;

  const afterWrite = async () => {
    setChoice(choice);
    setDraftKey('');
    setError(null);
    await queryClient.invalidateQueries({ queryKey: aiSetupQueryKey(userId) });
  };

  const showWriteError = (writeError: Error) => {
    setError(`The key was not saved on this device. ${writeError.message}`);
  };

  const save = useMutation({
    mutationFn: async () => {
      const key = draftKey.trim() || (await readAiSetup(userId))?.key;
      if (!key) throw new Error('Paste a key to save this setup.');
      await saveAiSetup(userId, { choice, key });
    },
    onSuccess: afterWrite,
    onError: showWriteError,
  });

  const remove = useMutation({
    mutationFn: () => clearAiSetup(userId),
    onSuccess: afterWrite,
    onError: showWriteError,
  });

  const busy = save.isPending || remove.isPending;
  const typedKey = draftKey.trim();
  const canSave = !busy && (typedKey.length > 0 || choiceChanged);

  const handleSave = () => {
    if (typedKey.length > 0 && typedKey.length < 12) {
      setError('That key looks too short. Paste the whole key.');
      return;
    }
    save.mutate();
  };

  const selectProvider = (provider: ModelProvider) => {
    if (provider === choice.provider) return;
    setChoice(firstChoiceFor(provider));
  };

  const entry = modelCatalog[choice.provider];
  const keyLabel = 'OpenRouter key';

  return (
    <View className='gap-4'>
      <Text className='type-caption-md text-muted-foreground'>
        The agent runs on your own key. {APP_NAME} stores it on this device only
        and never bills you for calls.
      </Text>

      <View className='gap-1'>
        <SectionLabel>Provider</SectionLabel>
        <View className='flex-row flex-wrap gap-2'>
          {modelProviderValues.map(provider => (
            <QuickAddChip
              key={provider}
              testID={`model-provider-${provider}`}
              label={modelCatalog[provider].label}
              active={provider === choice.provider}
              disabled={busy}
              onPress={() => selectProvider(provider)}
            />
          ))}
        </View>
      </View>

      <View className='gap-1'>
        <SectionLabel>Model</SectionLabel>
        <View className='flex-row flex-wrap gap-2'>
          {entry.models.map(({ id }) => (
            <QuickAddChip
              key={id}
              testID={`model-id-${id}`}
              label={id}
              active={id === choice.model}
              disabled={busy}
              onPress={() => setChoice({ ...choice, model: id })}
            />
          ))}
        </View>
      </View>

      <View className='gap-1'>
        <SectionLabel>{keyLabel}</SectionLabel>
        <View className='flex-row items-center gap-2'>
          <TextInput
            testID='model-key-input'
            accessibilityLabel={keyLabel}
            value={draftKey}
            onChangeText={value => {
              setDraftKey(value);
              setError(null);
            }}
            editable={!busy}
            autoCapitalize='none'
            autoCorrect={false}
            secureTextEntry
            placeholder={stored.data ? stored.data.maskedKey : 'Paste your key'}
            className='type-mono-md bg-soft-cloud text-foreground h-11 flex-1 px-3'
            placeholderTextColorClassName='accent-stone'
          />
          <ButtonSecondary
            testID='model-key-save'
            label={stored.data && typedKey.length > 0 ? 'Replace' : 'Save'}
            disabled={!canSave}
            onPress={handleSave}
          />
        </View>

        {error ? (
          <Text
            accessibilityRole='alert'
            className='type-caption-sm text-destructive'
          >
            {error}
          </Text>
        ) : stored.data && !choiceChanged ? (
          <View className='flex-row items-center justify-between gap-2'>
            <Text className='type-caption-sm text-muted-foreground flex-1'>
              Stored on this device as {stored.data.maskedKey}.
            </Text>
            <ButtonSecondary
              testID='model-key-clear'
              label='Remove'
              disabled={busy}
              onPress={() => remove.mutate()}
            />
          </View>
        ) : (
          <Text className='type-caption-sm text-muted-foreground'>
            The key stays on this phone. It is sent with a parse so the server
            can make the call, and it is never stored there.
          </Text>
        )}
      </View>
    </View>
  );
}
