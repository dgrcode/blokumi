import { useSyncExternalStore } from 'react';
import { AppState } from 'react-native';
import { toLocalDateKey } from './local-date';

function subscribe(onChange: () => void) {
  const subscription = AppState.addEventListener('change', onChange);
  return () => subscription.remove();
}

function getToday() {
  return toLocalDateKey(new Date());
}

/**
 * The local date key of the current day. The component renders again when the
 * app comes back to the foreground on a different day.
 */
export function useToday() {
  return useSyncExternalStore(subscribe, getToday);
}
