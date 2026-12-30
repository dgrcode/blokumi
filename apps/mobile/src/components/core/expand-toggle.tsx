import { FoldVertical, UnfoldVertical } from 'lucide-react-native';
import { Pressable } from 'react-native';
import { Icon } from '@/components/ui/icon';

/**
 * A switch that shows or hides more detail. The icon points out when `value`
 * is false and in when `value` is true.
 */
export function ExpandToggle({
  value,
  onChange,
  accessibilityLabel,
  testID,
}: {
  value: boolean;
  onChange: (value: boolean) => void;
  accessibilityLabel: string;
  testID?: string;
}) {
  return (
    <Pressable
      testID={testID}
      accessibilityRole='switch'
      accessibilityLabel={accessibilityLabel}
      accessibilityState={{ checked: value }}
      onPress={() => onChange(!value)}
      hitSlop={4}
      className='size-9 items-end justify-center active:opacity-60'
    >
      <Icon
        as={value ? FoldVertical : UnfoldVertical}
        className='text-foreground size-5'
      />
    </Pressable>
  );
}
