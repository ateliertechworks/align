'use client';
import { Download } from 'lucide-react';
import { useEffect, useState, useSyncExternalStore } from 'react';
import { Dialog } from '@/components/ui/dialog';
import { APP_NAME } from '@/lib/config';
import { cx } from '@/lib/utils';

interface InstallEvent extends Event { prompt: () => Promise<void>; userChoice: Promise<{ outcome: string }> }
let offer: InstallEvent | null = null, done = false;
const listeners = new Set<() => void>();
const tell = () => listeners.forEach((l) => l());
// Chrome may offer the installation before any button is on screen, so listen as soon as the script loads.
if (typeof window !== 'undefined') {
  addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); offer = e as InstallEvent; tell(); });
  addEventListener('appinstalled', () => { offer = null; done = true; tell(); });
}
const subscribe = (cb: () => void) => { listeners.add(cb); return () => void listeners.delete(cb); };
const installed = () => done || matchMedia('(display-mode: standalone)').matches || (navigator as { standalone?: boolean }).standalone === true;

export function PwaSetup() {
  useEffect(() => {
    if (process.env.NODE_ENV === 'production' && 'serviceWorker' in navigator) navigator.serviceWorker.register('/sw.js', { updateViaCache: 'none' }).catch(() => {});
  }, []);
  return null;
}

/** Uses the browser's own prompt when there is one, and otherwise explains the two taps it takes. */
export function InstallButton({ big, nav }: { big?: boolean; nav?: boolean }) {
  const hidden = useSyncExternalStore(subscribe, installed, () => false);
  const [help, setHelp] = useState(false);
  if (hidden) return null;
  async function install() {
    const e = offer;
    if (!e) return setHelp(true);
    offer = null;
    await e.prompt();
  }
  const ios = help && (/iphone|ipad|ipod/i.test(navigator.userAgent) || (/mac/i.test(navigator.userAgent) && navigator.maxTouchPoints > 1));
  return (
    <>
      <button type="button" className={nav ? 'nav' : cx('btn', !big && 'g s')} onClick={install}><Download size={16} aria-hidden /> Install app</button>
      {help && (
        <Dialog title={`Install ${APP_NAME}`} onClose={() => setHelp(false)}>
          <p className="mb-4">{ios ? 'Tap the Share button in Safari, then “Add to Home Screen”.' : 'Open your browser’s menu and choose “Install app” or “Add to Home screen”. In Chrome and Edge on a computer, there is also an install icon in the address bar.'}</p>
          <button className="btn" onClick={() => setHelp(false)}>Got it</button>
        </Dialog>
      )}
    </>
  );
}
