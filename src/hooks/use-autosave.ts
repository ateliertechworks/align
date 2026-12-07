'use client';
import { useCallback, useEffect, useRef, useState } from 'react';
import { useToast } from '@/components/ui/toast';
import type { ActionResult } from '@/types';

type Save<T> = (value: T, version: number) => Promise<ActionResult<{ version: number }>>;

/**
 * Local state that saves itself shortly after the last edit, on demand (flush) and when leaving the page.
 * Saves run one after another, each with the version returned by the previous one.
 */
export function useAutosave<T>(initial: T, initialVersion: number, save: Save<T>) {
  const toast = useToast();
  const [value, setValue] = useState(initial);
  const [s] = useState(() => ({
    value: initial, version: initialVersion, dirty: false, failed: false,
    timer: undefined as ReturnType<typeof setTimeout> | undefined, queue: Promise.resolve(true),
  }));
  const box = useRef(s);
  const saveRef = useRef(save);
  useEffect(() => { saveRef.current = save; });

  const flush = useCallback((): Promise<boolean> => {
    const c = box.current;
    clearTimeout(c.timer);
    return (c.queue = c.queue.then(async () => {
      if (!c.dirty) return true;
      c.dirty = false;
      let error = 'Could not save. Check your connection and try again.';
      try {
        const r = await saveRef.current(c.value, c.version);
        if (r?.ok) {
          c.version = r.data.version;
          c.failed = false;
          return true;
        }
        if (r) error = r.error;
      } catch { /* offline */ }
      c.dirty = true;
      if (!c.failed) toast(error, true);
      c.failed = true;
      return false;
    }));
  }, [toast]);

  const set = useCallback((next: T | ((v: T) => T), now = false) => {
    const c = box.current;
    c.value = typeof next === 'function' ? (next as (v: T) => T)(c.value) : next;
    c.dirty = true;
    c.failed = false;
    setValue(c.value);
    clearTimeout(c.timer);
    if (now) void flush();
    else c.timer = setTimeout(flush, 1000);
  }, [flush]);

  /** Replaces the content with what the server just returned. */
  const reset = useCallback((next: T, version: number) => {
    const c = box.current;
    clearTimeout(c.timer);
    Object.assign(c, { value: next, version, dirty: false, failed: false });
    setValue(next);
  }, []);

  useEffect(() => {
    const c = box.current;
    const warn = (e: BeforeUnloadEvent) => { if (c.dirty) e.preventDefault(); };
    addEventListener('beforeunload', warn);
    return () => {
      removeEventListener('beforeunload', warn);
      void flush();
    };
  }, [flush]);

  return { value, set, flush, reset };
}
