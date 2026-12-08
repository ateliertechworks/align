'use client';
import { ExternalLink, Monitor, Smartphone } from 'lucide-react';
import { useCallback, useEffect, useImperativeHandle, useLayoutEffect, useRef, useState, type ReactNode, type Ref } from 'react';
import { pageExistsAction, recheckSiteAction, reportBlockedAction, scriptDetectedAction } from '@/app/actions/review';
import { useAction, useToast } from '@/components/ui/toast';
import { usePreviewMessages, type PagePos } from '@/hooks/use-preview-messages';
import { VIEW_WIDTH } from '@/lib/config';
import type { Photo } from '@/lib/review/annotate';
import { centredScroll } from '@/lib/review/geometry';
import { pageUrl, samePage } from '@/lib/url/page-path';
import { cx } from '@/lib/utils';
import type { DeveloperReview } from '@/services/review';
import type { DeviceMode, Mark } from '@/types';
import { PagePicker } from './page-picker';

export interface PreviewHandle { position: () => PagePos | null; requestShot: () => Promise<string | null>; show: (m: Mark) => void }
export interface ScriptState { detected: boolean; otherOrigin: string | null }
interface Props {
  ref?: Ref<PreviewHandle>; projectId: string; site: NonNullable<DeveloperReview['deployment']>;
  device: DeviceMode; onDevice: (d: DeviceMode) => void;
  /** Takes a photo of a page. Shown when the website cannot be shown live. */
  photo: (path: string, device: DeviceMode) => Promise<Photo>;
  /** The page being looked at. */
  path: string; onPath: (path: string) => void;
  /** Drawn over the live page when the review script tells us where the page is scrolled to. */
  mark?: Mark | null; pulse?: number;
  /** Open with this change in view. */
  start?: Mark | null;
  onScript?: (s: ScriptState) => void;
  /** Covers the live page, e.g. with a photo. The page underneath stays as it is. */
  cover?: ReactNode; note?: ReactNode; footer?: ReactNode;
}

/** Some websites forbid other sites to show them live. A photo of the page works for every public website. */
function PagePhoto({ photo, path, device }: Pick<Props, 'photo' | 'path' | 'device'>) {
  const [src, setSrc] = useState<string | null | undefined>();
  useEffect(() => {
    let on = true;
    photo(path, device).then((p) => on && setSrc(p.image.src), () => on && setSrc(null));
    return () => { on = false; };
  }, [photo, path, device]);
  // eslint-disable-next-line @next/next/no-img-element -- local blob
  if (src) return <div className="photo"><img className="mx-auto w-full" style={{ maxWidth: device === 'MOBILE' ? VIEW_WIDTH.MOBILE : undefined }} src={src} alt="Photo of the page" /></div>;
  return (
    <div className="empty border-0" role="status">
      {src === undefined && <span className="spinner" />}
      <b>This website does not allow live preview</b>
      <p className="sm">{src === undefined ? 'Taking a photo of the page instead…' : 'You can still open it in a new tab, and changes can still be marked on a photo of the page.'}</p>
    </div>
  );
}

