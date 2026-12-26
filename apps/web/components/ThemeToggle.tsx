'use client';

import { useCallback, useEffect, useState } from 'react';

type Theme = 'dark' | 'light';
const STORAGE_KEY = 'linkguard:theme';

function applyTheme(theme: Theme) {
  const root = document.documentElement;
  root.dataset.theme = theme;
  root.classList.remove('dark', 'light');
  root.classList.add(theme);
}

export function ThemeToggle() {
  const [theme, setTheme] = useState<Theme>('dark');
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    let saved: Theme = 'dark';
    try {
      saved = localStorage.getItem(STORAGE_KEY) === 'light' ? 'light' : 'dark';
    } catch {
      // The pre-hydration default remains dark when storage is unavailable.
    }
    applyTheme(saved);
    setTheme(saved);
    setMounted(true);
  }, []);

  const toggle = useCallback(() => {
    const next: Theme = theme === 'dark' ? 'light' : 'dark';
    applyTheme(next);
    setTheme(next);
    try {
      localStorage.setItem(STORAGE_KEY, next);
    } catch {
      // Theme still changes for this page view when storage is blocked.
    }
  }, [theme]);

  const label = theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode';
  if (!mounted) return null;

  return <button onClick={toggle} aria-label={label} title={label} aria-pressed={theme === 'light'} className="theme-button rounded-lg border px-2.5 py-1.5 text-xs transition hover:brightness-95">{theme === 'dark' ? '☀️' : '🌙'}</button>;
}
