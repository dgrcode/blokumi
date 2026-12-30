import { useCallback, useEffect, useRef, useState } from 'react';
import { useMutation, useQuery } from '@tanstack/react-query';
import { router } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { Flame } from 'lucide-react-native';
import {
  Alert,
  Pressable,
  Text,
  TextInput,
  View,
  type TextInputInstance,
} from 'react-native';
import Animated from 'react-native-reanimated';
import { fatBlockMultiplierValues } from '@workspace/shared/schemas/nutrition';
import type { FatBlockMultiplier } from '@workspace/shared/types/nutrition';
import { useSession } from '@/lib/auth';
import { generateId } from '@/lib/id';
import { useResetOnBlur } from '@/lib/use-reset-on-blur';
import { cn } from '@/lib/utils';
import {
  BackButton,
  ButtonPrimary,
  FilledIcon,
  KeyboardAvoider,
  Screen,
  ScreenMessage,
  ScrollTitleBar,
  useScrollTitle,
} from '@/components/core';
import { GlassSurface } from '@/components/core/glass-surface';
import { db } from '@/db';
import { getEffectiveTargets, saveTargets } from '@/db/queries/targets';
import {
  blockExplanation,
  dailyTargets,
  draftCalorieAmount,
  draftFromSaved,
  isSameDraft,
  validateTargets,
  type TargetsDraft,
} from './model';

function useTargetsData() {
  const session = useSession();
  const userId = session.data?.user.id;
  const query = useQuery({
    queryKey: ['nutrition', 'targets', userId],
    enabled: Boolean(userId),
    staleTime: 0,
    refetchOnMount: 'always',
    queryFn: () => {
      if (!userId) throw new Error('An authenticated user is required');
      const saved = getEffectiveTargets(db, { userId, at: new Date() });
      return { targets: dailyTargets(saved) };
    },
  });
  return { ...query, userId, sessionPending: session.isPending };
}

/** The large, centered input for the blocks per day. It opens the keyboard when it mounts. */
function BlocksInput({
  value,
  onChangeText,
}: {
  value: string;
  onChangeText: (value: string) => void;
}) {
  const input = useRef<TextInputInstance>(null);
  return (
    <View className='gap-3'>
      <Text className='type-body-sm text-muted-foreground text-center'>
        Blocks per day
      </Text>
      <TextInput
        ref={input}
        testID='targets-blocks-per-day'
        accessibilityLabel='Blocks per day'
        value={value}
        onChangeText={onChangeText}
        keyboardType='number-pad'
        autoFocus
        selectTextOnFocus
        // On iOS, `selectTextOnFocus` does not always select after a focus from code.
        onFocus={() =>
          requestAnimationFrame(() =>
            input.current?.setSelection(0, value.length)
          )
        }
        maxLength={4}
        className='type-numeric-xl text-foreground w-full py-0 text-center tabular-nums'
        cursorColorClassName='accent-foreground'
        selectionColorClassName='accent-muted-foreground'
      />
    </View>
  );
}

/** The time without a change after which a summary shows a new text. */
const summaryDelayMs = 500;

/**
 * Returns `text` after it stays the same for `summaryDelayMs`. Keeps the last
 * text while `text` is undefined.
 */
function useSettledText(text: string | undefined) {
  const [settled, setSettled] = useState(text);
  useEffect(() => {
    if (text === undefined) return;
    const timeout = setTimeout(() => setSettled(text), summaryDelayMs);
    return () => clearTimeout(timeout);
  }, [text]);
  return settled;
}

function CaloriesLabel({ amount }: { amount: string | undefined }) {
  const settled = useSettledText(amount);
  return (
    <View className='flex-row items-center gap-1.5 self-center'>
      <FilledIcon as={Flame} className='text-warning size-5' />
      <Text
        testID='targets-blocks-calories'
        className='type-heading-md text-foreground tabular-nums'
      >
        {settled} <Text className='text-muted-foreground'>kcal</Text>
      </Text>
    </View>
  );
}

