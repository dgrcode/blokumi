import { Text, View } from 'react-native';
import { cn } from '@/lib/utils';
import type { ProductDailyGrams } from '@/db/queries/products';
import { buildUsageGrid, usageGridWeeks, usageLevelCount } from './usage-grid';

const levelClasses = [
  'bg-secondary',
  'bg-success opacity-25',
  'bg-success opacity-50',
  'bg-success opacity-75',
  'bg-success',
];

function LegendCell({ level }: { level: number }) {
  return <View className={cn('size-2.5 rounded-xs', levelClasses[level])} />;
}

/** A grid of the last weeks, one cell per day, filled by the grams logged that day. */
export function ProductUsageGrid({
  dailyGrams,
  today,
}: {
  dailyGrams: ProductDailyGrams[];
  today: Date;
}) {
  const weeks = buildUsageGrid(dailyGrams, today);
  const daysUsed = weeks.flat().filter(day => day.grams > 0).length;
  const summary =
    daysUsed === 0
      ? `Not used in ${usageGridWeeks} weeks`
      : `${daysUsed} ${daysUsed === 1 ? 'day' : 'days'} in ${usageGridWeeks} weeks`;

  return (
    <View className='gap-2'>
      <View
        testID='product-usage-grid'
        accessible
        accessibilityLabel={summary}
        className='flex-row gap-1'
      >
        {weeks.map(week => (
          <View key={week[0]!.localDate} className='flex-1 gap-1'>
            {week.map(day => (
              <View
                key={day.localDate}
                className={cn(
                  'aspect-square rounded-xs',
                  day.future ? 'opacity-0' : levelClasses[day.level]
                )}
              />
            ))}
          </View>
        ))}
      </View>
      <View className='flex-row items-center justify-between gap-4'>
        <Text className='type-caption-sm text-muted-foreground min-w-0 flex-1'>
          {summary}
        </Text>
        <View className='shrink-0 flex-row items-center gap-1'>
          <Text className='type-caption-sm text-muted-foreground'>Less</Text>
          {Array.from({ length: usageLevelCount + 1 }, (_, level) => (
            <LegendCell key={level} level={level} />
          ))}
          <Text className='type-caption-sm text-muted-foreground'>More</Text>
        </View>
      </View>
    </View>
  );
}
