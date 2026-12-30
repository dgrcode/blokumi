import { Fragment } from 'react';
import { Ellipsis, type LucideIcon } from 'lucide-react-native';
import { Text, View } from 'react-native';
import Animated, { Easing, Keyframe } from 'react-native-reanimated';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { Icon } from '@/components/ui/icon';

type TargetMenuItem = {
  label: string;
  icon: LucideIcon;
  onPress: () => void;
  testID?: string;
};

const menuWidth = 232;
const startScale = 0.9;

/**
 * The entry animation of the menu: it grows from its top-right corner.
 * Reanimated keyframes scale about the center, so a translate keeps that
 * corner in place.
 */
function menuEnteringFromTopRight(menuHeight: number) {
  return new Keyframe({
    0: {
      opacity: 0,
      transform: [
        { translateX: ((1 - startScale) * menuWidth) / 2 },
        { translateY: -((1 - startScale) * menuHeight) / 2 },
        { scale: startScale },
      ],
    },
    100: {
      opacity: 1,
      transform: [{ translateX: 0 }, { translateY: 0 }, { scale: 1 }],
      easing: Easing.out(Easing.cubic),
    },
  }).duration(220);
}

const menuEntering = menuEnteringFromTopRight(96);

/**
 * An ellipsis button that opens a menu over a dimmed page. A tap on the dimmed
 * page closes the menu.
 */
export function TargetMenu({
  items,
  accessibilityLabel,
  testID,
}: {
  items: TargetMenuItem[];
  accessibilityLabel: string;
  testID?: string;
}) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        testID={testID}
        accessibilityLabel={accessibilityLabel}
        hitSlop={8}
        className='-my-2.5 -mr-2.5 size-11 items-center justify-center rounded-full active:opacity-60'
      >
        <Icon as={Ellipsis} className='text-muted-foreground size-5' />
      </DropdownMenuTrigger>
      <DropdownMenuContent
        align='end'
        sideOffset={6}
        overlayClassName='bg-overlay'
        className='rounded-none border-0 bg-transparent p-0 shadow-none'
      >
        <Animated.View
          entering={menuEntering}
          className='bg-raised w-[232px] overflow-hidden rounded-2xl shadow-lg shadow-black/40'
        >
          {items.map((item, index) => (
            <Fragment key={item.label}>
              {index > 0 ? <View className='bg-stone/40 mx-4 h-px' /> : null}
              <DropdownMenuItem
                testID={item.testID}
                onPress={item.onPress}
                className='active:bg-control min-h-11 justify-between gap-3 rounded-none px-4 py-3'
              >
                <Text className='type-body-md text-foreground'>
                  {item.label}
                </Text>
                <Icon as={item.icon} className='text-foreground size-5' />
              </DropdownMenuItem>
            </Fragment>
          ))}
        </Animated.View>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
