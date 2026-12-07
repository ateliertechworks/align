'use client';
import { useEffect, useId, useRef, type ReactNode } from 'react';

/** Native <dialog>: focus trap, Escape and backdrop come from the browser. */
export function Dialog({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null);
  const id = useId();
  useEffect(() => {
    const d = ref.current;
    if (d && !d.open) d.showModal();
    return () => d?.close();
  }, []);
  return (
    <dialog ref={ref} aria-labelledby={id} onCancel={(e) => { e.preventDefault(); onClose(); }} className="w-[calc(100%-28px)] max-w-[460px] p-5">
      <h2 id={id} className="mb-2">{title}</h2>
      {children}
    </dialog>
  );
}

export function ConfirmDialog(p: { title: string; children: ReactNode; confirm: string; busy?: boolean; onConfirm: () => void; onClose: () => void }) {
  return (
    <Dialog title={p.title} onClose={p.onClose}>
      <p className="mb-4">{p.children}</p>
      <div className="row">
        <button className="btn" disabled={p.busy} onClick={p.onConfirm}>{p.confirm}</button>
        <button className="btn g" onClick={p.onClose}>Cancel</button>
      </div>
    </Dialog>
  );
}
