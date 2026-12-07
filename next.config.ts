import type { NextConfig } from 'next';

const common = [
  { key: 'X-Content-Type-Options', value: 'nosniff' },
  { key: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=()' },
];
const csp = (ancestors: string) => ({ key: 'Content-Security-Policy', value: `frame-ancestors ${ancestors}; base-uri 'self'; object-src 'none'` });

const config: NextConfig = {
  poweredByHeader: false,
  turbopack: { root: __dirname },
  // Chrome for page photos is used by one function only and must not be bundled.
  serverExternalPackages: ['@sparticuz/chromium', 'puppeteer-core'],
  outputFileTracingIncludes: { '/api/photo': ['./node_modules/@sparticuz/chromium/bin/**'] },
  experimental: { serverActions: { bodySizeLimit: '2mb' } },
  async headers() {
    return [
      // The app itself can never be framed. Only the sample website and prototypes (which send their own headers) can, and only by this app.
      { source: '/((?!demo-site|p/).*)', headers: [...common, csp("'none'"), { key: 'X-Frame-Options', value: 'DENY' }, { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' }] },
      { source: '/demo-site/:path*', headers: [...common, csp("'self'")] },
      { source: '/sw.js', headers: [{ key: 'Cache-Control', value: 'no-cache, no-store, must-revalidate' }] },
      // Invite tokens live in the URL, so never send that URL anywhere as a referrer.
      { source: '/invite/:path*', headers: [{ key: 'Referrer-Policy', value: 'no-referrer' }] },
    ];
  },
};
export default config;
