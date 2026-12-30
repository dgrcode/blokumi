'use client';

import { Suspense, useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { useMutation } from '@tanstack/react-query';
import { Eye, EyeOff } from 'lucide-react';
import { Button } from '@workspace/ui/components/button';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@workspace/ui/components/card';
import { Input } from '@workspace/ui/components/input';
import { Label } from '@workspace/ui/components/label';
import { cn } from '@workspace/ui/lib/utils';
import { authClient } from '@/lib/auth-client';
import { ErrorWithCode } from '@/lib/errors';
import { safeRedirectPath } from '@/lib/routes';
import { validateEmail, validatePassword } from '@/lib/utils';
import { MutationButton } from '@/components/MutationButton';
import { GoogleIcon, useErrorKeys } from '../form-helpers';

type ErrorKey =
  | 'email'
  | 'password'
  | 'invalid'
  | 'email-not-verified'
  | 'unknown';

const ReadOnlyForm = () => {
  return (
    <Card>
      <CardHeader className='text-center'>
        <CardTitle className='text-xl'>Welcome back</CardTitle>
        <CardDescription>Login with an external account</CardDescription>
      </CardHeader>
      <CardContent>
        <div className='grid gap-6'>
          <div className='flex flex-col gap-4'>
            <Button
              variant='outline'
              className='w-full cursor-pointer'
              disabled
            >
              <GoogleIcon />
              Login with Google
            </Button>
          </div>
          <div className='after:border-border relative text-center text-sm after:absolute after:inset-0 after:top-1/2 after:z-0 after:flex after:items-center after:border-t'>
            <span className='bg-card text-muted-foreground relative z-10 px-2'>
              Or continue with
            </span>
          </div>
          <div className='grid gap-6'>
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
            <div className='grid gap-3'>
              <div className='flex items-center'>
                <Label htmlFor='password'>Password</Label>
                <Link
                  href='/forgot-password'
                  className='ml-auto text-sm underline-offset-4 hover:underline'
                >
                  Forgot your password?
                </Link>
              </div>
              <div className='relative'>
                <Input id='password' type='password' disabled required />
                <Button
                  variant='ghost'
                  size='sm'
                  className='absolute top-1/2 right-2 -translate-y-1/2 cursor-pointer'
                  disabled
                >
                  <EyeOff />
                </Button>
              </div>
            </div>
            <div>
              <Button className='w-full cursor-pointer' disabled>
                Login
              </Button>
            </div>
          </div>
          <div className='text-center text-sm'>
            Don&apos;t have an account?{' '}
            <Link href='/signup' className='underline underline-offset-4'>
              Sign up
            </Link>
          </div>
        </div>
      </CardContent>
    </Card>
  );
};

function LoginFormContent() {
  const searchParams = useSearchParams();
  const router = useRouter();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const { error, setError, resetErrors, clearErrorForKey, setErrorKey } =
    useErrorKeys<ErrorKey>();
  const [showPassword, setShowPassword] = useState(false);

  const loginMutation = useMutation<unknown, ErrorWithCode>({
    mutationFn: async () => {
      await resetErrors();
      if (!validate()) {
        throw new ErrorWithCode('validation failed', { code: 'validation' });
      }

      const result = await authClient.signIn.email({
        email,
        password,
      });

      if (result?.error) {
        const error = new ErrorWithCode(result.error.message, {
          code: result.error.code,
        });

        throw error;
      }
    },
    onError: error => {
      switch (error.code) {
        case 'EMAIL_NOT_VERIFIED':
          setErrorKey('email-not-verified');
          break;
        case 'INVALID_EMAIL_OR_PASSWORD':
          setErrorKey('invalid');
          break;
        case 'validation':
          break;
        default:
          setErrorKey('unknown');
          break;
      }
    },
    onSuccess: () => {
      router.replace(safeRedirectPath(searchParams.get('from')));
    },
  });

  const googleLoginMutation = useMutation<unknown, ErrorWithCode>({
    mutationFn: async () => {
      await resetErrors();
      await authClient.signIn.social({
        provider: 'google',
        callbackURL: '/',
        newUserCallbackURL: '/',
      });
    },
    onError: () => {
      setErrorKey('unknown');
    },
  });

  const togglePasswordVisibility = () => {
    setShowPassword(prev => !prev);
  };

  const validate = () => {
    const nextErrors = new Set<ErrorKey>();
    if (!validateEmail(email)) {
      nextErrors.add('email');
    }
    if (!password) {
      nextErrors.add('password');
    } else if (!validatePassword(password)) {
      nextErrors.add('invalid');
    }
    setError(nextErrors);
    return nextErrors.size === 0;
  };

  const handleEmailChange = (evt: React.ChangeEvent<HTMLInputElement>) => {
    clearErrorForKey('email');
    clearErrorForKey('invalid');
    setEmail(evt.target.value);
  };

  const handlePasswordChange = (evt: React.ChangeEvent<HTMLInputElement>) => {
    clearErrorForKey('password');
    clearErrorForKey('invalid');
    setPassword(evt.target.value);
  };

  return (
    <Card>
      <CardHeader className='text-center'>
        <CardTitle className='text-xl'>Welcome back</CardTitle>
        <CardDescription>Login with an external account</CardDescription>
      </CardHeader>
      <CardContent>
        <div className='grid gap-6'>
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
              Or continue with
            </span>
          </div>
          <div className='grid gap-6'>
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
                <Link
                  href={`/forgot-password${email ? `?email=${encodeURIComponent(email)}` : ''}`}
                  className='ml-auto text-sm underline-offset-4 hover:underline'
                >
                  Forgot your password?
                </Link>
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
                      loginMutation.mutate();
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
            <div>
              {error.size > 0 && (
                <div className='mb-4'>
                  {error.has('invalid') && (
                    <span className='block text-center text-sm text-red-500'>
                      Invalid email or password
                    </span>
                  )}
                  {error.has('email-not-verified') && (
                    <span className='block text-center text-sm'>
                      Please verify your email to continue.
                    </span>
                  )}
                </div>
              )}
              <MutationButton
                type='submit'
                className='w-full cursor-pointer'
                mutation={loginMutation}
                keepSpinner
                disabled={error.size > 0}
              >
                Login
              </MutationButton>
            </div>
          </div>
          <div className='text-center text-sm'>
            Don&apos;t have an account?{' '}
            <Link href='/signup' className='underline underline-offset-4'>
              Sign up
            </Link>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}

export function LoginForm() {
  return (
    <Suspense fallback={<ReadOnlyForm />}>
      <LoginFormContent />
    </Suspense>
  );
}
