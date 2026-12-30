import { create } from 'zustand';

type GlobalStore = {
  isLoggingOut: boolean;
  setIsLoggingOut: (isLoggingOut: boolean) => void;
};

export const useGlobalStore = create<GlobalStore>(set => ({
  isLoggingOut: false,
  setIsLoggingOut: (isLoggingOut: boolean) => set({ isLoggingOut }),
}));
