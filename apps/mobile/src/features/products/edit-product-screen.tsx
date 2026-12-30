import { useCallback, useState } from 'react';
import { router, useLocalSearchParams } from 'expo-router';
import { Platform, Text, View } from 'react-native';
import { useResetOnBlur } from '@/lib/use-reset-on-blur';
import { tryOr } from '@/lib/utils';
import {
  ButtonPrimary,
  ButtonSecondary,
  Screen,
  ScreenMessage,
} from '@/components/core';
import { BottomSheet } from '@/components/ui';
import { db } from '@/db';
import { listOutdatedEntryProducts } from '@/db/queries/products';
import { dismissToPage } from '@/features/tab-pager/page-store';
import { productDraft, ProductForm } from './product-form';
import { ProductFormScan } from './product-scan';
import { nutritionOf } from './product-view';
import { updateExistingProduct, type ConfirmedScan } from './repository';
import { useProductDetail } from './use-product-detail';

/** The root stack shows this route as a `modal`. React Native Screens shows a `modal` as a sheet on iOS only, and full screen on Android. */
const sheet = Platform.OS === 'ios';

export function EditProductScreen() {
  const params = useLocalSearchParams<{ id?: string }>();
  const { session, userId, query } = useProductDetail(params.id);
  const [review, setReview] = useState<{ productId: string; count: number }>();
  const [formKey, setFormKey] = useState(0);
  const [scan, setScan] = useState<ConfirmedScan>();

  useResetOnBlur(
    useCallback(() => {
      setFormKey(current => current + 1);
      setScan(undefined);
    }, [])
  );

  const backToProduct = (productId: string) => {
    if (router.canGoBack()) router.back();
    else
      router.replace({ pathname: '/product/[id]', params: { id: productId } });
  };

  if (session.isPending || (userId && query.isPending)) {
    return (
      <Screen testID='edit-product-screen' withTopInset={!sheet}>
        <ScreenMessage
          testID='edit-product-loading'
          title='Reading the product…'
          description='The product is coming from this device.'
        />
      </Screen>
    );
  }

  const product = query.data?.product;
  if (!product) {
    const retryable = Boolean(userId && query.error);
    return (
      <Screen testID='edit-product-screen' withTopInset={!sheet}>
        <ScreenMessage
          testID={query.error ? 'edit-product-error' : 'edit-product-not-found'}
          title={query.error ? 'Product unavailable' : 'Product not found'}
          description={
            !userId
              ? 'Sign in to edit this product.'
              : query.error
                ? 'This product could not be loaded.'
                : 'This product does not exist, was archived, or belongs to another account.'
          }
          actionLabel={retryable ? 'Try again' : 'Back to products'}
          onAction={
            retryable ? () => query.refetch() : () => dismissToPage('products')
          }
        />
      </Screen>
    );
  }

  return (
    <>
      <ProductForm
        key={`${product.id}:${formKey}`}
        screenTestID='edit-product-screen'
        sheet={sheet}
        title='Edit product'
        initialDraft={productDraft(product)}
        onCancel={() => router.back()}
        onSave={values => {
          if (!userId) throw new Error('Sign in before saving this product.');
          return updateExistingProduct(userId, product, values, scan);
        }}
        renderScan={
          userId
            ? (fill, leave) => (
                <ProductFormScan
                  testID='edit-product-scan-button'
                  userId={userId}
                  target={{
                    id: product.id,
                    name: product.name,
                    brand: product.brand,
                    nutrition: nutritionOf(product),
                  }}
                  fill={fill}
                  onConfirm={setScan}
                  onUseSaved={keptId =>
                    leave(() => {
                      if (router.canGoBack()) router.back();
                      router.replace({
                        pathname: '/product/[id]',
                        params: { id: keptId },
                      });
                    })
                  }
                />
              )
            : undefined
        }
        onSaved={saved => {
          const outdated = userId
            ? tryOr(
                () =>
                  listOutdatedEntryProducts(db, {
                    userId,
                    productId: saved.id,
                  }),
                []
              )
            : [];
          if (outdated.length > 0) {
            setReview({ productId: saved.id, count: outdated.length });
          } else {
            backToProduct(saved.id);
          }
        }}
      />
      {review ? (
        <BottomSheet
          visible
          contentClassName='rounded-3xl'
          content={dismiss => (
            <View className='gap-5 p-5'>
              <View className='gap-1'>
                <Text className='type-heading-md text-foreground'>
                  Update past entries?
                </Text>
                <Text className='type-body-md text-muted-foreground'>
                  {review.count === 1
                    ? '1 entry logged before this edit still uses the old values.'
                    : `${review.count} entries logged before this edit still use the old values.`}
                </Text>
              </View>
              <View className='gap-2'>
                <ButtonPrimary
                  testID='edit-product-review-outdated-entry-products'
                  label='Review'
                  onPress={() => {
                    setReview(undefined);
                    router.replace({
                      pathname: '/product/[id]/outdated',
                      params: { id: review.productId },
                    });
                  }}
                />
                <ButtonSecondary
                  label='Not now'
                  className='bg-secondary'
                  onPress={() => dismiss()}
                />
              </View>
            </View>
          )}
          onClose={() => {
            setReview(undefined);
            backToProduct(review.productId);
          }}
        />
      ) : null}
    </>
  );
}
