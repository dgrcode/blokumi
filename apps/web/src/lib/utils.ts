import { customAlphabet } from 'nanoid';

// Re-export cn from UI package for convenience
export { cn } from '@workspace/ui/lib/utils';

const alphabet = '0123456789abcdefghijklmnopqrstuvwxyz';
export const nanoid = customAlphabet(alphabet, 16);

export const validateEmail = (email: string) => {
  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  return emailRegex.test(email);
};

export const validatePassword = (password: string) => {
  return password.length >= 8;
};

export const nextAnimationFrame = () =>
  new Promise(resolve => requestAnimationFrame(resolve));
