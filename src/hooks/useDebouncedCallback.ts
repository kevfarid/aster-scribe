"use client";

import { useEffect, useState } from "react";

function createDebouncer<A extends unknown[]>(delay: number) {
  let timer: ReturnType<typeof setTimeout> | null = null;
  let pending: A | null = null;
  let latest: ((...args: A) => void) | null = null;

  const call = (...args: A) => {
    pending = args;
    if (timer) clearTimeout(timer);
    timer = setTimeout(() => {
      pending = null;
      latest?.(...args);
    }, delay);
  };
  const flush = () => {
    if (timer) clearTimeout(timer);
    if (pending) {
      const args = pending;
      pending = null;
      latest?.(...args);
    }
  };
  const cancel = () => {
    if (timer) clearTimeout(timer);
    pending = null;
  };
  const setFn = (fn: (...args: A) => void) => {
    latest = fn;
  };
  return Object.assign(call, { flush, cancel, setFn });
}

/** Debounced callback that always calls the latest `fn` and flushes pending work on unmount. */
export function useDebouncedCallback<A extends unknown[]>(fn: (...args: A) => void, delay: number) {
  const [debouncer] = useState(() => createDebouncer<A>(delay));

  useEffect(() => {
    debouncer.setFn(fn);
  });

  useEffect(() => () => debouncer.flush(), [debouncer]);

  return debouncer;
}
