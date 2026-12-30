import { Text, View } from 'react-native';
import { cn } from '@/lib/utils';

/** A macro name in a neutral color, after a dot in the data color of the macro. */
export function MacroName({
  name,
  dotClassName,
  className,
}: {
  name: string;
  /** The background class of the dot, for example `macroStyles.fat.fill`. */
  dotClassName: string;
  /** The type and color classes of the name. */
  className?: string;
}) {
  return (
    <View className='flex-row items-center gap-1.5'>
      <View className={cn('size-2 rounded-full', dotClassName)} />
      <Text className={cn('text-foreground', className)}>{name}</Text>
    </View>
  );
}
