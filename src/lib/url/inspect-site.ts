import { lookup } from 'node:dns';
import http from 'node:http';
import https from 'node:https';
import type { LookupFunction } from 'node:net';
import type { EmbedStatus, SitePage } from '@/types';
import { isPagePath } from './page-path';
import { isPublicIp, parsePublicUrl } from './public-url';

/** Validates the address that is actually connected to, which also defeats DNS rebinding. */
const safeLookup: LookupFunction = (host, opts, cb) => {
  lookup(host, { ...opts, all: true }, (err, list) => {
    if (err) return cb(err, '');
    if (!list.length || list.some((a) => !isPublicIp(a.address))) return cb(new Error('Address not allowed'), '');
    if (opts.all) return cb(null, list);
    cb(null, list[0]!.address, list[0]!.family);
  });
};

/** True when the hostname resolves only to public addresses. */
export const isPublicHost = (host: string) => new Promise<boolean>((resolve) => {
  lookup(host.replace(/^\[|\]$/g, ''), { all: true }, (err, list) => resolve(!err && list.length > 0 && list.every((a) => isPublicIp(a.address))));
});

interface Reply { status: number; headers: http.IncomingHttpHeaders; html: string }
const MAX_HTML = 600_000;

function request(url: URL, signal: AbortSignal): Promise<Reply> {
  return new Promise((resolve, reject) => {
    const req = (url.protocol === 'https:' ? https : http).request(
      url,
      { method: 'GET', lookup: safeLookup, signal, agent: false, headers: { 'user-agent': 'Mozilla/5.0 (site check)', accept: 'text/html' } },
      (res) => {
        const status = res.statusCode ?? 0, headers = res.headers;
        let html = '';
        const done = () => resolve({ status, headers, html });
        if (status !== 200 || !/text\/html/i.test(headers['content-type'] ?? '')) {
          done();
          return void res.destroy();
        }
        res.setEncoding('utf8');
        res.on('data', (c: string) => {
          html += c;
          if (html.length > MAX_HTML) {
            done();
            res.destroy();
          }
        });
        res.on('end', done);
        res.on('error', done);
      },
    );
    req.on('error', reject);
    req.end();
  });
}

const decode = (s: string) => s.replace(/&amp;/g, '&').replace(/&#39;|&apos;/g, "'").replace(/&quot;/g, '"').replace(/&nbsp;/g, ' ');

/** The site's own pages, read from the links on its first page. Only paths and link texts leave this function. */
export function pagesFromHtml(html: string, base: URL): SitePage[] {
  const pages = new Map<string, string>([[base.pathname + base.search, 'Home']]);
  for (const m of html.matchAll(/<a\b[^>]*?\bhref\s*=\s*["']([^"'#]+)[^>]*>([\s\S]{0,400}?)<\/a>/gi)) {
    if (pages.size >= 25) break;
    try {
      const u = new URL(decode(m[1]!), base), path = u.pathname + u.search;
      if (u.origin !== base.origin || !isPagePath(path) || /\.(?!html?$|php$)[a-z0-9]{2,5}$/i.test(u.pathname)) continue;
      if (u.pathname === '/' && !u.search) continue;
      const label = decode(m[2]!.replace(/<[^>]+>/g, ' ')).replace(/\s+/g, ' ').trim().slice(0, 40);
      if (![...pages.keys()].some((k) => k.replace(/\/$/, '') === path.replace(/\/$/, ''))) pages.set(path, label || path);
    } catch { /* not a usable link */ }
  }
  return [...pages].map(([path, label]) => ({ path, label }));
}

export function embedStatusFromHeaders(h: http.IncomingHttpHeaders, appOrigin: string): EmbedStatus {
  const policies = [h['content-security-policy'] ?? []].flat().join(',').split(',');
  const ancestors = policies
    .map((p) => p.split(';').map((d) => d.trim().toLowerCase()).find((d) => /^frame-ancestors(\s|$)/.test(d)))
    .filter((d) => d !== undefined);
  if (ancestors.length) {
    const app = new URL(appOrigin);
    const allows = (src: string) => {
      if (src === '*' || src === app.protocol) return true;
      const host = src.replace(/^https?:\/\//, '').replace(/\/$/, '');
      return host === app.host || (host.startsWith('*.') && app.host.endsWith(host.slice(1)));
    };
    return ancestors.every((d) => d.split(/\s+/).slice(1).some(allows)) ? 'EMBEDDABLE' : 'BLOCKED';
  }
  return /deny|sameorigin/i.test(String(h['x-frame-options'] ?? '')) ? 'BLOCKED' : 'EMBEDDABLE';
}

const bare = (u: URL) => u.hostname.replace(/^www\./, '');

/** Can the site be shown in a frame, and which pages does it have? Also follows redirects such as example.com to www.example.com. */
export async function inspectSite(input: string, appOrigin: string): Promise<{ embedStatus: EmbedStatus; pages: SitePage[]; url: string; gone?: boolean }> {
  const signal = AbortSignal.timeout(6000), start = new URL(input);
  const fallback: SitePage[] = [{ path: start.pathname + start.search, label: 'Home' }];
  try {
    let url = parsePublicUrl(input);
    for (let hop = 0; hop <= 3; hop++) {
      const { status, headers, html } = await request(url, signal);
      if (status >= 300 && status < 400 && headers.location) {
        url = parsePublicUrl(new URL(headers.location, url).href);
        continue;
      }
      if (status === 404 || status === 410) return { embedStatus: 'UNKNOWN', pages: fallback, url: start.href, gone: true };
      if (status < 200 || status >= 300) break;
      return { embedStatus: embedStatusFromHeaders(headers, appOrigin), ...(bare(url) === bare(start) ? { pages: pagesFromHtml(html, url), url: url.href } : { pages: fallback, url: start.href }) };
    }
  } catch {
    /* unreachable, refused or too slow */
  }
  return { embedStatus: 'UNKNOWN', pages: fallback, url: start.href };
}
