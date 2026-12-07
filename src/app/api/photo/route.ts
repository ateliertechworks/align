import { z } from 'zod';
import { currentUser } from '@/lib/auth/session';
import { AppError } from '@/lib/errors';
import { sniffImage } from '@/lib/image';
import { backupPhoto, takePhoto } from '@/lib/photo/take-photo';
import { rateLimit } from '@/lib/rate-limit';
import { appOrigin } from '@/lib/url/origin';
import { pageUrl } from '@/lib/url/page-path';
import { photoTarget } from '@/services/review';

export const maxDuration = 60;
const schema = z.object({ projectId: z.string().max(60), path: z.string().max(500), device: z.enum(['DESKTOP', 'MOBILE']) });

/** A photo of one page of the website connected to the project. It cannot be pointed at any other site. */
export async function POST(req: Request) {
  const fail = (error: string, status: number) => Response.json({ error }, { status });
  try {
    const user = await currentUser();
    if (!user) return fail('Please sign in again.', 401);
    const { projectId, path, device } = schema.parse(await req.json());
    const origin = await appOrigin(), site = await photoTarget(projectId, user, origin);
    const url = pageUrl(site, path);
    if (!url) return fail('Unknown page.', 400);
    await rateLimit(`photo:${user.id}`, 150, 3600);
    const trusted = new URL(url).origin === origin && /^\/(demo-site|p)\//.test(new URL(url).pathname);
    let photo: Uint8Array;
    try {
      photo = await takePhoto(url, device, trusted);
    } catch (e) {
      console.error('Chrome photo failed:', e);
      if (trusted) throw e;
      photo = await backupPhoto(url, device);
    }
    return new Response(new Uint8Array(photo), { headers: { 'Content-Type': sniffImage(photo) ?? 'application/octet-stream', 'Cache-Control': 'private, no-store' } });
  } catch (e) {
    if (e instanceof AppError) return fail(e.message, 400);
    console.error(e);
    return fail('The photo could not be taken.', 502);
  }
}
