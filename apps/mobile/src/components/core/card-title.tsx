import type { ReactNode } from 'react';
import { Text } from 'react-native';

/** The heading of a card. */
export function CardTitle({
  children,
  numberOfLines,
}: {
  children: ReactNode;
  numberOfLines?: number;
}) {
  return (
    <Text
      numberOfLines={numberOfLines}
      className='type-heading-md text-foreground'
    >
      {children}
    </Text>
  );
}
