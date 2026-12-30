import { useEffect, useRef, useState, type ReactNode } from 'react';
import { CameraView, useCameraPermissions } from 'expo-camera';
import { Merge, ScanBarcode } from 'lucide-react-native';
import {
  ActivityIndicator,
  Alert,
  Linking,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  Text,
  View,
} from 'react-native';
import { withUniwind } from 'uniwind';
import { APP_NAME } from '@workspace/shared/constants';
import { mockServicesActive } from '@/lib/mock-fetch';
import { sharesMeals } from '@/lib/privacy-choices';
import { trpc } from '@/lib/trpc';
import { cn, tryOr } from '@/lib/utils';
import {
  BackButton,
  ButtonPrimary,
  ButtonSecondary,
  MacroName,
  macroStyles,
} from '@/components/core';
import {
  BottomSheet,
  type BottomSheetAction,
} from '@/components/ui/bottom-sheet';
import { Icon } from '@/components/ui/icon';
import { db } from '@/db';
import {
  countProductUses,
  listProductsWithBarcode,
} from '@/db/queries/products';
import type { Product } from '@/db/schema';
import { NutritionChange } from './nutrition-change';
import {
  lookupBarcode,
  searchOpenFoodFacts,
  type OpenFoodFactsProduct,
} from './open-food-facts';
import { nutritionText, type ProductDraftFill } from './product-form';
import { ProductSearchField, ProductSearchResultRow } from './product-list';
import { needsVerification } from './product-view';
import {
  mergeScannedProduct,
  type ConfirmedScan,
  type ProductScanMethod,
} from './repository';
import type { NutritionPer100g } from './types';

const Camera = withUniwind(CameraView);

const barcodeTypes = ['ean13', 'ean8', 'upc_a', 'upc_e'] as const;

/**
 * Mock mode only. Sends a typed barcode to the scanner as if the camera read
 * it.
 */
function TestBarcodeField({ onSubmit }: { onSubmit: (code: string) => void }) {
  const [code, setCode] = useState('');
  return (
    <ProductSearchField
      testID='product-scan-test-barcode'
      label='Test barcode'
      value={code}
      onChangeText={setCode}
      onSubmitEditing={() => code.trim() && onSubmit(code.trim())}
      placeholder='Test barcode'
      className='border-border border bg-transparent'
    />
  );
}

/** The saved values that a scan is compared with. */
interface ScanTarget {
  id: string;
  name: string;
  brand: string | null;
  nutrition: NutritionPer100g;
}

export function ProductScanButton({
  onPress,
  disabled,
  testID,
  className,
}: {
  onPress: () => void;
  disabled?: boolean;
  testID?: string;
  className?: string;
}) {
  return (
    <Pressable
      testID={testID}
      accessibilityRole='button'
      accessibilityLabel='Scan barcode'
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      className={cn(
        'bg-soft-cloud size-12 items-center justify-center rounded-full active:scale-95 active:opacity-80 disabled:opacity-40',
        className
      )}
    >
      <Icon as={ScanBarcode} className='text-foreground size-5' />
    </Pressable>
  );
}

type CameraStatus =
  | { kind: 'scanning' }
  | { kind: 'looking_up'; code: string }
  | { kind: 'failed'; message: string; searchHint: string | null };

/** The status of a search submitted in the scanner. */
type SearchStatus =
  | { kind: 'idle' }
  | { kind: 'loading' }
  | { kind: 'failed' }
  | { kind: 'complete'; results: OpenFoodFactsProduct[] };

function SearchResults({
  results,
  onPick,
  disabled,
}: {
  results: OpenFoodFactsProduct[];
  onPick: (product: OpenFoodFactsProduct) => void;
  disabled?: boolean;
}) {
  if (results.length === 0) {
    return (
      <Text
        accessibilityLiveRegion='polite'
        className='type-body-md text-muted-foreground px-1 pt-1'
      >
        No matching products
      </Text>
    );
  }

  return (
    <View>
      <Text className='type-caption-md text-muted-foreground px-1 pb-1 text-right'>
        {results.some(product => product.soldInMilliliters)
          ? 'Per 100 g / 100 ml'
          : 'Per 100 g'}
      </Text>
      {results.map(product => (
        <ProductSearchResultRow
          key={product.code}
          testID={`product-scan-result-${product.code}`}
          name={product.name}
          descriptor={product.brand}
          kcal={product.nutritionPer100g.calories}
          disabled={disabled}
          onPress={() => onPick(product)}
        />
      ))}
    </View>
  );
}

