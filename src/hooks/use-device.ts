'use client';
import { useState, useSyncExternalStore } from 'react';
import type { DeviceMode } from '@/types';

const query = '(max-width: 700px)';
const subscribe = (cb: () => void) => {
  const m = matchMedia(query);
  m.addEventListener('change', cb);
  return () => m.removeEventListener('change', cb);
};

/** Which version of the website to show. Starts with the phone version on a phone. */
export function useDevice(first: DeviceMode | null = null) {
  const small = useSyncExternalStore(subscribe, () => matchMedia(query).matches, () => false);
  const [chosen, setDevice] = useState(first);
  return { device: chosen ?? (small ? 'MOBILE' : 'DESKTOP'), setDevice } as const;
}
