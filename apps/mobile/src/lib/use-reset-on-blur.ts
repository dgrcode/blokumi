import { useCallback, useRef } from 'react';
import { useFocusEffect } from 'expo-router';

/**
 * Runs `reset` each time the screen loses focus. `reset` must be a stable
 * function. The returned function skips the next reset.
 */
export function useResetOnBlur(reset: () => void) {
  const keepNextBlur = useRef(false);

  useFocusEffect(
    useCallback(() => {
      keepNextBlur.current = false;
      return () => {
        if (!keepNextBlur.current) reset();
      };
    }, [reset])
  );

  return useCallback(() => {
    keepNextBlur.current = true;
  }, []);
}