/**
 * A full-screen camera that reads a barcode and looks it up on Open Food
 * Facts, with a search by name as the alternative. Calls `onFound` with a
 * product that has all four values per 100 g, and shows a checking state until
 * `onFound` completes. `onDismissed` runs when the modal is fully closed.
 */
function ProductScanModal({
  visible,
  onClose,
  onFound,
  onDismissed,
}: {
  visible: boolean;
  onClose: () => void;
  onFound: (
    product: OpenFoodFactsProduct,
    method: ProductScanMethod
  ) => void | Promise<void>;
  onDismissed: () => void;
}) {
  const [permission, requestPermission] = useCameraPermissions();
  const [mode, setMode] = useState<'camera' | 'search'>('camera');
  const [status, setStatus] = useState<CameraStatus>({ kind: 'scanning' });
  const [query, setQuery] = useState('');
  const [searchStatus, setSearchStatus] = useState<SearchStatus>({
    kind: 'idle',
  });
  const [checking, setChecking] = useState(false);
  const activeSearch = useRef<ReturnType<typeof searchOpenFoodFacts> | null>(
    null
  );
  const locked = useRef(false);
  const delivered = useRef(false);

  const changeQuery = (value: string) => {
    activeSearch.current = null;
    setQuery(value);
    setSearchStatus({ kind: 'idle' });
  };

  const reset = () => {
    locked.current = false;
    delivered.current = false;
    setMode('camera');
    setStatus({ kind: 'scanning' });
    changeQuery('');
    setChecking(false);
  };

  const close = () => {
    reset();
    onClose();
  };

  useEffect(() => {
    if (visible) reset();
  }, [visible]);

  const found = async (
    product: OpenFoodFactsProduct,
    method: ProductScanMethod
  ) => {
    if (delivered.current) return;
    delivered.current = true;
    locked.current = true;
    setChecking(true);
    try {
      await onFound(product, method);
    } finally {
      setChecking(false);
    }
  };

  const openSearch = (hint: string | null) => {
    changeQuery(hint ?? '');
    setMode('search');
  };

  const handleBarcode = async (code: string) => {
    if (locked.current) return;
    locked.current = true;
    setStatus({ kind: 'looking_up', code });
    let lookup: Awaited<ReturnType<typeof lookupBarcode>>;
    try {
      lookup = await lookupBarcode(code);
    } catch {
      setStatus({
        kind: 'failed',
        message: 'Open Food Facts could not be reached. Try again.',
        searchHint: null,
      });
      return;
    }
    if (lookup.status === 'found') {
      await found(lookup.product, 'barcode_scan');
      return;
    }
    setStatus({
      kind: 'failed',
      message:
        lookup.status === 'incomplete'
          ? `Open Food Facts knows ${code}, but its nutrition values are incomplete.`
          : `Open Food Facts does not know ${code}.`,
      searchHint: lookup.status === 'incomplete' ? lookup.name : null,
    });
  };

  const scanAgain = () => {
    locked.current = false;
    setStatus({ kind: 'scanning' });
  };

  const search = async () => {
    if (!query.trim() || activeSearch.current) return;
    const request = searchOpenFoodFacts(query);
    activeSearch.current = request;
    setSearchStatus({ kind: 'loading' });
    try {
      const results = await request;
      if (activeSearch.current === request) {
        setSearchStatus({ kind: 'complete', results });
      }
    } catch {
      if (activeSearch.current === request) {
        setSearchStatus({ kind: 'failed' });
      }
    } finally {
      if (activeSearch.current === request) activeSearch.current = null;
    }
  };

  const cameraBody = () => {
    if (!permission) {
      return <ActivityIndicator colorClassName='accent-foreground' />;
    }
    if (!permission.granted) {
      return (
        <View className='gap-4 px-4'>
          <Text className='type-body-md text-foreground'>
            {APP_NAME} needs the camera to read the barcode.
          </Text>
          {permission.canAskAgain ? (
            <ButtonPrimary
              testID='product-scan-allow-camera'
              label='Allow camera'
              onPress={requestPermission}
            />
          ) : (
            <ButtonPrimary
              testID='product-scan-open-settings'
              label='Open settings'
              onPress={() => Linking.openSettings()}
            />
          )}
        </View>
      );
    }
    return (
      <View className='gap-4'>
        <View className='bg-soft-cloud mx-4 aspect-square overflow-hidden rounded-3xl'>
          <Camera
            className='flex-1'
            facing='back'
            barcodeScannerSettings={{ barcodeTypes: [...barcodeTypes] }}
            onBarcodeScanned={
              status.kind === 'scanning'
                ? result => handleBarcode(result.data)
                : undefined
            }
          />
        </View>
        <View className='gap-3 px-4'>
          {status.kind === 'scanning' ? (
            <Text className='type-caption-md text-muted-foreground text-center'>
              Point the camera at the barcode
            </Text>
          ) : null}
          {status.kind === 'scanning' && mockServicesActive ? (
            <TestBarcodeField onSubmit={handleBarcode} />
          ) : null}
          {status.kind === 'looking_up' ? (
            <Text className='type-caption-md text-muted-foreground text-center'>
              {checking
                ? `Checking ${status.code}…`
                : `Looking up ${status.code}…`}
            </Text>
          ) : null}
          {status.kind === 'failed' ? (
            <>
              <Text
                accessibilityRole='alert'
                className='type-caption-md text-foreground text-center'
              >
                {status.message}
              </Text>
              <ButtonSecondary
                testID='product-scan-again'
                label='Scan again'
                onPress={scanAgain}
              />
            </>
          ) : null}
        </View>
      </View>
    );
  };

  return (
    <Modal
      visible={visible}
      animationType='slide'
      presentationStyle='fullScreen'
      onRequestClose={close}
      onDismiss={onDismissed}
    >
      <View
        testID='product-scan-screen'
        className='bg-background pt-safe flex-1'
      >
        <View className='flex-row items-center px-4 pt-5 pb-4'>
          <View
            pointerEvents='box-none'
            className='absolute inset-x-24 top-5 bottom-4 justify-center'
          >
            <Text
              accessibilityRole='header'
              numberOfLines={1}
              className='type-body-strong text-foreground text-center'
            >
              {mode === 'camera' ? 'Scan barcode' : 'Find by name'}
            </Text>
          </View>
          <BackButton label='Close scanner' onPress={close} />
        </View>

        {mode === 'camera' ? (
          <View className='pb-safe flex-1 gap-6'>
            {cameraBody()}
            <ButtonSecondary
              label='Find by name'
              className='self-center'
              testID='product-scan-find-by-name'
              onPress={() =>
                openSearch(status.kind === 'failed' ? status.searchHint : null)
              }
            />
          </View>
        ) : (
          <View className='flex-1'>
            <View className='absolute inset-x-0 top-0 z-10 flex-row items-center gap-2 px-4 pb-4'>
              <View
                pointerEvents='none'
                className='from-background via-background/90 to-background/0 absolute inset-0 bg-linear-to-b'
              />
              <ProductSearchField
                testID='product-scan-search'
                label='Search Open Food Facts'
                value={query}
                onChangeText={changeQuery}
                onSubmitEditing={search}
                autoFocus
                placeholder='Try “Heinz ketchup”'
                className='border-border min-w-0 flex-1 border bg-transparent'
              />
              <ProductScanButton
                testID='product-scan-back-to-camera'
                onPress={() => {
                  changeQuery('');
                  scanAgain();
                  setMode('camera');
                }}
              />
            </View>
            <ScrollView
              className='flex-1'
              contentContainerClassName='gap-4 px-4 pt-16 pb-safe-offset-10'
              keyboardShouldPersistTaps='handled'
            >
              {searchStatus.kind === 'loading' || checking ? (
                <ActivityIndicator colorClassName='accent-foreground' />
              ) : null}
              {searchStatus.kind === 'failed' ? (
                <Text
                  accessibilityRole='alert'
                  className='type-caption-md text-foreground'
                >
                  Open Food Facts could not be reached. Try again.
                </Text>
              ) : null}
              {searchStatus.kind === 'complete' ? (
                <SearchResults
                  results={searchStatus.results}
                  onPick={product => found(product, 'open_food_facts_search')}
                  disabled={checking}
                />
              ) : null}
            </ScrollView>
          </View>
        )}
      </View>
    </Modal>
  );
}

