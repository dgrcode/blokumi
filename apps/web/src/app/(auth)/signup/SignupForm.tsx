'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useMutation } from '@tanstack/react-query';
import { Check, Eye, EyeOff } from 'lucide-react';
import { motion } from 'motion/react';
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
import { validateEmail, validatePassword } from '@/lib/utils';
import { authFormVariants, GoogleIcon, useErrorKeys } from '../form-helpers';

type ErrorKey = 'name' | 'email' | 'password' | 'api-response';
export function SignupForm() {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const { error, setError, resetErrors, clearErrorForKey, setErrorKey } =
    useErrorKeys<ErrorKey>();
  const [showPassword, setShowPassword] = useState(false);
  const [status, setStatus] = useState<'form' | 'success'>('form');

  const signUpMutation = useMutation<unknown, ErrorWithCode>({
    mutationFn: async () => {
      const response = await authClient.signUp.email({
        email,
        password,
        name,
        callbackURL: '/',
      });

      if (response.error) {
        throw new ErrorWithCode(response.error.message, {
          code: response.error.code,
        });
      }
    },
    onError: error => {
      switch (error.code) {
        case 'PASSWORD_TOO_SHORT':
          setErrorKey('password');
          break;
        default:
          setErrorKey('api-response');
          break;
      }
    },
    onSuccess: () => {
      setStatus('success');
    },
  });

  const googleLoginMutation = useMutation({
    mutationFn: async () => {
      await resetErrors();
      await authClient.signIn.social({
        provider: 'google',
        callbackURL: '/',
        newUserCallbackURL: '/',
      });
    },
    onError: () => {
      setErrorKey('api-response');
    },
  });

  const togglePasswordVisibility = () => {
    setShowPassword(prev => !prev);
  };

  const validate = () => {
    const nextErrors = new Set<ErrorKey>();
    if (!name) {
      nextErrors.add('name');
    }
    if (!validateEmail(email)) {
      nextErrors.add('email');
    }
    if (!validatePassword(password)) {
      nextErrors.add('password');
    }
    setError(nextErrors);
    return nextErrors.size === 0;
  };

  const handleNameChange = (evt: React.ChangeEvent<HTMLInputElement>) => {
    clearErrorForKey('name');
    setName(evt.target.value);
  };

  const handleEmailChange = (evt: React.ChangeEvent<HTMLInputElement>) => {
    clearErrorForKey('email');
    setEmail(evt.target.value);
  };

  const handlePasswordChange = (evt: React.ChangeEvent<HTMLInputElement>) => {
    clearErrorForKey('password');
    setPassword(evt.target.value);
  };

  const handleSignup = async () => {
    await resetErrors();
    if (!validate()) return;

    signUpMutation.mutate();
  };

  return (
    <Card className='gap-2'>
      <CardTitle className='text-center text-xl'>Welcome!</CardTitle>
      <CardContent className='grid gap-6'>
        <motion.div
          variants={authFormVariants.shrink}
          animate={status}
          className='grid gap-6'
        >
          <CardDescription className='text-center'>
            Login with an external account
          </CardDescription>

          <div className='flex flex-col gap-4'>
            <Button
              variant='outline'
              className='w-full cursor-pointer'
              onClick={() => googleLoginMutation.mutate()}
            >
              <GoogleIcon />
              Login with Google
            </Button>
          </div>
          <div className='after:border-border relative text-center text-sm after:absolute after:inset-0 after:top-1/2 after:z-0 after:flex after:items-center after:border-t'>
            <span className='bg-card text-muted-foreground relative z-10 px-2'>
              Or create an account with
            </span>
          </div>

          <div className='grid gap-3'>
            <Label htmlFor='name'>Name</Label>
            <Input
              id='name'
              type='text'
              placeholder='John Doe'
              className={cn({
                'animate-shake': error.has('name'),
                'border-red-400': error.has('name'),
              })}
              onChange={handleNameChange}
              required
            />
          </div>
          <div className='grid gap-3'>
            <Label htmlFor='email'>Email</Label>
            <Input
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
          <div className='grid gap-3'>
            <div className='flex items-center'>
              <Label htmlFor='password'>Password</Label>
            </div>
            <div className='relative'>
              <Input
                id='password'
                className={cn({
                  'animate-shake': error.has('password'),
                  'border-red-400': error.has('password'),
                })}
                type={showPassword ? 'text' : 'password'}
                required
                onChange={handlePasswordChange}
                onKeyDown={e => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    handleSignup();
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

          {error.has('api-response') && (
            <span className='block text-center text-sm text-red-500'>
              We can&apos;t create your account right now.
            </span>
          )}
          {error.has('password') && (
            <span className='block text-center text-sm text-red-500'>
              Password must be at least 8 characters long.
            </span>
          )}
        </motion.div>
        <Button
          className='m-auto w-full'
          onClick={handleSignup}
          disabled={
            signUpMutation.isPending ||
            signUpMutation.isSuccess ||
            error.size > 0
          }
          asChild
        >
          <motion.button variants={authFormVariants.button} animate={status}>
            {status === 'form' ? (
              <motion.span exit={{ opacity: 0 }}>
                {signUpMutation.isPending ? (
                  <span className='flex items-center gap-2'>
                    <FaSpinner className='h-4 w-4 animate-spin' />
                  </span>
                ) : (
                  'Sign up'
                )}
              </motion.span>
            ) : (
              <motion.span initial={{ opacity: 0 }} animate={{ opacity: 1 }}>
                <Check className='size-16' />
              </motion.span>
            )}
          </motion.button>
        </Button>

        {signUpMutation.isSuccess ? (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            className='block text-center'
          >
            <p>We&apos;ve created your account</p>
            <p>Please verify your email to continue.</p>
          </motion.div>
        ) : (
          <motion.div
            initial={{
              height: 'auto',
              opacity: 1,
              overflow: 'visible',
            }}
            exit={{
              height: '0',
              opacity: 0,
              overflow: 'hidden',
            }}
            className={cn(
              'text-center text-sm',
              error.has('api-response') && 'text-red-500'
            )}
          >
            Already have an account?{' '}
            <Link href='/login' className='underline underline-offset-4'>
              Login
            </Link>
          </motion.div>
        )}
      </CardContent>
    </Card>
  );
}
