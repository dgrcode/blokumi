import { useEffect, useRef, useState, type ReactNode } from 'react';
import { usePreventRemove } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import {
  Alert,
  Pressable,
  Text,
  TextInput,
  View,
  type TextInputInstance,
} from 'react-native';
import type { KeyboardAwareScrollViewRef } from 'react-native-keyboard-controller';
import {
  useAnimatedScrollHandler,
  useSharedValue,
} from 'react-native-reanimated';
import { parseDraftNumber } from '@/lib/draft-number';
import { cn } from '@/lib/utils';
import {
  BackButton,
  BarActionButton,
  CardTitle,
  CloseButton,
  KeyboardAwareScroll,
  MacroName,
  macroStyles,
  Screen,
  ScrollTitleBar,
} from '@/components/core';
import type { Product } from '@/db/schema';
import { MacrosHeading } from './macros-card';
import {
  formatProductTags,
  parseProductTags,
  tagsAfterRename,
} from './product-view';
import type { ProductFormValues } from './types';

type ProductFormDraft = {
  name: string;
  brand: string;
  calories: string;
  protein: string;
  carbs: string;
  fat: string;
  ingredients: string;
  tags: string;
};

type ProductFormField = keyof ProductFormDraft;

/** Replaces some fields of the form draft, as if the user typed them. A replaced name stays as a tag. */
export type ProductDraftFill = (values: Partial<ProductFormDraft>) => void;
type ProductFormErrors = Partial<Record<ProductFormField, string>>;

/** A per 100 g value as form text, with at most 2 decimals. */
export const nutritionText = (value: number) =>
  String(Math.round(value * 100) / 100);

export function productDraft(product?: Product): ProductFormDraft {
  return {
    name: product?.name ?? '',
    brand: product?.brand ?? '',
    calories: product ? nutritionText(product.caloriesKcalPer100g) : '',
    protein: product ? nutritionText(product.proteinGramsPer100g) : '',
    carbs: product ? nutritionText(product.carbohydrateGramsPer100g) : '',
    fat: product ? nutritionText(product.fatGramsPer100g) : '',
    ingredients: product?.ingredients ?? '',
    tags: formatProductTags(product?.tags ?? []),
  };
}

function validateDraft(draft: ProductFormDraft) {
  const errors: ProductFormErrors = {};
  const numericFields: ProductFormField[] = [
    'calories',
    'protein',
    'carbs',
    'fat',
  ];

  if (!draft.name.trim()) errors.name = 'Product name is required.';

  numericFields.forEach(field => {
    const value = draft[field].trim();
    if (!value) {
      errors[field] = 'Required.';
      return;
    }

    if (parseDraftNumber(value) === undefined) {
      errors[field] = 'Enter a number.';
    }
  });

  return errors;
}

function toProductFormValues(draft: ProductFormDraft): ProductFormValues {
  return {
    name: draft.name.trim(),
    brand: draft.brand.trim(),
    calories: parseDraftNumber(draft.calories)!,
    protein: parseDraftNumber(draft.protein)!,
    carbs: parseDraftNumber(draft.carbs)!,
    fat: parseDraftNumber(draft.fat)!,
    ingredients: draft.ingredients.trim(),
    tags: parseProductTags(draft.tags),
  };
}

function saveErrorMessage(error: unknown) {
  return error instanceof Error
    ? error.message
    : 'The product could not be saved. Try again.';
}

const nutritionRows = [
  {
    field: 'calories',
    label: 'Calories',
    unit: 'kcal',
    dotClassName: 'bg-data-calories',
  },
  {
    field: 'protein',
    label: 'Protein',
    unit: 'g',
    dotClassName: macroStyles.protein.fill,
  },
  {
    field: 'carbs',
    label: 'Carbs',
    unit: 'g',
    dotClassName: macroStyles.carbohydrate.fill,
  },
  {
    field: 'fat',
    label: 'Fat',
    unit: 'g',
    dotClassName: macroStyles.fat.fill,
  },
] as const;

/** A rounded card of the form. */
function FormCard({ children }: { children: ReactNode }) {
  return (
    <View className='bg-soft-cloud rounded-3xl px-4 py-1'>{children}</View>
  );
}

/**
 * One field of a card: the label on the left, the value on the right. A tap
 * anywhere on the row focuses the field.
 */
