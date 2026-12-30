'use client';

import { useState } from 'react';
import { nextAnimationFrame } from '@/lib/utils';

/**
 * The motion variants of an auth form. `button` changes the submit button
 * into a circle on success, and `shrink` hides the fields on success.
 */
export const authFormVariants = {
  button: {
    form: {
      width: '100%',
      borderRadius: 'calc(var(--radius) - 2px)',
    },
    success: {
      width: '8rem',
      height: '8rem',
      borderRadius: '6rem',
      opacity: 1,
      marginTop: '-0.5rem',
    },
  },
  shrink: {
    form: {
      height: 'auto',
      overflow: 'visible',
      opacity: 1,
    },
    success: {
      height: '0',
      opacity: 0,
      overflow: 'hidden',
    },
  },
};

/** The set of error keys that an auth form shows, with helpers to change it. */
export function useErrorKeys<Key extends string>(
  initial: () => Set<Key> = () => new Set()
) {
  const [error, setError] = useState<Set<Key>>(initial);

  /** Clears all the errors, and resolves after the next animation frame. */
  const resetErrors = async () => {
    setError(new Set<Key>());
    await nextAnimationFrame();
  };

  const clearErrorForKey = (key: Key) => {
    setError(prev => {
      const nextErrors = new Set(prev);
      nextErrors.delete(key);
      return nextErrors;
    });
  };

  const setErrorKey = (key: Key) => {
    setError(prev => {
      const nextErrors = new Set(prev);
      nextErrors.add(key);
      return nextErrors;
    });
  };

  return { error, setError, resetErrors, clearErrorForKey, setErrorKey };
}

/** The Google logo for the "Login with Google" buttons. */
export function GoogleIcon() {
  return (
    <svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24'>
      <path
        d='M12.48 10.92v3.28h7.84c-.24 1.84-.853 3.187-1.787 4.133-1.147 1.147-2.933 2.4-6.053 2.4-4.827 0-8.6-3.893-8.6-8.72s3.773-8.72 8.6-8.72c2.6 0 4.507 1.027 5.907 2.347l2.307-2.307C18.747 1.44 16.133 0 12.48 0 5.867 0 .307 5.387.307 12s5.56 12 12.173 12c3.573 0 6.267-1.173 8.373-3.36 2.16-2.16 2.84-5.213 2.84-7.667 0-.76-.053-1.467-.173-2.053H12.48z'
        fill='currentColor'
      />
    </svg>
  );
}
