import Image from 'next/image';
import Link from 'next/link';
import { cn } from '@workspace/ui/lib/utils';
import { APP_NAME } from '@/lib/constants';

const Footer = ({ className }: { className?: string }) => {
  return (
    <footer className={cn('py-20', className)}>
      <div className='text-muted-foreground flex flex-col items-center justify-between gap-6 border-t pt-8 text-sm font-medium lg:flex-row'>
        <div className='flex items-center gap-2'>
          <Image
            src='/logo.svg'
            alt={`${APP_NAME} logo`}
            className='h-6 w-6'
            width={24}
            height={24}
          />
          <span>
            © {new Date().getFullYear()} {APP_NAME}
          </span>
        </div>
        <ul className='flex gap-4'>
          <li className='hover:text-primary'>
            <Link href='/terms'>Terms and Conditions</Link>
          </li>
          <li className='hover:text-primary'>
            <Link href='/privacy'>Privacy Policy</Link>
          </li>
        </ul>
      </div>
    </footer>
  );
};

export default Footer;
