import { useEffect, useState } from 'react';
import { BlurView } from 'expo-blur';
import { AccessibilityInfo, Platform, View } from 'react-native';
import { withUniwind } from 'uniwind';
import { cn } from '@/lib/utils';

const GlassBlur = Platform.OS === 'ios' ? withUniwind(BlurView) : null;

/** Returns true while the user turns on Reduce Transparency (iOS only). */
export function useReduceTransparency() {
  const [reduceTransparency, setReduceTransparency] = useState(false);

  useEffect(() => {
    if (Platform.OS !== 'ios') return;
    let mounted = true;
    void AccessibilityInfo.isReduceTransparencyEnabled().then(enabled => {
      if (mounted) setReduceTransparency(enabled);
    });
    const subscription = AccessibilityInfo.addEventListener(
      'reduceTransparencyChanged',
      setReduceTransparency
    );
    return () => {
      mounted = false;
      subscription.remove();
    };
  }, []);

  return reduceTransparency;
}

/**
 * A glass background that fills its parent. It uses a solid fill when
 * `floating` is false or the user turns on Reduce Transparency.
 */
export function GlassSurface({
  floating,
  className = 'rounded-full',
}: {
  floating: boolean;
  /** The corner radius of the surface. */
  className?: string;
}) {
  const reduceTransparency = useReduceTransparency();
  const translucent = floating && !reduceTransparency;
  return (
    <View
      pointerEvents='none'
      className={cn('absolute inset-0 overflow-hidden', className)}
    >
      {translucent && GlassBlur ? (
        <GlassBlur
          className='absolute inset-0'
          tint={Platform.OS === 'ios' ? 'systemUltraThinMaterialDark' : 'dark'}
          intensity={34}
        />
      ) : null}
      <View
        className={cn(
          'absolute inset-0',
          translucent
            ? GlassBlur
              ? 'bg-soft-cloud/25'
              : 'bg-soft-cloud/80'
            : 'bg-soft-cloud'
        )}
      />
      {translucent ? (
        <View
          className={cn('absolute inset-0 border border-white/10', className)}
        />
      ) : null}
    </View>
  );
}
