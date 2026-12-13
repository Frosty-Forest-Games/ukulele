import { useEffect, useState } from 'react';
import type { Theme } from './store';

const dark = window.matchMedia('(prefers-color-scheme: dark)');

/** Whether the screen is dark right now (following the device when theme is "system"). */
export function useIsDark(theme: Theme): boolean {
  const [systemDark, setSystemDark] = useState(dark.matches);
  useEffect(() => {
    const on = () => setSystemDark(dark.matches);
    dark.addEventListener('change', on);
    return () => dark.removeEventListener('change', on);
  }, []);
  return theme === 'dark' || (theme === 'system' && systemDark);
}

/** Puts the chosen theme on the page and the phone's status bar colour. */
export function useApplyTheme(theme: Theme) {
  const isDark = useIsDark(theme);
  useEffect(() => {
    const root = document.documentElement;
    if (theme === 'system') delete root.dataset.theme;
    else root.dataset.theme = theme;
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content', isDark ? '#1b1714' : '#b5542c');
  }, [theme, isDark]);
}
