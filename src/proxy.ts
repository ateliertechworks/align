import { NextResponse, type NextRequest } from 'next/server';

/** Cookie presence only. Real authorization happens in pages, actions and services. */
export function proxy(req: NextRequest) {
  return req.cookies.has('pw_session') ? NextResponse.next() : NextResponse.redirect(new URL('/sign-in', req.url));
}
export const config = {
  matcher: ['/dashboard/:path*', '/projects/:path*', '/clients/:path*', '/feedback/:path*', '/completed/:path*', '/settings/:path*', '/client/:path*'],
};
