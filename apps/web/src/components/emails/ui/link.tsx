import { Link as BaseLink } from '@react-email/components';
import { cn } from '@workspace/ui/lib/utils';

export const Link = ({
  href,
  className,
  children,
}: {
  href: string;
  className?: string;
  children: React.ReactNode;
}) => {
  return (
    <BaseLink
      href={href}
      className={cn(
        'underline underline-offset-4 hover:text-blue-500',
        className
      )}
    >
      {children}
    </BaseLink>
  );
};
