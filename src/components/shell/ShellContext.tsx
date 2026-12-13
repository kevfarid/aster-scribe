"use client";

import { createContext, useCallback, useContext, useEffect, useState } from "react";

/** Persisted boolean UI preference (panel open/closed), restored after hydration. */
export function usePersistedToggle(key: string, initial: boolean) {
  const [value, setValue] = useState(initial);

  useEffect(() => {
    const stored = localStorage.getItem(key);
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (stored !== null) setValue(stored === "1");
  }, [key]);

  const toggle = useCallback(() => {
    setValue((v) => {
      localStorage.setItem(key, v ? "0" : "1");
      return !v;
    });
  }, [key]);

  return [value, toggle] as const;
}

interface ShellState {
  /** Whether the session list column is open (large screens only). */
  listOpen: boolean;
  toggleList: () => void;
}

const ShellContext = createContext<ShellState>({ listOpen: true, toggleList: () => {} });

export function ShellProvider({ children }: { children: React.ReactNode }) {
  const [listOpen, toggleList] = usePersistedToggle("aster.sessionList.open", true);
  return <ShellContext.Provider value={{ listOpen, toggleList }}>{children}</ShellContext.Provider>;
}

export const useShell = () => useContext(ShellContext);