function CompareRow({
  label,
  dotClassName,
  current,
  scanned,
  unit,
  first = false,
}: {
  label: string;
  dotClassName: string;
  current?: number;
  scanned: number;
  unit: string;
  first?: boolean;
}) {
  const before = current === undefined ? undefined : nutritionText(current);
  const after = nutritionText(scanned);
  return (
    <View
      className={cn(
        'flex-row items-center gap-2 py-2',
        !first && 'border-border border-t'
      )}
    >
      <View className='flex-1'>
        <MacroName
          name={label}
          dotClassName={dotClassName}
          className='type-body-md'
        />
      </View>
      <NutritionChange
        before={before === after ? undefined : before}
        after={after}
        unit={unit}
        className='text-right'
      />
    </View>
  );
}

function ScannedHeading({ scanned }: { scanned: OpenFoodFactsProduct }) {
  return (
    <View className='gap-1'>
      <Text
        accessibilityRole='header'
        className='type-heading-lg text-foreground'
      >
        {scanned.name}
      </Text>
      {scanned.brand ? (
        <Text className='type-caption-md text-muted-foreground'>
          {scanned.brand}
        </Text>
      ) : null}
    </View>
  );
}

function CompareContent({
  target,
  scanned,
}: {
  target?: ScanTarget;
  scanned: OpenFoodFactsProduct;
}) {
  return (
    <View testID='product-scan-compare' className='gap-4'>
      <ScannedHeading scanned={scanned} />

      <View>
        <Text className='type-caption-md text-muted-foreground text-right'>
          {scanned.soldInMilliliters ? 'per 100 g / 100 ml' : 'per 100 g'}
        </Text>
        <CompareRow
          first
          label='Calories'
          dotClassName='bg-data-calories'
          unit='kcal'
          current={target?.nutrition.calories}
          scanned={scanned.nutritionPer100g.calories}
        />
        <CompareRow
          label='Protein'
          dotClassName={macroStyles.protein.fill}
          unit='g'
          current={target?.nutrition.protein}
          scanned={scanned.nutritionPer100g.protein}
        />
        <CompareRow
          label='Carbs'
          dotClassName={macroStyles.carbohydrate.fill}
          unit='g'
          current={target?.nutrition.carbs}
          scanned={scanned.nutritionPer100g.carbs}
        />
        <CompareRow
          label='Fat'
          dotClassName={macroStyles.fat.fill}
          unit='g'
          current={target?.nutrition.fat}
          scanned={scanned.nutritionPer100g.fat}
        />
      </View>

      {scanned.soldInMilliliters ? (
        <Text
          testID='product-scan-ml-hint'
          className='type-caption-sm text-muted-foreground'
        >
          Check the package label. The found values may be per 100 ml.
        </Text>
      ) : null}
    </View>
  );
}

