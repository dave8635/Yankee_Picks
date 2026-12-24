import { useEffect, useState } from 'react';

export function usePersistentState<T>(key: string, initial: T | (() => T)) {
  const [value, setValue] = useState<T>(() => {
    try {
      const stored = window.localStorage.getItem(key);
      if (stored) return JSON.parse(stored) as T;
    } catch {
      // Ignore unavailable or malformed storage and fall back to seed data.
    }
    return typeof initial === 'function' ? (initial as () => T)() : initial;
  });

  useEffect(() => {
    try {
      window.localStorage.setItem(key, JSON.stringify(value));
    } catch {
      // Storage can be full or blocked; the app still works for this session.
    }
  }, [key, value]);

  return [value, setValue] as const;
}