export function WebsitePreview({ ref, projectId, photo, site, device, onDevice, path, onPath, mark, pulse, start, onScript, cover, note, footer }: Props) {
  const { run, busy } = useAction(), toast = useToast();
  const pane = useRef<HTMLDivElement>(null), holder = useRef<HTMLDivElement>(null), frame = useRef<HTMLIFrameElement>(null);
  const [size, setSize] = useState<{ w: number; h: number } | null>(null);
  const goal = useRef<{ mark: Mark; until: number } | null>(null);
  const { pos, otherOrigin, post, loaded, getPos, requestShot } = usePreviewMessages(frame, site.url, () => {
    if (!site.scriptDetected) void scriptDetectedAction(projectId);
  });
  const blocked = site.embedStatus === 'BLOCKED';

  useLayoutEffect(() => {
    const el = holder.current;
    if (!el) return;
    const read = () => setSize({ w: el.clientWidth, h: el.clientHeight });
    read();
    const ro = new ResizeObserver(read);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  const detected = pos !== null;
  useEffect(() => onScript?.({ detected, otherOrigin }), [onScript, detected, otherOrigin]);

  // The site always gets a real laptop or phone width and is scaled to fit, so both people see the same layout.
  const viewW = VIEW_WIDTH[device], fit = size ? size.w / viewW : 1;
  const scale = device === 'MOBILE' ? Math.min(1, fit) : fit;
  const viewH = size ? Math.round(size.h / scale) : 800;

  const settle = useCallback(() => {
    const g = goal.current, p = getPos();
    if (!g || !p) return;
    if (Date.now() > g.until) goal.current = null;
    else if (g.mark.pagePath && samePage(g.mark.pagePath, p.path)) post({ sy: centredScroll(g.mark, viewH) });
  }, [getPos, post, viewH]);
  const livePath = pos?.path, pathCb = useRef(onPath), [first] = useState({ path, start });
  useEffect(() => { pathCb.current = onPath; });
  useEffect(() => { if (livePath) pathCb.current(livePath); }, [livePath]);
  useEffect(() => {
    if (!first.start) return;
    goal.current = { mark: first.start, until: Date.now() + 8000 };
    // On small screens the site starts below the fold, where browsers pause it and it cannot report its position.
    if (innerWidth <= 1000) pane.current?.scrollIntoView({ block: 'start' });
  }, [first]);
  // Images may still shift the layout after the page arrives, so adjust once more shortly after.
  useEffect(() => {
    settle();
    const t = setTimeout(settle, 600);
    return () => clearTimeout(t);
  }, [livePath, settle, pulse]);

  const go = useCallback((to: string) => {
    const target = pageUrl(site.url, to);
    if (!target) return;
    onPath(to);
    if (frame.current) frame.current.src = target;
  }, [onPath, site.url]);

  async function goTyped(to: string) {
    const r = await pageExistsAction(projectId, to);
    if (r.ok && !r.data) toast(`This website has no page at ${to}. Try opening it from the website’s own menu.`, true);
    else go(to);
  }

  useImperativeHandle(ref, () => ({
    requestShot, position: getPos,
    show(m) {
      onDevice(m.device);
      const p = getPos();
      if (m.pagePath) {
        goal.current = { mark: m, until: Date.now() + 5000 };
        if (!p || !samePage(p.path, m.pagePath)) go(m.pagePath);
      }
      if (innerWidth <= 1000) pane.current?.scrollIntoView({ block: 'start', behavior: 'smooth' });
    },
  }), [requestShot, getPos, go, onDevice]);

  const at = mark && pos && mark.device === device && mark.pagePath && samePage(mark.pagePath, pos.path) ? mark : null;
  const DeviceButton = (d: DeviceMode, label: string, icon: ReactNode) => (
    <button className={cx('seg', device === d && 'on')} aria-label={label} title={label} aria-pressed={device === d} onClick={() => onDevice(d)}>{icon} {label}</button>
  );

  return (
    <div className="pane" id="site" ref={pane}>
      <div className="row toolbar">
        <PagePicker pages={site.pages} path={path} onPick={go} onType={goTyped} />
        <div className="segs">{DeviceButton('DESKTOP', 'Desktop', <Monitor size={14} aria-hidden />)}{DeviceButton('MOBILE', 'Mobile', <Smartphone size={14} aria-hidden />)}</div>
        <a className="btn g s icon" href={pageUrl(site.url, path) ?? site.url} target="_blank" rel="noopener noreferrer" aria-label="Open in new tab" title="Open in new tab"><ExternalLink size={15} aria-hidden /></a>
      </div>
      {note}
      <div ref={holder} className="frame">
        {blocked ? (
          <PagePhoto key={`${site.url} ${path} ${device}`} photo={photo} path={path} device={device} />
        ) : size && (
          <div className="screen" style={{ width: viewW * scale }}>
            <iframe key={`${site.url} ${site.revision}`} ref={frame} src={pageUrl(site.url, first.path) ?? site.url} title="Website preview" referrerPolicy="no-referrer" onLoad={loaded}
              sandbox="allow-scripts allow-same-origin allow-forms allow-popups" style={{ width: viewW, height: viewH, transform: `scale(${scale})` }} />
            <div className="ov" data-testid="overlay">
              {at && <div key={pulse} className={cx('mk pulse', at.shape === 'CIRCLE' && 'c')} data-testid="mark"
                style={{ left: at.left * scale, top: (at.top - pos!.scrollY) * scale, width: at.width * scale, height: at.height * scale }} />}
            </div>
          </div>
        )}
        {cover && <div className="cover">{cover}</div>}
      </div>
      {blocked && !cover && <p className="sm text-mut">This website does not allow live preview, so you see a photo. <button className="link" disabled={busy} onClick={() => run(() => recheckSiteAction(projectId))}>Try live preview again</button></p>}
      {footer && <div className="dock">{footer}</div>}
      {!blocked && !cover && !site.revision && <p className="sm text-mut">Page blank? The site may block live preview. <button className="link" onClick={() => run(() => reportBlockedAction(projectId))}>Report as blocked</button></p>}
    </div>
  );
}
