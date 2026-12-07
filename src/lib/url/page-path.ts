/** A page path reported by the (untrusted) website. Must stay on the same origin when resolved. */
export function isPagePath(p: unknown): p is string {
  return typeof p === 'string' && p.length <= 500 && /^\/(?![/\\])/.test(p) && !/[\u0000-\u001f\\]/.test(p);
}

/** Resolves a saved page against the deployment, or null if it would leave its origin. */
export function pageUrl(siteUrl: string, path: string): string | null {
  if (!isPagePath(path)) return null;
  try {
    const u = new URL(path, siteUrl);
    return u.origin === new URL(siteUrl).origin ? u.href : null;
  } catch {
    return null;
  }
}

/** What people read. The address of a prototype page is a long token, so only its name is shown. */
export function pageName(path: string) {
  const id = path.match(/^\/p\/[\w-]{43}\/([a-z]+)/)?.[1];
  return id ? id[0]!.toUpperCase() + id.slice(1) : path;
}

/** Ignores a trailing slash and plain #anchors (but not #/hash-router paths). */
export function samePage(a: string, b: string) {
  const norm = (p: string) => {
    const u = new URL(p, 'http://x');
    return u.pathname.replace(/\/$/, '') + u.search + (u.hash.startsWith('#/') ? u.hash : '');
  };
  return norm(a) === norm(b);
}
