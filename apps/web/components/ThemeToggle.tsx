'use client';

import { useCallback, useEffect, useState } from 'react';

/**
 * LinkGuard Web — dark / light theme toggle.
 *
 * The selected theme is persisted in localStorage (zero server involvement)
 * and defaults to the system preference, which resolves to dark when the OS
 * prefers a dark scheme. The `dark` class is toggled on `<html>` so Tailwind
 * `dark:` variants apply site-wide.
 */

type Theme = 'dark' | 'light' | 'system';
const STORAGE_KEY = 'linkguard:theme';

function resolveTheme(theme: Theme): 'dark' | 'light' {
  if (theme === 'system') {
    return typeof window !== 'undefined' &&
      window.matchMedia('(prefers-color-scheme: dark)').matches
      ? 'dark'
      : 'light';
  }
  return theme;
}

export function ThemeToggle() {
  const [theme, setTheme] = useState<Theme>('system');
  const [resolved, setResolved] = useState<'dark' | 'light'>('light');
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
    try {
      const stored = localStorage.getItem(STORAGE_KEY);
      if (stored === 'dark' || stored === 'light' || stored === 'system') {
        setTheme(stored);
      }
    } catch {
      // localStorage unavailable — keep the default.
    }
  }, []);

  useEffect(() => {
    if (!mounted) return;
    const resolvedTheme = resolveTheme(theme);
    setResolved(resolvedTheme);
    const root = document.documentElement;
    root.classList.remove('light', 'dark');
    root.classList.add(resolvedTheme);
    try {
      localStorage.setItem(STORAGE_KEY, theme);
    } catch {
      // localStorage unavailable — class still applied above.
    }
  }, [theme, mounted]);

  const toggle = useCallback(() => {
    setTheme((prev) =>
      prev === 'dark' ? 'light' : prev === 'light' ? 'system' : 'dark',
    );
  }, []);

  const label = resolved === 'dark' ? 'Switch to light mode' : 'Switch to dark mode';
  const icon = resolved === 'dark' ? '☀️' : '🌙';

  if (!mounted) return null;

  return (
    <button
      onClick={toggle}
      aria-label={label}
      title={label}
      className="rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-800 px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700 transition-colors"
    >
      {icon}
    </button>
  );
}
