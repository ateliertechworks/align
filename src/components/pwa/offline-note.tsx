'use client';
import { useSyncExternalStore } from 'react';

const subscribe = (cb: () => void) => {
  addEventListener('online', cb);
  addEventListener('offline', cb);
  return () => { removeEventListener('online', cb); removeEventListener('offline', cb); };
};
export function OfflineNote() {
  const online = useSyncExternalStore(subscribe, () => navigator.onLine, () => true);
  return <p role="status">{online ? 'Paste a client message to see what is confirmed, unclear and missing.' : 'You are offline. The instant check still works; your projects return when you reconnect.'}</p>;
}
