import { useId, type ComponentProps } from 'react';

export function Field({ label, error, hint, ...p }: ComponentProps<'input'> & { label: string; error?: string; hint?: string }) {
  const id = useId();
  return (
    <div>
      <label htmlFor={id}>{label}</label>
      <input id={id} aria-invalid={!!error} aria-describedby={error || hint ? `${id}-d` : undefined} {...p} />
      {(error || hint) && <p id={`${id}-d`} className={error ? 'err' : 'sm text-mut mt-1'}>{error ?? hint}</p>}
    </div>
  );
}
