import type { Metadata, Viewport } from 'next';
import { Bricolage_Grotesque, Inter, Noto_Sans_Tamil } from 'next/font/google';
import type { ReactNode } from 'react';
import { PwaSetup } from '@/components/pwa/install';
import { ToastProvider } from '@/components/ui/toast';
import { APP_NAME } from '@/lib/config';
import './globals.css';

const font = Inter({ subsets: ['latin'], variable: '--font-app', display: 'swap' });
/** Only for Tamil letters, which Inter does not have. The browser loads it when a page contains them. */
const tamil = Noto_Sans_Tamil({ subsets: ['tamil'], variable: '--font-tamil', display: 'swap', preload: false });
const display = Bricolage_Grotesque({ subsets: ['latin'], variable: '--font-display', display: 'swap' });

export const metadata: Metadata = {
  title: { default: APP_NAME, template: `%s · ${APP_NAME}` },
  description: 'Turn unclear client requests into clear briefs, then review a prototype together.',
  robots: { index: false },
  appleWebApp: { capable: true, title: APP_NAME, statusBarStyle: 'black-translucent' },
};
export const viewport: Viewport = { width: 'device-width', initialScale: 1, viewportFit: 'cover', themeColor: '#22384f', colorScheme: 'light' };

export default function RootLayout({ children }: { children: ReactNode }) {
  return <html lang="en" className={`${font.variable} ${display.variable} ${tamil.variable}`}><body><PwaSetup /><ToastProvider>{children}</ToastProvider></body></html>;
}
