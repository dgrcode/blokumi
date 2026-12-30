'use client';

import Image from 'next/image';
import Link from 'next/link';
import { Button } from '@workspace/ui/components/button';
import { APP_NAME } from '@/lib/constants';
import { useUser } from '@/hooks/useUser';

const Header = () => {
  const user = useUser();

  return (
    <header className='p-4'>
      <div className='container mx-auto'>
        <nav className='flex items-center justify-between'>
          <Link href='/' className='flex items-center gap-2'>
            <Image
              src='/logo.svg'
              className='max-h-8'
              alt={`${APP_NAME} logo`}
              width={32}
              height={32}
            />
            <span className='text-lg font-semibold tracking-tighter'>
              {APP_NAME}
            </span>
          </Link>
          <div className='flex items-center gap-2 sm:gap-4'>
            <Button variant='link' className='hidden sm:inline-flex' asChild>
              <Link href='/#features'>Features</Link>
            </Button>
            {!user && (
              <>
                <Button variant='link' className='cursor-pointer' asChild>
                  <Link href='/login'>Login</Link>
                </Button>
                <Button className='cursor-pointer' asChild>
                  <Link href='/signup'>Create account</Link>
                </Button>
              </>
            )}
          </div>
        </nav>
      </div>
    </header>
  );
};

export default Header;
