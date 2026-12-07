'use client';

import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import type { ThemeMode } from '@repo/types';

interface ThemeContextValue {
  theme: ThemeMode;
  source: 'system' | 'manual';
  setTheme: (next: ThemeMode) => void;
  toggleTheme: () => void;
  resetToSystem: () => void;
}

const ThemeContext = createContext<ThemeContextValue | null>(null);

const STORAGE_KEY = 'wedding-theme-override';

function readSystemTheme(): ThemeMode {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
    return 'siang';
  }
  return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'malam' : 'siang';
}

function applyThemeToDocument(theme: ThemeMode): void {
  if (typeof document === 'undefined') return;
  const root = document.documentElement;
  root.dataset.theme = theme;
  root.style.colorScheme = theme === 'malam' ? 'dark' : 'light';
}

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  const [theme, setThemeState] = useState<ThemeMode>('siang');
  const [source, setSource] = useState<'system' | 'manual'>('system');

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const queryTheme = params.get('theme');
    if (queryTheme === 'siang' || queryTheme === 'malam') {
      setThemeState(queryTheme);
      setSource('manual');
      applyThemeToDocument(queryTheme);
      return;
    }

    let saved: string | null = null;
    try {
      saved = window.sessionStorage.getItem(STORAGE_KEY);
    } catch {
      saved = null;
    }

    if (saved === 'siang' || saved === 'malam') {
      setThemeState(saved);
      setSource('manual');
      applyThemeToDocument(saved);
    } else {
      const sys = readSystemTheme();
      setThemeState(sys);
      setSource('system');
      applyThemeToDocument(sys);
    }

    const mq = window.matchMedia('(prefers-color-scheme: dark)');
    const onChange = (event: MediaQueryListEvent) => {
      try {
        if (window.sessionStorage.getItem(STORAGE_KEY)) return;
      } catch {
        // ignore storage restrictions
      }
      const next: ThemeMode = event.matches ? 'malam' : 'siang';
      setThemeState(next);
      setSource('system');
      applyThemeToDocument(next);
    };

    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);

  const setTheme = useCallback((next: ThemeMode) => {
    setThemeState(next);
    setSource('manual');
    applyThemeToDocument(next);
    try {
      window.sessionStorage.setItem(STORAGE_KEY, next);
    } catch {
      // ignore storage errors
    }
  }, []);

  const toggleTheme = useCallback(() => {
    setTheme(theme === 'siang' ? 'malam' : 'siang');
  }, [theme, setTheme]);

  const resetToSystem = useCallback(() => {
    try {
      window.sessionStorage.removeItem(STORAGE_KEY);
    } catch {
      // ignore
    }
    const sys = readSystemTheme();
    setThemeState(sys);
    setSource('system');
    applyThemeToDocument(sys);
  }, []);

  const value = useMemo(
    () => ({ theme, source, setTheme, toggleTheme, resetToSystem }),
    [theme, source, setTheme, toggleTheme, resetToSystem],
  );

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export function useWeddingTheme(): ThemeContextValue {
  const ctx = useContext(ThemeContext);
  if (!ctx) {
    throw new Error('useWeddingTheme must be used inside ThemeProvider');
  }
  return ctx;
}
