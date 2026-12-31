import Image from 'next/image';
import Link from 'next/link';
import { Button } from '@workspace/ui/components/button';
import { APP_NAME, APP_REPOSITORY_URL } from '@/lib/constants';

const Header = () => {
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
            <Button variant='link' asChild>
              <a href={APP_REPOSITORY_URL}>GitHub</a>
            </Button>
          </div>
        </nav>
      </div>
    </header>
  );
};

export default Header;
