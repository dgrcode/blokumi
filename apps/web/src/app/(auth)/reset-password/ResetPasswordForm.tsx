'use client';

import { Suspense, useState } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { useMutation } from '@tanstack/react-query';
import { Check, Eye, EyeOff } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { FaSpinner } from 'react-icons/fa6';
import { Button } from '@workspace/ui/components/button';
import {
  Card,
  CardContent,
  CardDescription,
  CardTitle,
} from '@workspace/ui/components/card';
import { Input } from '@workspace/ui/components/input';
import { Label } from '@workspace/ui/components/label';
import { cn } from '@workspace/ui/lib/utils';
import { authClient } from '@/lib/auth-client';
import { ErrorWithCode } from '@/lib/errors';
import { validatePassword } from '@/lib/utils';
import { authFormVariants, useErrorKeys } from '../form-helpers';

const ReadOnlyForm = () => {
  return (
    <Card className='gap-2'>
      <CardTitle className='text-center text-xl'>Reset password</CardTitle>
      <CardContent className='grid gap-6'>
        <div className='grid gap-6'>
          <CardDescription className='text-center'>
            Enter your new password
          </CardDescription>

          <div className='grid gap-6'>
            <div className='grid gap-3'>
              <div className='flex items-center'>
                <Label htmlFor='password'>Password</Label>
              </div>
              <Input id='password' type='password' disabled required />
            </div>

            <div className='grid gap-3'>
              <div className='flex items-center'>
                <Label htmlFor='confirmPassword'>Confirm password</Label>
              </div>
              <Input id='confirmPassword' type='password' disabled required />
            </div>
          </div>
        </div>
        <Button className='m-auto w-full' disabled>
          Reset password
        </Button>
      </CardContent>
    </Card>
  );
};

type ErrorKey =
  | 'password'
  | 'confirmPassword'
  | 'mismatch'
  | 'token'
  | 'unknown';
