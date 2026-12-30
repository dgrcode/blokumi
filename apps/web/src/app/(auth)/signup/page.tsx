import Link from 'next/link';
import { SignupForm } from './SignupForm';

export default function SignupPage() {
  return (
    <>
      <SignupForm />
      <div className='text-muted-foreground *:[a]:hover:text-primary text-center text-xs text-balance *:[a]:underline *:[a]:underline-offset-4'>
        By creating an account, you agree to our{' '}
        <Link href='/terms'>Terms of Service</Link> and{' '}
        <Link href='/privacy'>Privacy Policy</Link>.
      </div>
    </>
  );
}
