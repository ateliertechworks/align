'use client';
import { createContext, use, useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import type { ActionResult } from '@/types';

type Toast = (message: string, error?: boolean) => void;
const Ctx = createContext<Toast>(() => {});
export const useToast = () => use(Ctx);

export function ToastProvider({ children }: { children: ReactNode }) {
  const [list, setList] = useState<{ id: number; message: string; error: boolean }[]>([]);
  const next = useRef(0), box = useRef<HTMLDivElement>(null);
  const toast = useCallback<Toast>((message, error = false) => {
    const id = next.current++;
    setList((l) => [...l.slice(-2), { id, message, error }]);
    setTimeout(() => setList((l) => l.filter((t) => t.id !== id)), error ? 5000 : 2600);
  }, []);
  // Re-enter the top layer each time, so toasts also show above an open <dialog>.
  useEffect(() => {
    const el = box.current;
    if (!el?.showPopover) return;
    if (el.matches(':popover-open')) el.hidePopover();
    if (list.length) el.showPopover();
  }, [list]);
  return (
    <Ctx value={toast}>
      {children}
      <div ref={box} className="toasts" popover="manual" role="status" aria-live="polite" style={list.length ? undefined : { display: 'none' }}>
        {list.map((t) => <div key={t.id} className={t.error ? 'e' : ''}>{t.message}</div>)}
      </div>
    </Ctx>
  );
}

/** Runs a server action with a busy flag and shows its result as a toast. */
export function useAction() {
  const toast = useToast();
  const [busy, setBusy] = useState(false);
  const run = useCallback(async <T,>(fn: () => Promise<ActionResult<T>>): Promise<ActionResult<T>> => {
    setBusy(true);
    try {
      const r = await fn();
      // A redirecting action resolves without a result.
      if (r && !r.ok) toast(r.error, true);
      else if (r?.message) toast(r.message);
      return r ?? { ok: false, error: '' };
    } catch (e) {
      // redirect() inside an action rejects the promise while the router navigates. That is success, not a failure.
      if (String((e as { digest?: unknown } | null)?.digest ?? '').startsWith('NEXT_')) return { ok: false, error: '' };
      const error = 'Could not reach the server. Check your connection and try again.';
      toast(error, true);
      return { ok: false, error };
    } finally {
      setBusy(false);
    }
  }, [toast]);
  return { run, busy };
}