/** The fat multiplier options, as a row of circles. */
function FatMultiplierPicker({
  value,
  onChange,
}: {
  value: FatBlockMultiplier;
  onChange: (value: FatBlockMultiplier) => void;
}) {
  return (
    <View className='items-center gap-3'>
      <Text className='type-body-sm text-muted-foreground'>Fat multiplier</Text>
      <View className='flex-row gap-3'>
        {fatBlockMultiplierValues.map(multiplier => {
          const active = value === multiplier;
          return (
            <Pressable
              key={multiplier}
              testID={`targets-fat-multiplier-${multiplier}`}
              accessibilityRole='button'
              accessibilityLabel={`Fat multiplier ${multiplier}`}
              accessibilityState={{ selected: active }}
              onPress={() => onChange(multiplier)}
              className={cn(
                'size-12 items-center justify-center rounded-full border active:scale-95 active:opacity-80',
                active
                  ? 'bg-primary border-primary'
                  : 'bg-background border-border'
              )}
            >
              <Text
                className={cn(
                  'type-body-strong tabular-nums',
                  active ? 'text-primary-foreground' : 'text-foreground'
                )}
              >
                ×{multiplier}
              </Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

/** Edits the blocks per day and the fat multiplier. */
export function TargetsScreen() {
  const { scrollY, onScroll } = useScrollTitle();
  const query = useTargetsData();
  /** The targets after the user changes them. `null` shows the saved targets. */
  const [editedDraft, setEditedDraft] = useState<TargetsDraft | null>(null);
  const draft =
    editedDraft ?? (query.data ? draftFromSaved(query.data.targets) : null);
  const [error, setError] = useState<string | null>(null);
  useResetOnBlur(
    useCallback(() => {
      setEditedDraft(null);
      setError(null);
    }, [])
  );

  const save = useMutation({
    mutationFn: async (current: TargetsDraft) => {
      if (!query.userId) throw new Error('An authenticated user is required');
      const result = validateTargets(current);
      if (!result.ok) throw new Error(result.error);
      saveTargets(db, {
        id: generateId(),
        userId: query.userId,
        effectiveFrom: new Date(),
        targets: result.targets,
      });
    },
  });

  const close = () => {
    if (router.canGoBack()) router.back();
    else router.replace('/settings');
  };

  const handleSave = async () => {
    if (!draft) return;
    setError(null);
    try {
      await save.mutateAsync(draft);
    } catch (saveError) {
      setError(
        saveError instanceof Error
          ? saveError.message
          : 'Targets were not saved.'
      );
      return;
    }
    close();
  };

  const header = (
    <ScrollTitleBar
      leading={<BackButton label='Back' onPress={close} />}
      title='Targets'
      scrollY={scrollY}
      trailing={
        draft ? (
          <Pressable
            testID='targets-blocks-help'
            accessibilityRole='button'
            accessibilityLabel='What is a block?'
            onPress={() =>
              Alert.alert('What is a block?', blockExplanation(draft))
            }
            className='size-11 items-center justify-center rounded-full active:opacity-70'
          >
            <GlassSurface floating />
            <Text className='type-heading-md text-foreground'>?</Text>
          </Pressable>
        ) : undefined
      }
    />
  );

  if (query.sessionPending || (query.userId && query.isPending)) {
    return (
      <Screen testID='targets-screen' withBottomInset>
        <StatusBar style='light' />
        <View className='flex-1'>
          <ScreenMessage
            testID='targets-loading'
            title='Reading targets…'
            description='Targets are coming from this device.'
          />
          {header}
        </View>
      </Screen>
    );
  }

  if (query.error || !draft) {
    return (
      <Screen testID='targets-screen' withBottomInset>
        <StatusBar style='light' />
        <View className='flex-1'>
          <ScreenMessage
            testID='targets-load-error'
            title='Targets could not be read.'
            description='The local database is still intact. Try reading it again.'
            actionLabel='Try again'
            onAction={() => query.refetch()}
          />
          {header}
        </View>
      </Screen>
    );
  }

  const update = (change: (current: TargetsDraft) => TargetsDraft) =>
    setEditedDraft(current => change(current ?? draft));

  const saveError = error ? (
    <Text
      testID='targets-save-error'
      accessibilityRole='alert'
      className='type-caption-md text-foreground text-center'
    >
      {error}
    </Text>
  ) : null;

  return (
    <Screen testID='targets-screen' withBottomInset>
      <StatusBar style='light' />
      <KeyboardAvoider behavior='padding' className='flex-1'>
        <Animated.ScrollView
          className='flex-1'
          contentContainerClassName='grow gap-6 px-4 pt-24 pb-4'
          onScroll={onScroll}
          scrollEventThrottle={16}
          keyboardShouldPersistTaps='handled'
          showsVerticalScrollIndicator={false}
        >
          <View className='flex-1 gap-8 pt-4'>
            <BlocksInput
              value={draft.blocksPerDay}
              onChangeText={blocksPerDay =>
                update(current => ({ ...current, blocksPerDay }))
              }
            />
            <FatMultiplierPicker
              value={draft.fatMultiplier}
              onChange={fatMultiplier =>
                update(current => ({ ...current, fatMultiplier }))
              }
            />
            <CaloriesLabel amount={draftCalorieAmount(draft)} />
            {saveError}
          </View>
          <ButtonPrimary
            label={save.isPending ? 'Saving…' : 'Save'}
            onPress={handleSave}
            disabled={
              save.isPending ||
              (query.data &&
                isSameDraft(draft, draftFromSaved(query.data.targets)))
            }
            testID='save-targets-button'
            className='self-center'
          />
        </Animated.ScrollView>
        {header}
      </KeyboardAvoider>
    </Screen>
  );
}
