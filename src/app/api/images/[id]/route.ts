import { currentUser } from '@/lib/auth/session';
import { AppError } from '@/lib/errors';
import { getImage } from '@/services/review';

export async function GET(_: Request, { params }: { params: Promise<{ id: string }> }) {
  const missing = () => new Response('Not found', { status: 404 });
  const user = await currentUser();
  if (!user) return missing();
  try {
    const image = await getImage((await params).id, user);
    return new Response(new Uint8Array(image.data), {
      headers: {
        'Content-Type': image.type, 'Content-Disposition': 'inline', 'X-Content-Type-Options': 'nosniff',
        'Content-Security-Policy': "default-src 'none'; sandbox", 'Cache-Control': 'private, max-age=86400, immutable',
      },
    });
  } catch (e) {
    if (e instanceof AppError) return missing();
    throw e;
  }
}