function MismatchContent({
  target,
  scanned,
}: {
  target?: ScanTarget;
  scanned: OpenFoodFactsProduct;
}) {
  return (
    <View testID='product-scan-mismatch' className='gap-3'>
      <Text
        accessibilityRole='alert'
        className='type-heading-md text-foreground'
      >
        Is this the same product?
      </Text>
      {target ? (
        <View className='gap-0.5'>
          <Text className='type-caption-md text-muted-foreground'>
            Saved product
          </Text>
          <Text className='type-body-strong text-foreground'>
            {target.name}
          </Text>
          {target.brand ? (
            <Text className='type-caption-md text-muted-foreground'>
              {target.brand}
            </Text>
          ) : null}
        </View>
      ) : null}
      <View className='border-border gap-0.5 border-t pt-3'>
        <Text className='type-caption-md text-muted-foreground'>
          Found product
        </Text>
        <Text className='type-body-strong text-foreground'>{scanned.name}</Text>
        {scanned.brand ? (
          <Text className='type-caption-md text-muted-foreground'>
            {scanned.brand}
          </Text>
        ) : null}
      </View>
    </View>
  );
}

function DuplicateContent({
  target,
  duplicate,
  useCount,
}: {
  target?: ScanTarget;
  duplicate: Product;
  useCount: number;
}) {
  return (
    <View testID='product-scan-duplicate' className='gap-3'>
      <View className='flex-row items-center gap-2'>
        <Icon as={Merge} className='text-warning size-5' />
        <Text
          accessibilityRole='alert'
          className='type-heading-md text-warning'
        >
          Potential duplicate
        </Text>
      </View>
      <Text className='type-body-md text-foreground'>
        The product found is already stored as “{duplicate.name}”.
      </Text>
      {target ? (
        <Text className='type-caption-md text-muted-foreground'>
          Merge keeps “{duplicate.name}” and archives “{target.name}”.
          {useCount > 0
            ? ` Its ${useCount} logged ${useCount === 1 ? 'product moves' : 'products move'} to “${duplicate.name}” and ${useCount === 1 ? 'uses' : 'use'} its values.`
            : ''}
        </Text>
      ) : null}
    </View>
  );
}

