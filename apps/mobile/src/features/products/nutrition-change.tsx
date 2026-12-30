import { Text } from 'react-native';
import { cn } from '@/lib/utils';

/** A nutrition value with its unit. `before` shows the previous value. */
export function NutritionChange({
  before,
  after,
  unit,
  className,
}: {
  before?: string;
  after: string;
  unit: string;
  className?: string;
}) {
  return (
    <Text
      accessibilityLabel={
        before === undefined
          ? `${after} ${unit}`
          : `From ${before} to ${after} ${unit}`
      }
      className={cn('type-body-strong text-foreground tabular-nums', className)}
    >
      {before === undefined ? null : (
        <Text className='type-body-md text-muted-foreground'>{before} → </Text>
      )}
      {after}{' '}
      <Text className='type-caption-sm text-muted-foreground'>{unit}</Text>
    </Text>
  );
}
