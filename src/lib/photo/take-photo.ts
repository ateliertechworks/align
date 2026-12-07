import { existsSync } from 'node:fs';
import type { Browser } from 'puppeteer-core';
import { VIEW_WIDTH } from '../config';
import { env } from '../env';
import { isPublicHost } from '../url/inspect-site';
import { parsePublicUrl } from '../url/public-url';
import type { DeviceMode } from '@/types';

const LOCAL_CHROME = ['/usr/bin/google-chrome', '/usr/bin/chromium', '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', 'C:/Program Files/Google/Chrome/Application/chrome.exe'];
const MAX_HEIGHT = 8000;
/** Vercel responses may be at most 4.5 MB. */
const MAX_BYTES = 4_000_000;

async function launch(): Promise<Browser> {
  const { default: puppeteer } = await import('puppeteer-core');
  const local = process.env.VERCEL ? undefined : (env().chromePath ?? LOCAL_CHROME.find(existsSync));
  // The visited page is untrusted, so the browser process does not get the app's secrets.
  const clean = () => Object.fromEntries(['PATH', 'HOME', 'TMPDIR', 'LD_LIBRARY_PATH', 'FONTCONFIG_PATH', 'LANG'].map((k) => [k, process.env[k]]));
  if (local) return puppeteer.launch({ executablePath: local, headless: true, env: clean() });
  const { default: chromium } = await import('@sparticuz/chromium');
  const executablePath = await chromium.executablePath();
  return puppeteer.launch({ args: await puppeteer.defaultArgs({ args: chromium.args, headless: 'shell' }), executablePath, headless: 'shell', env: clean() });
}

/** Opens one page in a real Chrome and returns a JPEG of the whole page. `trusted` is this app's own demo site. */
export async function takePhoto(url: string, device: DeviceMode, trusted: boolean): Promise<Uint8Array> {
  const own = new URL(url).origin;
  if (!trusted) parsePublicUrl(url);
  const browser = await launch();
  const stop = setTimeout(() => void browser.close().catch(() => {}), 40_000);
  try {
    const page = await browser.newPage();
    const mobile = device === 'MOBILE';
    await page.setViewport({ width: VIEW_WIDTH[device], height: mobile ? 780 : 800, isMobile: mobile, hasTouch: mobile, deviceScaleFactor: mobile ? 1.5 : 1 });
    await page.emulateMediaFeatures([{ name: 'prefers-reduced-motion', value: 'reduce' }]);

    // Every request, including redirects, may only go to public addresses.
    const hosts = new Map<string, Promise<boolean>>();
    await page.setRequestInterception(true);
    page.on('request', async (r) => {
      let ok = false;
      try {
        const u = new URL(r.url());
        if (u.protocol === 'data:' || u.protocol === 'blob:') ok = true;
        else if (trusted && u.origin === own) ok = true;
        else if (/^https?:$/.test(u.protocol)) {
          if (!hosts.has(u.hostname)) hosts.set(u.hostname, isPublicHost(u.hostname));
          ok = await hosts.get(u.hostname)!;
        }
      } catch { /* blocked */ }
      await (ok ? r.continue() : r.abort()).catch(() => {});
    });

    const reply = await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 20_000 });
    if (!reply) throw new Error('No response');
    const settle = (ms: number) => page.waitForNetworkIdle({ idleTime: 400, concurrency: 2, timeout: ms }).catch(() => {});
    await settle(6000);
    // Scroll through once so that lazy images and reveal animations appear.
    await page.evaluate(async (max) => {
      for (let y = 0; y < Math.min(document.documentElement.scrollHeight, max); y += 600) {
        scrollTo({ top: y, behavior: 'instant' });
        await new Promise((r) => setTimeout(r, 60));
      }
      scrollTo({ top: 0, behavior: 'instant' });
    }, MAX_HEIGHT);
    await settle(4000);
    const height = await page.evaluate(() => Math.max(document.documentElement.scrollHeight, innerHeight));
    const clip = { x: 0, y: 0, width: VIEW_WIDTH[device], height: Math.min(height, MAX_HEIGHT) };
    for (const quality of [78, 55, 30]) {
      const jpeg = await page.screenshot({ type: 'jpeg', quality, clip, captureBeyondViewport: true });
      if (jpeg.length <= MAX_BYTES) return jpeg;
    }
    throw new Error('Photo too large');
  } finally {
    clearTimeout(stop);
    await browser.close().catch(() => {});
  }
}

/** Backup when Chrome cannot start: a free public screenshot service. It only ever receives a public web address. */
export async function backupPhoto(url: string, device: DeviceMode): Promise<Uint8Array> {
  parsePublicUrl(url);
  const size = device === 'MOBILE' ? 'width/780/viewportWidth/390' : 'width/1280/viewportWidth/1280';
  const r = await fetch(`https://image.thum.io/get/${size}/fullpage/noanimate/${url}`, { signal: AbortSignal.timeout(15_000) });
  const body = new Uint8Array(await r.arrayBuffer());
  if (!r.ok || !/^image\//.test(r.headers.get('content-type') ?? '') || body.length < 2000 || body.length > MAX_BYTES) throw new Error(`Backup photo failed: ${r.status}`);
  return body;
}