type FlowStep = 'mismatch' | 'duplicate' | 'compare';

interface FoundProduct {
  product: OpenFoodFactsProduct;
  method: ProductScanMethod;
  same: boolean;
  /** The saved product with the same barcode. Undefined when there is none. */
  duplicate?: Product;
  /** The number of logged entry products of the target. */
  useCount: number;
}

function firstStep(found: FoundProduct): FlowStep {
  if (!found.same) return 'mismatch';
  return found.duplicate ? 'duplicate' : 'compare';
}

/** A verified product first, because a merge keeps the duplicate. */
function pickDuplicate(products: Product[]) {
  return products.find(product => !needsVerification(product)) ?? products[0];
}

/**
 * The scan flow for one product: the scanner, then a sheet. The sheet asks
 * the user to confirm a product that the decision model does not match with
 * `target`. Then it offers to merge `target` into a saved product with the
 * same barcode. Then it compares the Open Food Facts values with `target`.
 *
 * Without `target`, the scan passes the values directly to the caller. If a
 * saved product shares its barcode, the sheet lets the user open it or keep
 * the new product separate.
 *
 * Calls `onConfirm` with the values to use. Calls `onUseSaved` with the saved
 * product ID after a merge or when the user chooses to open it.
 */
export function ProductScanFlow({
  visible,
  userId,
  target,
  onClose,
  onConfirm,
  onUseSaved,
}: {
  visible: boolean;
  userId: string;
  target?: ScanTarget;
  onClose: () => void;
  onConfirm: (scan: ConfirmedScan) => void | Promise<void>;
  onUseSaved: (productId: string) => void;
}) {
  const decideSameProduct = trpc.decisions.sameProduct.useMutation();
  const [pending, setPending] = useState<FoundProduct & { step: FlowStep }>();
  const found = useRef<FoundProduct>(undefined);

  const openSheet = () => {
    if (!found.current) return;
    setPending({ ...found.current, step: firstStep(found.current) });
    found.current = undefined;
  };

  const closeScanner = async (
    product: OpenFoodFactsProduct,
    method: ProductScanMethod
  ) => {
    const duplicates = tryOr(
      () =>
        listProductsWithBarcode(db, {
          userId,
          barcode: product.code,
          excludeId: target?.id,
        }),
      []
    );
    const useCount = target
      ? tryOr(() => countProductUses(db, { userId, productId: target.id }), 0)
      : 0;
    const same = target
      ? await decideSameProduct
          .mutateAsync({
            saved: { name: target.name, brand: target.brand },
            found: { name: product.name, brand: product.brand },
            shareMeals: sharesMeals(userId),
          })
          .then(decision => decision.same)
          .catch(() => true)
      : true;
    const duplicate = pickDuplicate(duplicates);
    if (!target && !duplicate) {
      onClose();
      await onConfirm({ product, method });
      return;
    }
    found.current = {
      product,
      method,
      same,
      duplicate,
      useCount,
    };
    onClose();
    // iOS cannot present the sheet modal while the scanner modal is still
    // closing, so iOS waits for `onDismiss`. Android has no `onDismiss`.
    if (Platform.OS !== 'ios') openSheet();
  };

  const merge = (
    mergeId: string,
    keepId: string,
    method: ProductScanMethod
  ) => {
    try {
      mergeScannedProduct(userId, { keepId, mergeId, method });
    } catch {
      Alert.alert('Error', 'The products were not merged.');
      return;
    }
    onUseSaved(keepId);
  };

  const sheet = (): {
    content: ReactNode;
    actions: BottomSheetAction[];
  } | null => {
    if (!pending) return null;
    const { step, product, method, duplicate } = pending;
    const goTo = (next: FlowStep) => setPending({ ...pending, step: next });

    if (step === 'mismatch') {
      return {
        content: <MismatchContent target={target} scanned={product} />,
        actions: [
          {
            label: 'Same product',
            keepOpen: true,
            onPress: () => goTo(duplicate ? 'duplicate' : 'compare'),
          },
        ],
      };
    }
    if (step === 'duplicate' && duplicate) {
      return {
        content: (
          <DuplicateContent
            target={target}
            duplicate={duplicate}
            useCount={pending.useCount}
          />
        ),
        actions: [
          target
            ? {
                label: 'Merge',
                onPress: () => merge(target.id, duplicate.id, method),
              }
            : {
                label: 'Open saved product',
                onPress: () => onUseSaved(duplicate.id),
              },
          {
            label: 'Keep separate',
            keepOpen: Boolean(target),
            onPress: () =>
              target ? goTo('compare') : onConfirm({ product, method }),
          },
        ],
      };
    }
    return {
      content: <CompareContent target={target} scanned={product} />,
      actions: [
        {
          label: 'Use these values',
          onPress: () => onConfirm({ product, method }),
        },
      ],
    };
  };
  const current = sheet();

  return (
    <>
      <ProductScanModal
        visible={visible}
        onClose={onClose}
        onFound={closeScanner}
        onDismissed={openSheet}
      />
      {current ? (
        <BottomSheet
          visible
          contentClassName='rounded-3xl'
          content={dismiss => (
            <View className='gap-5 p-5'>
              {current.content}
              <View className='gap-2'>
                {current.actions.map((action, index) => {
                  const Button = index === 0 ? ButtonPrimary : ButtonSecondary;
                  return (
                    <Button
                      key={action.label}
                      label={action.label}
                      onPress={() =>
                        action.keepOpen
                          ? action.onPress?.()
                          : dismiss(action.onPress)
                      }
                    />
                  );
                })}
                <ButtonSecondary
                  label='Cancel'
                  className='bg-transparent'
                  onPress={() => dismiss()}
                />
              </View>
            </View>
          )}
          onClose={() => setPending(undefined)}
        />
      ) : null}
    </>
  );
}

