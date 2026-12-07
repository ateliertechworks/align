'use client';
import { Eye, EyeOff } from 'lucide-react';
import { useId, useState, type ComponentProps } from 'react';

export function Field({ label, error, hint, ...p }: ComponentProps<'input'> & { label: string; error?: string; hint?: string }) {
  const id = useId(), [show, setShow] = useState(false), secret = p.type === 'password';
  return (
    <div>
      <label htmlFor={id}>{label}</label>
      <div className="relative">
        <input id={id} aria-invalid={!!error} aria-describedby={error || hint ? `${id}-d` : undefined} {...p} type={secret && show ? 'text' : p.type} style={secret ? { paddingRight: 48 } : undefined} />
        {secret && <button type="button" className="absolute inset-y-0 right-0 grid w-11 place-items-center text-mut" aria-label={show ? 'Hide characters' : 'Show characters'} onClick={() => setShow(!show)}>{show ? <EyeOff size={18} aria-hidden /> : <Eye size={18} aria-hidden />}</button>}
      </div>
      {(error || hint) && <p id={`${id}-d`} className={error ? 'err' : 'sm text-mut mt-1'}>{error ?? hint}</p>}
    </div>
  );
}
