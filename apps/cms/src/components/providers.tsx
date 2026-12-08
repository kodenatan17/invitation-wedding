'use client';

import * as React from 'react';
import { ThemeProvider as NextThemesProvider } from 'next-themes';
import { Toaster } from 'sonner';

export function AppProviders({ children }: { children: React.ReactNode }) {
  return (
    <NextThemesProvider
      attribute="class"
      defaultTheme="light"
      enableSystem={false}
      disableTransitionOnChange
    >
      {children}
      <Toaster
        position="bottom-right"
        richColors
        toastOptions={{
          classNames: {
            toast: 'font-sans text-xs rounded-xl border border-line',
          },
        }}
      />
    </NextThemesProvider>
  );
}
