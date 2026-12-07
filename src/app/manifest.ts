import type { MetadataRoute } from 'next';
import { APP_NAME } from '@/lib/config';

export default function manifest(): MetadataRoute.Manifest {
  const icon = (src: string, size: number, purpose: 'any' | 'maskable' = 'any') => ({ src, sizes: `${size}x${size}`, type: 'image/png', purpose });
  return {
    id: '/', name: APP_NAME, short_name: APP_NAME, description: 'Turn unclear client requests into clear briefs, then review a prototype together.',
    start_url: '/', scope: '/', display: 'standalone', background_color: '#22384f', theme_color: '#22384f', categories: ['productivity', 'business'],
    icons: [icon('/icons/192.png', 192), icon('/icons/512.png', 512), icon('/icons/maskable.png', 512, 'maskable')],
    screenshots: [
      { src: '/icons/wide.png', sizes: '1280x800', type: 'image/png', form_factor: 'wide', label: 'A client message, marked up' },
      { src: '/icons/narrow.png', sizes: '780x1688', type: 'image/png', form_factor: 'narrow', label: 'The instant check on a phone' },
    ],
    shortcuts: [{ name: 'Instant check', url: '/try', icons: [{ src: '/icons/192.png', sizes: '192x192' }] }, { name: 'My projects', url: '/projects', icons: [{ src: '/icons/192.png', sizes: '192x192' }] }],
    // Share a chat message from another app. The service worker answers, so the text does not reach the server.
    share_target: { action: '/try', method: 'get', enctype: 'application/x-www-form-urlencoded', params: { title: 'title', text: 'text', url: 'url' } } as unknown as MetadataRoute.Manifest['share_target'],
  };
}
