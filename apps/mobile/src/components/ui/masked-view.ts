import type { ComponentType, ReactElement } from 'react';
import MaskedViewBase from '@react-native-masked-view/masked-view';
import type { ViewProps } from 'react-native';

type MaskedViewProps = ViewProps & {
  maskElement: ReactElement;
  androidRenderingMode?: 'software' | 'hardware';
};

/**
 * `@react-native-masked-view/masked-view` with working types. Its 0.3.2 types
 * extend `NativeMethods`, which React Native 0.87 removed, so TypeScript does
 * not accept the original class as a JSX component.
 */
export const MaskedView =
  MaskedViewBase as unknown as ComponentType<MaskedViewProps>;
