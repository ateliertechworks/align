'use client';
import { Copy } from 'lucide-react';
import type { ReactNode } from 'react';
import { useToast } from '@/components/ui/toast';

async function copyText(text: string) {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    // Plain http (e.g. testing on a phone over Wi-Fi) has no clipboard API.
    const t = document.createElement('textarea');
    t.value = text;
    t.style.cssText = 'position:fixed;opacity:0';
    (document.querySelector('dialog[open]') ?? document.body).append(t);
    t.select();
    const ok = document.execCommand('copy');
    t.remove();
    return ok;
  }
}

export function CopyButton({ text, label, children }: { text: () => string; label?: string; children?: ReactNode }) {
  const toast = useToast();
  return (
    <button type="button" className={children ? 'btn g s' : 'btn g s icon'} aria-label={label}
      onClick={async () => {
        const t = text();
        if (!t) toast('Nothing to copy yet.', true);
        else if (await copyText(t)) toast('Copied');
        else toast('Copy failed. Select the text and copy manually.', true);
      }}>
      <Copy size={15} aria-hidden /> {children}
    </button>
  );
}
