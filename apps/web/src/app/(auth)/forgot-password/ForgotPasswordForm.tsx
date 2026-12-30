'use client';

import { Suspense, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { useMutation } from '@tanstack/react-query';
import { Check } from 'lucide-react';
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
import { validateEmail } from '@/lib/utils';
import { authFormVariants, useErrorKeys } from '../form-helpers';

const ReadOnlyForm = () => {
  return (
    <Card className='gap-2'>
      <CardTitle className='text-center text-xl'>Reset password</CardTitle>
      <CardContent className='grid gap-6'>
        <div className='grid gap-6'>
          <CardDescription className='text-center'>
            Enter your email to reset your password
          </CardDescription>

          <div className='grid gap-3'>
            <Label htmlFor='email'>Email</Label>
            <Input
              id='email'
              type='email'
              placeholder='user@example.com'
              disabled
              required
            />
          </div>
        </div>
        <Button className='m-auto w-full' disabled>
          Reset password
        </Button>
      </CardContent>
    </Card>
  );
};

type ErrorKey = 'email' | 'unknown';
function ForgotPasswordFormContent() {
  const searchParams = useSearchParams();
  const [email, setEmail] = useState<string>(
    () => searchParams.get('email') ?? ''
  );
  const { error, setError, resetErrors, clearErrorForKey, setErrorKey } =
    useErrorKeys<ErrorKey>();
  const [status, setStatus] = useState<'form' | 'success'>('form');

  const resetPasswordMutation = useMutation({
    mutationFn: async () => {
      const result = await authClient.requestPasswordReset({
        email,
        redirectTo: `/reset-password`,
      });
      if (result?.error) {
        throw new ErrorWithCode(result.error.message);
      }
    },
    onError: () => {
      setErrorKey('unknown');
    },
    onSuccess: () => {
      setStatus('success');
    },
  });

  const validate = () => {
    const nextErrors = new Set<ErrorKey>();
    if (!validateEmail(email)) {
      nextErrors.add('email');
    }
    setError(nextErrors);
    return nextErrors.size === 0;
  };

  const handleEmailChange = (evt: React.ChangeEvent<HTMLInputElement>) => {
    clearErrorForKey('email');
    setEmail(evt.target.value);
  };

  const handleResetPassword = async () => {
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
            Enter your email to reset your password
          </CardDescription>

          <div className='grid gap-3'>
            <Label htmlFor='email'>Email</Label>
            <Input
              value={email}
              id='email'
              type='email'
              placeholder='user@example.com'
              className={cn({
                'animate-shake': error.has('email'),
                'border-red-400': error.has('email'),
              })}
              onChange={handleEmailChange}
              required
            />
          </div>

          {error.has('unknown') && (
            <span className='block text-center text-sm text-red-500'>
              Something went wrong. Please try again.
            </span>
          )}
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
            <p>We&apos;ve sent you a password reset link.</p>
            <p className='block text-center'>
              Please check your email to continue
            </p>
          </motion.div>
        )}
      </CardContent>
    </Card>
  );
}

export function ForgotPasswordForm() {
  return (
    <Suspense fallback={<ReadOnlyForm />}>
      <ForgotPasswordFormContent />
    </Suspense>
  );
}
