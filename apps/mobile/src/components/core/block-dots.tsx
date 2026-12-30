import { useState } from 'react';
import { View } from 'react-native';
import Animated, {
  LayoutAnimationConfig,
  ZoomIn,
} from 'react-native-reanimated';
import type { BlockDot, MacroMetric } from '@workspace/shared/utils/blocks';
import { cn } from '@/lib/utils';
import { macroStyles } from './macro-styles';

/** Dot size and spacing. Each size lays out five dots per row. */
const sizes = {
  xl: { grid: 'w-[90px] gap-[5px]', dot: 'size-3.5' },
  lg: { grid: 'w-[104px] gap-1.5', dot: 'size-4' },
  md: { grid: 'w-[76px] gap-1', dot: 'size-3' },
  sm: { grid: 'w-[57px] gap-[3px]', dot: 'size-[9px]' },
} as const;

type BlockDotSize = keyof typeof sizes;

/** The pause between one newly filled dot and the next. */
const staggerMs = 45;

/**
 * A grid of block dots, five in each row, in the data color of the macro. Dots
 * that fill while the grid is visible grow in one after another. Dots that are
 * full at mount do not animate.
 */
export function BlockDots({
  dots,
  metric,
  size,
}: {
  dots: BlockDot[];
  metric: MacroMetric;
  size: BlockDotSize;
}) {
  const style = sizes[size];
  const { fill } = macroStyles[metric];
  const filled = dots.filter(dot => dot !== 'track').length;
  const [fillChange, setFillChange] = useState({ filled, firstNew: filled });
  if (fillChange.filled !== filled) {
    setFillChange({ filled, firstNew: Math.min(fillChange.filled, filled) });
  }
  const { firstNew } = fillChange;

  return (
    <LayoutAnimationConfig skipEntering>
      <View accessible={false} className={cn('flex-row flex-wrap', style.grid)}>
        {dots.map((dot, index) => {
          const entering = ZoomIn.springify()
            .dampingRatio(1)
            .duration(400)
            .delay(Math.max(0, index - firstNew) * staggerMs);
          return (
            <View
              key={index}
              className={cn(
                'bg-secondary overflow-hidden rounded-full',
                style.dot
              )}
            >
              {dot === 'full' ? (
                <Animated.View
                  key='full'
                  entering={entering}
                  className={cn('absolute inset-0 rounded-full', fill)}
                />
              ) : null}
              {dot === 'half' ? (
                <Animated.View
                  key='half'
                  entering={entering}
                  className={cn('h-full w-1/2', fill)}
                />
              ) : null}
            </View>
          );
        })}
      </View>
    </LayoutAnimationConfig>
  );
}
