import Svg, { Path } from 'react-native-svg';
import { useCSSVariable } from 'uniwind';

/**
 * Lucide's `BadgeCheck` icon with a fill. The badge is in the success color,
 * and the check is in the background color.
 */
export function VerifiedBadge({ size = 16 }: { size?: number }) {
  const success = useCSSVariable('--color-success') as string;
  const background = useCSSVariable('--color-background') as string;
  return (
    <Svg
      width={size}
      height={size}
      viewBox='0 0 24 24'
      accessibilityLabel='Verified'
    >
      <Path
        d='M3.85 8.62a4 4 0 0 1 4.78-4.77 4 4 0 0 1 6.74 0 4 4 0 0 1 4.78 4.78 4 4 0 0 1 0 6.74 4 4 0 0 1-4.77 4.78 4 4 0 0 1-6.75 0 4 4 0 0 1-4.78-4.77 4 4 0 0 1 0-6.76Z'
        fill={success}
        stroke={success}
        strokeWidth={1.5}
        strokeLinejoin='round'
      />
      <Path
        d='m9 12 2 2 4-4'
        fill='none'
        stroke={background}
        strokeWidth={2.25}
        strokeLinecap='round'
        strokeLinejoin='round'
      />
    </Svg>
  );
}
