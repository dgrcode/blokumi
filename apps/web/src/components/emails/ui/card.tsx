import { Heading, Section, Text } from '@react-email/components';
import { cn } from '@workspace/ui/lib/utils';

function Card({ className, children }: React.ComponentProps<'table'>) {
  return (
    <Section
      className={cn(
        'w-full max-w-[384px] rounded-xl border bg-white p-6 text-[#101828]',
        className
      )}
    >
      {children}
    </Section>
  );
}

function CardHeader({ className, children }: React.ComponentProps<'div'>) {
  return (
    <Section className={cn('mb-6 text-center', className)}>{children}</Section>
  );
}

function CardTitle({ className, children }: React.ComponentProps<'div'>) {
  return (
    <Heading className={cn('mb-1.5 text-xl', className)}>{children}</Heading>
  );
}
function CardDescription({ className, children }: React.ComponentProps<'div'>) {
  return (
    <Text className={cn('mt-0 text-[#6a7282]', className)}>{children}</Text>
  );
}

export { Card, CardTitle, CardHeader, CardDescription };