function ResetPasswordFormContent() {
  const searchParams = useSearchParams();
  const [password, setPassword] = useState<string>('');
  const [confirmPassword, setConfirmPassword] = useState<string>('');
  const [showPassword, setShowPassword] = useState(false);
  const { error, setError, resetErrors, clearErrorForKey, setErrorKey } =
    useErrorKeys<ErrorKey>(() =>
      searchParams.get('error') === 'INVALID_TOKEN'
        ? new Set<ErrorKey>(['token'])
        : new Set<ErrorKey>()
    );
  const [status, setStatus] = useState<'form' | 'success'>('form');

  const resetPasswordMutation = useMutation<unknown, ErrorWithCode>({
    mutationFn: async () => {
      const token = searchParams.get('token');
      if (!token) {
        throw new ErrorWithCode('Token is required', { code: 'INVALID_TOKEN' });
      }

      const result = await authClient.resetPassword({
        newPassword: password,
        token,
      });

      if (result?.error) {
        throw new ErrorWithCode(result.error.message, {
          code: result.error.code,
        });
      }
    },
    onError: error => {
      if (error.code === 'INVALID_TOKEN') {
        setErrorKey('token');
      } else {
        setErrorKey('unknown');
      }
    },
    onSuccess: () => {
      setStatus('success');
    },
  });

  const togglePasswordVisibility = () => {
    setShowPassword(prev => !prev);
  };

  const validate = () => {
    const nextErrors = new Set<ErrorKey>();
    if (!validatePassword(password)) {
      nextErrors.add('password');
    }
    if (!validatePassword(confirmPassword)) {
      nextErrors.add('confirmPassword');
    }
    if (password !== confirmPassword) {
      nextErrors.add('mismatch');
    }
    setError(nextErrors);
    return nextErrors.size === 0;
  };

  const handlePasswordChange = (evt: React.ChangeEvent<HTMLInputElement>) => {
    clearErrorForKey('password');
    clearErrorForKey('mismatch');
    setPassword(evt.target.value);
  };

  const handleConfirmPasswordChange = (
    evt: React.ChangeEvent<HTMLInputElement>
  ) => {
    clearErrorForKey('confirmPassword');
    clearErrorForKey('mismatch');
    setConfirmPassword(evt.target.value);
  };

  const handleResetPassword = async () => {
    if (error.has('token')) return;

    await resetErrors();
    if (!validate()) return;

    resetPasswordMutation.mutate();
  };

  return (
    <Card className='gap-2'>
      <CardTitle className='text-center text-xl'>Reset password</CardTitle>
      <CardContent className='grid gap-6'>
        <motion.div
          variants={authFormVariants.shrink}
          animate={status}
          className='grid gap-6'
        >
          <CardDescription className='text-center'>
            Enter your new password
          </CardDescription>

          <div className='grid gap-6'>
            <div className='grid gap-3'>
              <div className='flex items-center'>
                <Label htmlFor='password'>Password</Label>
              </div>
              <div className='relative'>
                <Input
                  id='password'
                  className={cn({
                    'animate-shake':
                      error.has('password') || error.has('mismatch'),
                    'border-red-400':
                      error.has('password') || error.has('mismatch'),
                  })}
                  type={showPassword ? 'text' : 'password'}
                  required
                  onChange={handlePasswordChange}
                />
                <Button
                  variant='ghost'
                  size='sm'
                  className='absolute top-1/2 right-2 -translate-y-1/2 cursor-pointer'
                  onClick={togglePasswordVisibility}
                >
                  {showPassword ? <Eye /> : <EyeOff />}
                </Button>
              </div>
            </div>

            <div className='grid gap-3'>
              <div className='flex items-center'>
                <Label htmlFor='confirmPassword'>Confirm password</Label>
              </div>
              <div className='relative'>
                <Input
                  id='confirmPassword'
                  className={cn({
                    'animate-shake':
                      error.has('confirmPassword') || error.has('mismatch'),
                    'border-red-400':
                      error.has('confirmPassword') || error.has('mismatch'),
                  })}
                  type={showPassword ? 'text' : 'password'}
                  required
                  onChange={handleConfirmPasswordChange}
                  onKeyDown={e => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      handleResetPassword();
                    }
                  }}
                />
                <Button
                  variant='ghost'
                  size='sm'
                  className='absolute top-1/2 right-2 -translate-y-1/2 cursor-pointer'
                  onClick={togglePasswordVisibility}
                >
                  {showPassword ? <Eye /> : <EyeOff />}
                </Button>
              </div>
            </div>

            {error.has('unknown') && (
              <span className='block text-center text-sm text-red-500'>
                Something went wrong. Please try again.
              </span>
            )}
            {error.has('token') && (
              <>
                <p className='block text-center text-sm text-red-500'>
                  Token is invalid or has expired.
                </p>
                <p className='block text-center text-sm text-red-500'>
                  Please try{' '}
                  <Link
                    className='text-red-800 underline hover:text-blue-500'
                    href='/forgot-password'
                  >
                    resetting the password
                  </Link>{' '}
                  again.
                </p>
              </>
            )}
            {(error.has('password') || error.has('confirmPassword')) && (
              <span className='block text-center text-sm text-red-500'>
                Password must be at least 8 characters long.
              </span>
            )}
            {error.has('mismatch') && (
              <span className='block text-center text-sm text-red-500'>
                Passwords do not match.
              </span>
            )}
          </div>
        </motion.div>

        <Button
          className='m-auto w-full'
          onClick={handleResetPassword}
          disabled={
            resetPasswordMutation.isPending ||
            resetPasswordMutation.isSuccess ||
            error.size > 0
          }
          asChild
        >
          <motion.button variants={authFormVariants.button} animate={status}>
            <AnimatePresence>
              {status === 'form' ? (
                <motion.span exit={{ opacity: 0 }}>
                  {resetPasswordMutation.isPending ? (
                    <span className='flex items-center gap-2'>
                      <FaSpinner className='h-4 w-4 animate-spin' />
                    </span>
                  ) : (
                    'Reset password'
                  )}
                </motion.span>
              ) : (
                <motion.span initial={{ opacity: 0 }} animate={{ opacity: 1 }}>
                  <Check className='size-16' />
                </motion.span>
              )}
            </AnimatePresence>
          </motion.button>
        </Button>

        {resetPasswordMutation.isSuccess && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            className='block text-center'
          >
            <p>Password reset successfully.</p>
            <p className='block text-center'>
              Please{' '}
              <Link className='underline hover:text-blue-500' href='/login'>
                login
              </Link>{' '}
              to continue.
            </p>
          </motion.div>
        )}
      </CardContent>
    </Card>
  );
}

export function ResetPasswordForm() {
  return (
    <Suspense fallback={<ReadOnlyForm />}>
      <ResetPasswordFormContent />
    </Suspense>
  );
}
