import { Redirect, Slot } from 'expo-router';
import { ActivityIndicator, View } from 'react-native';
import { useSession } from '@/lib/auth';

export default function AppLayout() {
  const { data: session, isPending } = useSession();

  if (isPending) {
    return (
      <View className='bg-background flex-1 items-center justify-center'>
        <ActivityIndicator size='large' colorClassName='accent-foreground' />
      </View>
    );
  }

  if (!session) {
    return <Redirect href='/(auth)/login' />;
  }

  return <Slot />;
}
