import * as React from 'react';
import * as DropdownMenuPrimitive from '@rn-primitives/dropdown-menu';
import { Check, ChevronDown, ChevronUp } from 'lucide-react-native';
import {
  Platform,
  Text,
  View,
  type TextInstance,
  type TextProps,
} from 'react-native';
import Animated, { FadeIn } from 'react-native-reanimated';
import { FullWindowOverlay as RNFullWindowOverlay } from 'react-native-screens';
import { cn } from '@/lib/utils';
import { Icon } from '@/components/ui/icon';
import { TextClassContext } from '@/components/ui/text';

const DropdownMenu = DropdownMenuPrimitive.Root;

const DropdownMenuTrigger = DropdownMenuPrimitive.Trigger;

const DropdownMenuGroup = DropdownMenuPrimitive.Group;

const DropdownMenuPortal = DropdownMenuPrimitive.Portal;

const DropdownMenuSub = DropdownMenuPrimitive.Sub;

const DropdownMenuRadioGroup = DropdownMenuPrimitive.RadioGroup;

function DropdownMenuSubTrigger({
  className,
  inset,
  children,
  iconClassName,
  ...props
}: DropdownMenuPrimitive.SubTriggerProps &
  React.RefAttributes<DropdownMenuPrimitive.SubTriggerRef> & {
    children?: React.ReactNode;
    iconClassName?: string;
    inset?: boolean;
  }) {
  const { open } = DropdownMenuPrimitive.useSubContext();
  const icon = open ? ChevronUp : ChevronDown;
  return (
    <TextClassContext.Provider
      value={cn(
        'text-sm select-none group-active:text-foreground',
        open && 'text-foreground'
      )}
    >
      <DropdownMenuPrimitive.SubTrigger
        className={cn(
          'active:bg-secondary group flex flex-row items-center justify-between rounded-xs px-2 py-2 sm:py-1.5',
          open && 'bg-secondary',
          inset && 'pl-8'
        )}
        {...props}
      >
        <>{children}</>
        <Icon
          as={icon}
          className={cn('text-foreground size-4 shrink-0', iconClassName)}
        />
      </DropdownMenuPrimitive.SubTrigger>
    </TextClassContext.Provider>
  );
}

function DropdownMenuSubContent({
  className,
  ...props
}: DropdownMenuPrimitive.SubContentProps &
  React.RefAttributes<DropdownMenuPrimitive.SubContentRef>) {
  return (
    <Animated.View entering={FadeIn}>
      <DropdownMenuPrimitive.SubContent
        className={cn(
          'bg-raised border-border overflow-hidden rounded-sm border p-1 shadow-lg shadow-black/5',
          className
        )}
        {...props}
      />
    </Animated.View>
  );
}

const FullWindowOverlay =
  Platform.OS === 'ios' ? RNFullWindowOverlay : React.Fragment;

function DropdownMenuContent({
  className,
  overlayClassName,
  portalHost,
  ...props
}: DropdownMenuPrimitive.ContentProps &
  React.RefAttributes<DropdownMenuPrimitive.ContentRef> & {
    overlayClassName?: string;
    portalHost?: string;
  }) {
  return (
    <DropdownMenuPrimitive.Portal hostName={portalHost}>
      <FullWindowOverlay>
        <DropdownMenuPrimitive.Overlay className='absolute inset-0'>
          {overlayClassName ? (
            <Animated.View
              entering={FadeIn.duration(200)}
              pointerEvents='none'
              className={cn('absolute inset-0', overlayClassName)}
            />
          ) : null}
          <Animated.View entering={FadeIn}>
            <TextClassContext.Provider value='text-foreground'>
              <DropdownMenuPrimitive.Content
                className={cn(
                  'bg-raised border-border min-w-[8rem] overflow-hidden rounded-sm border p-1 shadow-lg shadow-black/5',
                  className
                )}
                {...props}
              />
            </TextClassContext.Provider>
          </Animated.View>
        </DropdownMenuPrimitive.Overlay>
      </FullWindowOverlay>
    </DropdownMenuPrimitive.Portal>
  );
}