function FieldRow({
  label,
  dotClassName,
  testID,
  value,
  error,
  placeholder,
  unit,
  numeric = false,
  first = false,
  onChange,
}: {
  label: string;
  /** When set, a dot of this background class marks the label. */
  dotClassName?: string;
  testID: string;
  value: string;
  error?: string;
  placeholder: string;
  unit?: string;
  numeric?: boolean;
  first?: boolean;
  onChange: (value: string) => void;
}) {
  const input = useRef<TextInputInstance>(null);
  return (
    <Pressable
      accessible={false}
      onPress={() => input.current?.focus()}
      className={cn('gap-1 py-3', !first && 'border-border border-t')}
    >
      <View className='flex-row items-center gap-3'>
        <View className='w-24'>
          {dotClassName ? (
            <MacroName
              name={label}
              dotClassName={dotClassName}
              className='type-body-md'
            />
          ) : (
            <Text className='type-body-md text-foreground'>{label}</Text>
          )}
        </View>
        <TextInput
          ref={input}
          testID={testID}
          accessibilityLabel={label}
          accessibilityHint={error}
          className={cn(
            'type-input text-foreground min-w-0 flex-1 p-0',
            numeric && 'text-right tabular-nums'
          )}
          keyboardType={numeric ? 'decimal-pad' : 'default'}
          selectTextOnFocus={numeric}
          placeholder={placeholder}
          placeholderTextColorClassName='accent-stone'
          cursorColorClassName='accent-foreground'
          selectionColorClassName='accent-muted-foreground'
          value={value}
          onChangeText={onChange}
        />
        {unit ? (
          <Text className='type-input text-muted-foreground w-10'>{unit}</Text>
        ) : null}
      </View>
      {error ? (
        <Text
          testID={`${testID}-error`}
          className='type-caption-sm text-destructive'
        >
          {error}
        </Text>
      ) : null}
    </Pressable>
  );
}

