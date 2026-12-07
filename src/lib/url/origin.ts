import 'server-only';
import { headers } from 'next/headers';
import { env } from '../env';

/** Public origin of this app: APP_URL, or else the address the request came in on. */
export async function appOrigin() {
  const configured = env().appUrl;
  if (configured) return new URL(configured).origin;
  const h = await headers();
  const host = h.get('x-forwarded-host') ?? h.get('host') ?? 'localhost:3000';
  return `${h.get('x-forwarded-proto') ?? 'http'}://${host}`;
}
