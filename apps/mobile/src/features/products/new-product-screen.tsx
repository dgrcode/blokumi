import { useCallback, useState } from 'react';
import { router } from 'expo-router';
import { useSession } from '@/lib/auth';
import { useResetOnBlur } from '@/lib/use-reset-on-blur';
import { Screen, ScreenMessage } from '@/components/core';
import { dismissToPage } from '@/features/tab-pager/page-store';
import { productDraft, ProductForm } from './product-form';
import { ProductFormScan } from './product-scan';
import { createManualProduct, type ConfirmedScan } from './repository';
import { useOpenProduct } from './use-product-detail';

export function NewProductScreen() {
  const session = useSession();
  const userId = session.data?.user.id;
  const openProduct = useOpenProduct();
  const [formKey, setFormKey] = useState(0);
  const [scan, setScan] = useState<ConfirmedScan>();
  useResetOnBlur(
    useCallback(() => {
      setFormKey(current => current + 1);
      setScan(undefined);
    }, [])
  );

  if (session.isPending) {
    return (
      <Screen testID='new-product-screen'>
        <ScreenMessage
          testID='new-product-session-loading'
          title='Checking your session…'
          description='The product form opens once you are signed in.'
        />
      </Screen>
    );
  }

  if (!userId) {
    return (
      <Screen testID='new-product-screen'>
        <ScreenMessage
          testID='new-product-session-error'
          title='Sign in first'
          description='Sign in before you create a product.'
          actionLabel='Back to products'
          onAction={() => dismissToPage('products')}
        />
      </Screen>
    );
  }

  return (
    <ProductForm
      key={formKey}
      screenTestID='new-product-screen'
      title='New product'
      initialDraft={productDraft()}
      onCancel={() => router.back()}
      onSave={values => createManualProduct(userId, values, scan)}
      renderScan={(fill, leave) => (
        <ProductFormScan
          testID='new-product-scan-button'
          userId={userId}
          fill={fill}
          onConfirm={setScan}
          onUseSaved={id =>
            leave(() => openProduct(id, 'detail', { replace: true }))
          }
        />
      )}
      onSaved={async product => {
        await openProduct(product.id, 'detail', { replace: true });
      }}
    />
  );
}
