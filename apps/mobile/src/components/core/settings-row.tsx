import { useState, type ReactNode } from 'react';
import { router, type Href } from 'expo-router';
import { ChevronRight, Info } from 'lucide-react-native';
import { Pressable, Switch, Text, View } from 'react-native';
import { BottomSheet } from '@/components/ui/bottom-sheet';
import { Icon } from '@/components/ui/icon';
import { ButtonPrimary, ButtonSecondary } from './buttons';

/** One settings row. Without `href` or `onPress` the row is not a button. */
export function SettingsRow({
  icon,
  title,
  value,
  href,
  onPress,
  testID,
}: {
  /** The icon before the title. */
  icon: ReactNode;
  title: string;
  /** The current data of the setting, shown on the right. */
  value?: string;
  href?: Href;
  onPress?: () => void;
  testID?: string;
}) {
  const action = onPress ?? (href ? () => router.push(href) : undefined);
  const content = (
    <>
      {icon}
      <Text className='type-body-strong text-foreground'>{title}</Text>
      <Text
        className='type-caption-md text-muted-foreground min-w-0 flex-1 text-right tabular-nums'
        numberOfLines={1}
      >
        {value}
      </Text>
      {action ? (
        <Icon as={ChevronRight} className='text-muted-foreground size-5' />
      ) : null}
    </>
  );
  const className = 'min-h-14 flex-row items-center gap-3';

  if (!action) {
    return (
      <View testID={testID} className={className}>
        {content}
      </View>
    );
  }
  return (
    <Pressable
      testID={testID}
      accessibilityRole='button'
      accessibilityLabel={value ? `${title}, ${value}` : title}
      onPress={action}
      className={`${className} active:opacity-60`}
    >
      {content}
    </Pressable>
  );
}

/**
 * One settings row with a switch. A press on the row, or on the switch while it
 * is off, opens a sheet with the description. The sheet turns the switch on. A
 * press on the switch while it is on turns it off, without the sheet.
 */
export function SettingsSwitchRow({
  title,
  description,
  value,
  onChange,
  testID,
}: {
  title: string;
  /** What the switch does. Only the sheet shows it. */
  description: string;
  value: boolean;
  onChange: (value: boolean) => void;
  /** The id of the switch. The row adds `-info`, and the sheet `-confirm`. */
  testID: string;
}) {
  const [sheetOpen, setSheetOpen] = useState(false);

  return (
    <View className='min-h-14 flex-row items-center gap-3'>
      <Pressable
        testID={`${testID}-info`}
        accessibilityRole='button'
        accessibilityLabel={`About ${title}`}
        onPress={() => setSheetOpen(true)}
        className='min-w-0 flex-1 flex-row items-center gap-2 self-stretch active:opacity-60'
      >
        <Text className='type-body-strong text-foreground shrink'>{title}</Text>
        <Icon as={Info} className='text-muted-foreground size-4' />
      </Pressable>
      <Switch
        testID={testID}
        className='self-center'
        accessibilityLabel={title}
        value={value}
        onValueChange={next => {
          if (next) setSheetOpen(true);
          else onChange(false);
        }}
        trackColorOnClassName='accent-success'
        trackColorOffClassName='accent-control'
        thumbColorClassName='accent-white'
      />
      <BottomSheet
        visible={sheetOpen}
        contentClassName='rounded-3xl'
        content={dismiss => (
          <View className='gap-5 p-5'>
            <View className='gap-1'>
              <Text className='type-heading-md text-foreground'>{title}</Text>
              <Text className='type-body-md text-muted-foreground'>
                {description}
              </Text>
            </View>
            <View className='gap-2'>
              {value ? null : (
                <ButtonPrimary
                  testID={`${testID}-confirm`}
                  label={title}
                  className='px-4'
                  onPress={() => dismiss(() => onChange(true))}
                />
              )}
              <ButtonSecondary
                label={value ? 'Close' : 'Not now'}
                className='bg-secondary'
                onPress={() => dismiss()}
              />
            </View>
          </View>
        )}
        onClose={() => setSheetOpen(false)}
      />
    </View>
  );
}