/**
 * The scan button and the scan flow for `ProductForm`. An accepted scan fills
 * the form and then calls `onConfirm`. See `ProductScanFlow` for `target`.
 */
export function ProductFormScan({
  testID,
  userId,
  target,
  fill,
  onConfirm,
  onUseSaved,
}: {
  testID: string;
  userId: string;
  target?: ScanTarget;
  fill: ProductDraftFill;
  onConfirm: (scan: ConfirmedScan) => void;
  onUseSaved: (productId: string) => void;
}) {
  const [scanning, setScanning] = useState(false);

  return (
    <>
      <Pressable
        testID={testID}
        accessibilityRole='button'
        onPress={() => setScanning(true)}
        className='bg-secondary h-12 flex-row items-center justify-center gap-2 rounded-full active:opacity-70'
      >
        <Icon as={ScanBarcode} className='text-foreground size-5' />
        <Text className='type-body-md text-foreground'>Scan barcode</Text>
      </Pressable>
      <ProductScanFlow
        visible={scanning}
        userId={userId}
        target={target}
        onClose={() => setScanning(false)}
        onUseSaved={onUseSaved}
        onConfirm={confirmed => {
          onConfirm(confirmed);
          const { name, brand, nutritionPer100g } = confirmed.product;
          fill({
            calories: nutritionText(nutritionPer100g.calories),
            protein: nutritionText(nutritionPer100g.protein),
            carbs: nutritionText(nutritionPer100g.carbs),
            fat: nutritionText(nutritionPer100g.fat),
            name,
            ...(brand ? { brand } : {}),
          });
        }}
      />
    </>
  );
}