export function ProductForm({
  screenTestID,
  title,
  initialDraft,
  onCancel,
  onSave,
  onSaved,
  renderScan,
  sheet = false,
}: {
  screenTestID: string;
  title: string;
  initialDraft: ProductFormDraft;
  /** Leaves the form. A leave with unsaved changes asks first. */
  onCancel: () => void;
  onSave: (values: ProductFormValues) => Product;
  /** Runs after the product is saved. */
  onSaved: (product: Product) => void | Promise<void>;
  /**
   * Renders at the end of the Macros card. Navigate away from the form inside
   * `leave` to skip the discard question.
   */
  renderScan?: (
    fill: ProductDraftFill,
    leave: (navigate: () => void) => void
  ) => ReactNode;
  /** Shows the form in a sheet: a close button in place of the back button, and no top safe-area inset. */
  sheet?: boolean;
}) {
  const [draft, setDraft] = useState(initialDraft);
  const [errors, setErrors] = useState<ProductFormErrors>({});
  const [isSaving, setIsSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const scrollY = useSharedValue(0);
  const onScroll = useAnimatedScrollHandler(event => {
    scrollY.set(event.contentOffset.y);
  });
  /** True while the form leaves on purpose, so the leave does not ask to discard. */
  const [leaving, setLeaving] = useState(false);
  /** True after a scan filled the form, also when it confirmed the same values. */
  const [filled, setFilled] = useState(false);
  const scroll = useRef<KeyboardAwareScrollViewRef>(null);

  const changed =
    filled ||
    (Object.keys(draft) as ProductFormField[]).some(
      field => draft[field] !== initialDraft[field]
    );

  useEffect(() => {
    if (saveError) scroll.current?.scrollToEnd();
  }, [saveError]);

  const disablePrevention = usePreventRemove(
    changed && !leaving,
    ({ repeat }) => {
      Alert.alert('Discard changes?', undefined, [
        { text: 'Keep editing', style: 'cancel' },
        {
          text: 'Discard',
          style: 'destructive',
          onPress: () => {
            setLeaving(true);
            repeat();
          },
        },
      ]);
    }
  );

  const allowLeave = () => {
    setLeaving(true);
    disablePrevention();
  };

  const leave = (navigate: () => void) => {
    allowLeave();
    navigate();
  };

  const updateField = (field: ProductFormField, value: string) => {
    setDraft(current => ({ ...current, [field]: value }));
    setErrors(current => {
      const next = { ...current };
      delete next[field];
      return next;
    });
    setSaveError(null);
  };

  const fill: ProductDraftFill = values => {
    setFilled(true);
    setDraft(current => ({
      ...current,
      ...values,
      ...(values.name
        ? {
            tags: formatProductTags(
              tagsAfterRename(
                parseProductTags(current.tags),
                current.name,
                values.name
              )
            ),
          }
        : {}),
    }));
    setErrors(current => {
      const next = { ...current };
      for (const field of Object.keys(values) as ProductFormField[]) {
        delete next[field];
      }
      return next;
    });
    setSaveError(null);
  };

  const submit = async () => {
    const nextErrors = validateDraft(draft);
    setErrors(nextErrors);

    if (Object.keys(nextErrors).length) return;

    setIsSaving(true);
    setSaveError(null);
    try {
      const product = onSave(toProductFormValues(draft));
      allowLeave();
      await onSaved(product);
    } catch (error) {
      setLeaving(false);
      setSaveError(saveErrorMessage(error));
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <Screen testID={screenTestID} withTopInset={!sheet}>
      <StatusBar style='light' />
      <View className='flex-1'>
        <KeyboardAwareScroll
          ref={scroll}
          className='flex-1'
          contentContainerClassName='gap-3 px-4 pt-20 pb-10'
          bottomOffset={136}
          keyboardShouldPersistTaps='handled'
          showsVerticalScrollIndicator={false}
          onScroll={onScroll}
          scrollEventThrottle={16}
        >
          <FormCard>
            <FieldRow
              first
              label='Name'
              testID='product-form-name'
              value={draft.name}
              error={errors.name}
              placeholder='e.g. cottage cheese'
              onChange={value => updateField('name', value)}
            />
            <FieldRow
              label='Brand'
              testID='product-form-brand'
              value={draft.brand}
              error={errors.brand}
              placeholder='Optional'
              onChange={value => updateField('brand', value)}
            />
            <FieldRow
              label='Tags'
              testID='product-form-tags'
              value={draft.tags}
              error={errors.tags}
              placeholder='Optional'
              onChange={value => updateField('tags', value)}
            />
          </FormCard>

          <View className='bg-soft-cloud gap-1 rounded-3xl px-4 pt-4 pb-4'>
            <View className='pb-1'>
              <MacrosHeading basis='per 100 g' />
            </View>
            <View>
              {nutritionRows.map((row, index) => (
                <FieldRow
                  key={row.field}
                  first={index === 0}
                  numeric
                  label={row.label}
                  dotClassName={row.dotClassName}
                  unit={row.unit}
                  testID={`product-form-${row.field}`}
                  value={draft[row.field]}
                  error={errors[row.field]}
                  placeholder='0'
                  onChange={value => updateField(row.field, value)}
                />
              ))}
            </View>
            {renderScan ? (
              <View className='pt-2'>{renderScan(fill, leave)}</View>
            ) : null}
          </View>

          <View className='bg-soft-cloud gap-2 rounded-3xl p-4'>
            <CardTitle>Ingredients</CardTitle>
            <TextInput
              testID='product-form-ingredients'
              accessibilityLabel='Ingredients'
              multiline
              textAlignVertical='top'
              placeholder='Optional, as printed on the pack'
              placeholderTextColorClassName='accent-stone'
              cursorColorClassName='accent-foreground'
              selectionColorClassName='accent-muted-foreground'
              className='type-input text-foreground min-h-32 p-0'
              value={draft.ingredients}
              onChangeText={value => updateField('ingredients', value)}
            />
          </View>

          {saveError ? (
            <Text
              testID='product-form-save-error'
              accessibilityRole='alert'
              className='type-caption-md text-destructive'
            >
              {saveError}
            </Text>
          ) : null}
        </KeyboardAwareScroll>
        <ScrollTitleBar
          leading={
            sheet ? (
              <CloseButton testID='product-form-cancel' onPress={onCancel} />
            ) : (
              <BackButton
                label='Back'
                testID='product-form-cancel'
                onPress={onCancel}
              />
            )
          }
          trailing={
            <BarActionButton
              label='Save'
              testID='product-form-save'
              disabled={!changed || isSaving}
              onPress={submit}
            />
          }
          title={title}
          scrollY={scrollY}
        />
      </View>
    </Screen>
  );
}
