import { cn } from '@workspace/ui/lib/utils';

const PageHeader = ({
  children,
  className,
}: {
  children: React.ReactNode;
  className?: string;
}) => {
  return (
    <header className={cn('container mx-auto block p-8', className)}>
      <h1 className='text-3xl font-bold'>{children}</h1>
    </header>
  );
};

export { PageHeader };
