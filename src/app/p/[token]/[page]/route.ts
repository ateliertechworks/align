import { renderPrototype } from '@/lib/prototype/render';
import { findPrototype } from '@/services/prototype';

/** The sample prototype. Public but unguessable, like a preview link: the photo browser has no session. */
export async function GET(_: Request, { params }: { params: Promise<{ token: string; page: string }> }) {
  const { token, page } = await params;
  const prototype = await findPrototype(token);
  const html = prototype && renderPrototype(prototype, page);
  return new Response(html || 'This prototype is no longer available.', {
    status: html ? 200 : 404,
    headers: {
      'Content-Type': html ? 'text/html; charset=utf-8' : 'text/plain; charset=utf-8', 'Cache-Control': 'private, no-store', 'X-Robots-Tag': 'noindex',
      'X-Content-Type-Options': 'nosniff', 'Referrer-Policy': 'no-referrer',
      // Only the app's own review script may run, so text from a brief can never become code.
      'Content-Security-Policy': "default-src 'none'; style-src 'unsafe-inline'; script-src 'self'; img-src 'self' data: blob:; form-action 'none'; base-uri 'none'; frame-ancestors 'self'; frame-src 'self'",
    },
  });
}