function DropdownMenuItem({
  className,
  inset,
  variant,
  ...props
}: DropdownMenuPrimitive.ItemProps &
  React.RefAttributes<DropdownMenuPrimitive.ItemRef> & {
    className?: string;
    inset?: boolean;
    variant?: 'default' | 'destructive';
  }) {
  return (
    <TextClassContext.Provider
      value={cn(
        'select-none text-sm text-foreground group-active:text-foreground',
        variant === 'destructive' &&
          'text-destructive group-active:text-destructive'
      )}
    >
      <DropdownMenuPrimitive.Item
        className={cn(
          'active:bg-secondary group relative flex flex-row items-center gap-2 rounded-xs px-2 py-2 sm:py-1.5',
          variant === 'destructive' &&
            'active:bg-destructive/10 dark:active:bg-destructive/20',
          props.disabled && 'opacity-50',
          inset && 'pl-8',
          className
        )}
        {...props}
      />
    </TextClassContext.Provider>
  );
}

function DropdownMenuCheckboxItem({
  className,
  children,
  ...props
}: DropdownMenuPrimitive.CheckboxItemProps &
  React.RefAttributes<DropdownMenuPrimitive.CheckboxItemRef> & {
    children?: React.ReactNode;
  }) {
  return (
    <TextClassContext.Provider value='text-sm text-foreground select-none group-active:text-foreground'>
      <DropdownMenuPrimitive.CheckboxItem
        className={cn(
          'active:bg-secondary group relative flex flex-row items-center gap-2 rounded-xs py-2 pr-2 pl-8 sm:py-1.5',
          props.disabled && 'opacity-50',
          className
        )}
        {...props}
      >
        <View className='absolute left-2 flex h-3.5 w-3.5 items-center justify-center'>
          <DropdownMenuPrimitive.ItemIndicator>
            <Icon as={Check} className='text-foreground size-4' />
          </DropdownMenuPrimitive.ItemIndicator>
        </View>
        <>{children}</>
      </DropdownMenuPrimitive.CheckboxItem>
    </TextClassContext.Provider>
  );
}

function DropdownMenuRadioItem({
  className,
  children,
  ...props
}: DropdownMenuPrimitive.RadioItemProps &
  React.RefAttributes<DropdownMenuPrimitive.RadioItemRef> & {
    children?: React.ReactNode;
  }) {
  return (
    <TextClassContext.Provider value='text-sm text-foreground select-none group-active:text-foreground'>
      <DropdownMenuPrimitive.RadioItem
        className={cn(
          'active:bg-secondary group relative flex flex-row items-center gap-2 rounded-xs py-2 pr-2 pl-8 sm:py-1.5',
          props.disabled && 'opacity-50',
          className
        )}
        {...props}
      >
        <View className='absolute left-2 flex h-3.5 w-3.5 items-center justify-center'>
          <DropdownMenuPrimitive.ItemIndicator>
            <View className='bg-foreground h-2 w-2 rounded-full' />
          </DropdownMenuPrimitive.ItemIndicator>
        </View>
        <>{children}</>
      </DropdownMenuPrimitive.RadioItem>
    </TextClassContext.Provider>
  );
}

function DropdownMenuLabel({
  className,
  inset,
  ...props
}: DropdownMenuPrimitive.LabelProps &
  React.RefAttributes<DropdownMenuPrimitive.LabelRef> & {
    className?: string;
    inset?: boolean;
  }) {
  return (
    <DropdownMenuPrimitive.Label
      className={cn(
        'text-foreground px-2 py-2 text-sm font-medium sm:py-1.5',
        inset && 'pl-8',
        className
      )}
      {...props}
    />
  );
}

function DropdownMenuSeparator({
  className,
  ...props
}: DropdownMenuPrimitive.SeparatorProps &
  React.RefAttributes<DropdownMenuPrimitive.SeparatorRef>) {
  return (
    <DropdownMenuPrimitive.Separator
      className={cn('bg-border -mx-1 my-1 h-px', className)}
      {...props}
    />
  );
}

function DropdownMenuShortcut({
  className,
  ...props
}: TextProps & React.RefAttributes<TextInstance>) {
  return (
    <Text
      className={cn(
        'text-muted-foreground ml-auto text-xs tracking-widest',
        className
      )}
      {...props}
    />
  );
}

export {
  DropdownMenu,
  DropdownMenuCheckboxItem,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuPortal,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuSeparator,
  DropdownMenuShortcut,
  DropdownMenuSub,
  DropdownMenuSubContent,
  DropdownMenuSubTrigger,
  DropdownMenuTrigger,
};
