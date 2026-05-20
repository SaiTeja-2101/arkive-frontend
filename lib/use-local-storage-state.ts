"use client";

import { useEffect, useState } from "react";

/* -------------------------------------------------------------------------- */
/* useLocalStorageState                                                       */
/*                                                                             */
/* Boolean (or any JSON-serialisable) state that hydrates from localStorage   */
/* on mount and persists every change. The initial render uses `defaultValue` */
/* so server- and first-paint output match; on mount we read the stored      */
/* value (if any) and update.                                                 */
/* -------------------------------------------------------------------------- */

export function useLocalStorageState<T>(
  key: string,
  defaultValue: T,
): [T, (next: T | ((prev: T) => T)) => void] {
  const [value, setValue] = useState<T>(defaultValue);
  const [hydrated, setHydrated] = useState(false);

  // Hydrate once on the client.
  useEffect(() => {
    try {
      const raw = window.localStorage.getItem(key);
      if (raw !== null) setValue(JSON.parse(raw) as T);
    } catch {
      // ignore malformed entries
    }
    setHydrated(true);
  }, [key]);

  // Persist after hydration (otherwise we'd overwrite real storage with the
  // server-default on the first paint).
  useEffect(() => {
    if (!hydrated) return;
    try {
      window.localStorage.setItem(key, JSON.stringify(value));
    } catch {
      // quota or private mode — ignore
    }
  }, [hydrated, key, value]);

  return [value, setValue];
}
