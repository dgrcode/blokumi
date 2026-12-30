import Image from 'next/image';
import Link from 'next/link';
import { APP_NAME } from '@/lib/constants';

export function Header() {
  return (
    <Link href='/' className='flex items-center gap-2 self-center font-medium'>
      <Image src='/logo.svg' alt={`${APP_NAME} logo`} width={32} height={32} />
      {APP_NAME}
    </Link>
  );
}
