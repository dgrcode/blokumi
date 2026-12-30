import { UseMutationResult } from '@tanstack/react-query';
import { VariantProps } from 'class-variance-authority';
import { AnimatePresence, motion } from 'motion/react';
import { FaCheck, FaSpinner } from 'react-icons/fa6';
import { Button, buttonVariants } from '@workspace/ui/components/button';
import { cn } from '@workspace/ui/lib/utils';

function MutationButton<
  TData = unknown,
  TError = unknown,
  TVariables = void,
  TContext = unknown,
>({
  className,
  variant,
  size,
  asChild = false,
  onClick,
  disabled = false,
  mutation,
  mutationArgs,
  loadingText,
  successText,
  children,
  keepSpinner = false,
  ...props
}: React.ComponentProps<'button'> &
  VariantProps<typeof buttonVariants> & {
    asChild?: boolean;
    onClick?: () => void;
    disabled?: boolean;
    mutation: UseMutationResult<
      TData,
      TError,
      TVariables | undefined,
      TContext
    >;
    mutationArgs?: TVariables;
    loadingText?: string;
    successText?: string;
    keepSpinner?: boolean;
  }) {
  const showSpinner = mutation.isPending || (keepSpinner && mutation.isSuccess);

  return (
    <Button
      data-slot='button'
      className={cn(
        'cursor-pointer',
        buttonVariants({ variant, size, className })
      )}
      onClick={() => {
        if (typeof onClick === 'function') {
          onClick();
        } else {
          mutation.mutate(mutationArgs);
        }
      }}
      disabled={mutation.isPending || mutation.isSuccess || disabled}
      asChild={asChild}
      {...props}
    >
      <span key='loading' className='relative flex items-center'>
        <AnimatePresence>
          {showSpinner && (
            <motion.span
              className='flex w-full items-center justify-center'
              initial={{ opacity: 0, scale: 0, width: 0 }}
              animate={{ opacity: 1, scale: 1, width: 'auto' }}
              exit={{ opacity: 0, scale: 0, width: 0 }}
            >
              <FaSpinner
                className={cn('h-4 w-4 animate-spin', loadingText && 'mr-2')}
              />
              {loadingText}
            </motion.span>
          )}
        </AnimatePresence>
        <AnimatePresence>
          {!showSpinner && mutation.isSuccess && (
            <motion.div
              className='overflow-hidden'
              initial={{ width: 0, marginRight: 0 }}
              animate={{ width: 'auto', marginRight: 8 }}
              exit={{
                width: 0,
                marginRight: 0,
                transition: { delay: 0.2 },
              }}
              transition={{ duration: 0.2 }}
            >
              <motion.div
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0, transition: { delay: 0.2 } }}
                exit={{ opacity: 0, y: 20 }}
                transition={{ duration: 0.2 }}
              >
                <FaCheck className='h-4 w-4' />
              </motion.div>
            </motion.div>
          )}
        </AnimatePresence>
        <motion.span
          className='overflow-hidden'
          variants={{
            visible: { opacity: 1, width: 'auto' },
            hidden: { opacity: 0, width: 0 },
          }}
          initial='visible'
          animate={showSpinner ? 'hidden' : 'visible'}
        >
          {mutation.isSuccess ? successText || children : children}
        </motion.span>
      </span>
    </Button>
  );
}

export { MutationButton };
