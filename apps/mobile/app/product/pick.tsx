import { useLocalSearchParams } from 'expo-router';
import { ProductLibraryScreen } from '@/features/products/product-library-screen';

export default function PickProductRoute() {
  const { entryId } = useLocalSearchParams<{ entryId?: string }>();
  return <ProductLibraryScreen pickForEntry={entryId} />;
}
