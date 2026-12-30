import { ActivityIndicator, Text, View } from 'react-native';

type Props = {
  success: boolean;
  error: Error | null;
  children: React.ReactNode;
};

/**
 * Holds the app back until on-device migrations finish. Rendering screens
 * against a half-migrated database produces failures that are much harder to
 * read than this screen.
 */
export function MigrationGate({ success, error, children }: Props) {
  if (error) {
    return (
      <View className='flex-1 items-center justify-center gap-3 px-8'>
        <Text className='text-center text-lg font-semibold'>
          Could not prepare the local database
        </Text>
        <Text className='text-muted-foreground text-center text-sm'>
          {error.message}
        </Text>
      </View>
    );
  }

  if (!success) {
    return (
      <View className='flex-1 items-center justify-center'>
        <ActivityIndicator />
      </View>
    );
  }

  return <>{children}</>;
}
