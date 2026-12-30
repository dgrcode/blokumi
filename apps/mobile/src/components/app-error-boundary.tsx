import React from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { ActivityIndicator, Pressable, Text, View } from 'react-native';
import { SESSION_STORAGE_KEY } from '@/lib/constants';

/**
 * Cleared on recovery. Anything persisted that could itself be the cause of a
 * crash loop belongs here; durable user data does not.
 */
const KEYS_TO_CLEAR = [SESSION_STORAGE_KEY];

type Props = { children: React.ReactNode };
type State = { crashed: boolean; resetting: boolean };

export class AppErrorBoundary extends React.Component<Props, State> {
  state: State = { crashed: false, resetting: false };

  static getDerivedStateFromError(): Partial<State> {
    return { crashed: true };
  }

  componentDidCatch(error: Error, info: React.ErrorInfo) {
    console.error('[AppErrorBoundary]', error, info.componentStack);
  }

  handleReset = async () => {
    this.setState({ resetting: true });
    try {
      await Promise.all(KEYS_TO_CLEAR.map(key => AsyncStorage.removeItem(key)));
    } catch {
      // best-effort — proceed anyway
    }
    this.setState({ crashed: false, resetting: false });
  };

  render() {
    if (!this.state.crashed) {
      return this.props.children;
    }

    return (
      <View className='bg-background flex-1 items-center justify-center gap-6 px-8'>
        <Text className='text-foreground text-center text-xl font-semibold'>
          Something went wrong
        </Text>
        <Text className='text-muted-foreground text-center'>
          Tap below to reset the app and recover.
        </Text>
        <Pressable
          onPress={this.handleReset}
          disabled={this.state.resetting}
          className='bg-primary rounded-md px-8 py-4'
        >
          {this.state.resetting ? (
            <ActivityIndicator colorClassName='accent-primary-foreground' />
          ) : (
            <Text className='text-primary-foreground font-semibold'>
              Reset & Recover
            </Text>
          )}
        </Pressable>
      </View>
    );
  }
}
