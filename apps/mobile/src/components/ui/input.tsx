import { TextInput, type TextInputProps } from 'react-native';
import { cn } from '@/lib/utils';

interface InputProps extends TextInputProps {
  className?: string;
}

export function Input({ className, ...props }: InputProps) {
  return (
    <TextInput
      className={cn(
        'border-border bg-background text-foreground placeholder:text-muted-foreground h-12 rounded-sm border px-3 text-base',
        className
      )}
      placeholderTextColorClassName='accent-stone'
      {...props}
    />
  );
}
