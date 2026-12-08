'use client';
import { useCallback, useEffect, useState } from 'react';
import { VIEW_WIDTH } from '@/lib/config';
import { loadPhoto, type Photo } from '@/lib/review/annotate';
import type { DeviceMode } from '@/types';

/** Page photos from the server, remembered while the screen is open so that marking starts at once. */
export function usePhotos(projectId: string, /** Changes when the website or prototype changes, so that old photos are not used. */ revision: string | number = 0) {
  const [cache] = useState(() => ({ photos: new Map<string, Promise<Photo>>(), urls: [] as string[] }));
  useEffect(() => () => cache.urls.forEach((u) => URL.revokeObjectURL(u)), [cache]);
  return useCallback((path: string, device: DeviceMode, fresh = false): Promise<Photo> => {
    const key = `${revision} ${device} ${path}`;
    const known = cache.photos.get(key);
    if (known && !fresh) return known;
    const photo = (async () => {
      const r = await fetch('/api/photo', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ projectId, path, device }), signal: AbortSignal.timeout(65_000) });
      if (!r.ok) throw new Error(((await r.json().catch(() => null)) as { error?: string } | null)?.error ?? 'The photo could not be taken.');
      const url = URL.createObjectURL(await r.blob());
      cache.urls.push(url);
      return loadPhoto(url, VIEW_WIDTH[device]);
    })();
    cache.photos.set(key, photo);
    photo.catch(() => cache.photos.delete(key));
    return photo;
  }, [cache, projectId, revision]);
}
