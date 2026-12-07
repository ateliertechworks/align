import { describe, expect, it } from 'vitest';
import { sniffImage, validateImage } from '@/lib/image';
import { centredScroll, cropAround, howFar, markAt } from '@/lib/review/geometry';
import { parseSiteMessage } from '@/lib/review/messages';
import { hashToken, newToken } from '@/lib/tokens';
import { embedStatusFromHeaders, inspectSite, isPublicHost, pagesFromHtml } from '@/lib/url/inspect-site';
import { isPagePath, pageUrl, samePage } from '@/lib/url/page-path';
import { isPublicIp, parsePublicUrl } from '@/lib/url/public-url';
import type { Mark } from '@/types';

describe('public URLs', () => {
  it.each(['https://example.com', 'http://a.co/x?y=1', 'https://8.8.8.8'])('accepts %s', (u) => expect(parsePublicUrl(u).href).toContain('http'));
  it.each(['', 'example.com', 'ftp://example.com', 'javascript:alert(1)', 'https://u:p@example.com', 'http://localhost:3000', 'http://127.1', 'http://2130706433', 'http://0x7f.1',
    'http://10.0.0.1', 'http://172.16.4.4', 'http://192.168.1.1', 'http://169.254.169.254', 'http://[::1]', 'http://[::ffff:10.0.0.1]', 'http://[fd00::1]', 'http://x.local', 'http://localhost.',
    'http://intranet', `https://example.com/${'a'.repeat(2050)}`])('rejects %s', (u) => expect(() => parsePublicUrl(u)).toThrow());
  it('classifies addresses', () => {
    expect(['1.1.1.1', '2606:4700::1111'].every(isPublicIp)).toBe(true);
    expect(['100.64.0.1', '0.0.0.0', 'fe80::1', '64:ff9b::a00:1', '2002:a00:1::', 'nope'].some(isPublicIp)).toBe(false);
  });
  it('never connects to a hostname that resolves to a private address', async () => {
    expect((await inspectSite('http://localtest.me', 'https://app.com')).embedStatus).toBe('UNKNOWN');
    expect(await isPublicHost('localhost')).toBe(false);
    expect(await isPublicHost('[::1]')).toBe(false);
    expect(await isPublicHost('169.254.169.254')).toBe(false);
  });
  it('lists only the site’s own pages', () => {
    const html = '<a href="/">Logo</a><a class="x" href="/menu"><b>Our</b> menu</a><a href="/menu/">Again</a><a href="about.html">About &amp; team</a><a href="https://evil.com/x">X</a><a href="/a.pdf">PDF</a><a href="javascript:alert(1)">J</a><a href="#top">T</a>';
    expect(pagesFromHtml(html, new URL('https://a.com/'))).toEqual([{ path: '/', label: 'Home' }, { path: '/menu', label: 'Our menu' }, { path: '/about.html', label: 'About & team' }]);
  });
  it('reads embedding headers', () => {
    const s = (h: Record<string, string>) => embedStatusFromHeaders(h, 'https://app.com');
    expect(s({})).toBe('EMBEDDABLE');
    expect(s({ 'x-frame-options': 'SAMEORIGIN' })).toBe('BLOCKED');
    expect(s({ 'content-security-policy': "default-src 'self'; frame-ancestors 'none'" })).toBe('BLOCKED');
    expect(s({ 'content-security-policy': 'frame-ancestors https://app.com', 'x-frame-options': 'DENY' })).toBe('EMBEDDABLE');
  });
});

describe('review script messages', () => {
  it('validates page paths', () => {
    expect(isPagePath('/menu?a=1#b')).toBe(true);
    for (const p of ['//evil.com', '/\\evil.com', 'menu', '/\t/evil.com', `/${'a'.repeat(500)}`, null]) expect(isPagePath(p)).toBe(false);
    expect(pageUrl('https://a.com/x', '/menu')).toBe('https://a.com/menu');
    expect(pageUrl('https://a.com', '//evil.com')).toBeNull();
    expect(samePage('/menu/', '/menu#top')).toBe(true);
    expect(samePage('/#/a', '/#/b')).toBe(false);
  });
  it('accepts only well-formed messages', () => {
    expect(parseSiteMessage({ pw: 1, path: '/a', sy: -5 })).toEqual({ kind: 'page', path: '/a', scrollY: 0 });
    expect(parseSiteMessage({ pw: 3, id: 1, img: 'data:image/svg+xml,<svg>' })).toEqual({ kind: 'shot', id: 1, image: null });
    for (const m of [null, 'x', {}, { pw: 1, path: '//x' }, { pw: 3 }]) expect(parseSiteMessage(m)).toBeNull();
  });
  it('finds a mark again and cuts the photo around it', () => {
    const m: Mark = { shape: 'BOX', left: 500, top: 1400, width: 100, height: 80, device: 'DESKTOP', viewW: 1280, pageH: 2880, pagePath: '/a' };
    expect(centredScroll(m, 600)).toBe(1140);
    expect(howFar(m)).toBe(50);
    expect(cropAround(m, 1280, 0, 2880)).toEqual({ top: 1056, height: 768 });
    expect(cropAround({ ...m, top: 10 }, 1280, 0, 2880).top).toBe(0);
    expect(cropAround(m, 1280, 0, 300)).toEqual({ top: 0, height: 300 });
    const tap = markAt(2, 2870, 390, 0, 2880);
    expect([tap.left, tap.top + tap.height]).toEqual([0, 2880]);
  });
});

describe('tokens and images', () => {
  it('creates strong tokens and stores only a hash', () => {
    const t = newToken();
    expect(Buffer.from(t, 'base64url')).toHaveLength(32);
    expect(hashToken(t)).toMatch(/^[0-9a-f]{64}$/);
    expect(newToken()).not.toBe(t);
  });
  it('checks magic bytes and size', () => {
    expect(sniffImage(new Uint8Array([0xff, 0xd8, 0xff, 0xe0]))).toBe('image/jpeg');
    expect(() => validateImage(new TextEncoder().encode('<svg onload=alert(1)>'))).toThrow('JPEG');
    expect(() => validateImage(new Uint8Array(1024 * 1024 + 1))).toThrow('large');
  });
});
