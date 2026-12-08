'use client';
import { useCallback, useRef, useState, type RefObject } from 'react';
import type { PreviewHandle } from '@/components/review/website-preview';
import { usePhotos } from '@/hooks/use-photos';
import { VIEW_WIDTH } from '@/lib/config';
import { loadPhoto, markedPicture, type Photo } from '@/lib/review/annotate';
import type { Rect } from '@/lib/review/geometry';
import type { DeviceMode, Mark, MarkShape } from '@/types';

type Step =
  | { at: 'off' } | { at: 'loading' } | { at: 'failed'; error: string }
  | { at: 'marking'; photo: Photo; path: string | null; device: DeviceMode; startAt: number };
export interface Picture { blob: Blob; url: string; mark: Mark }

/** The steps of marking: take a photo of the page, mark it, keep the marked picture for the feedback form. */
export function useMarking(projectId: string, preview: RefObject<PreviewHandle | null>, revision: string | number = 0) {
  const take = usePhotos(projectId, revision);
  const [step, setStep] = useState<Step>({ at: 'off' });
  const [shape, setShape] = useState<MarkShape>('CIRCLE');
  const [rect, setRect] = useState<Rect | null>(null);
  const [picture, setPictureState] = useState<Picture | null>(null);
  const turn = useRef(0);
  const setPicture = useCallback((next: Picture | null) => setPictureState((old) => {
    if (old && old !== next) URL.revokeObjectURL(old.url);
    return next;
  }), []);

  const start = useCallback(async (path: string, device: DeviceMode, fresh = false) => {
    const mine = ++turn.current, live = preview.current?.position() ?? null;
    setRect(null);
    setStep({ at: 'loading' });
    let next: Step;
    try {
      next = { at: 'marking', photo: await take(path, device, fresh), path, device, startAt: live?.scrollY ?? 0 };
    } catch (e) {
      // Second chance: a website with the review script can draw itself.
      const own = live && (await preview.current?.requestShot());
      const photo = own ? await loadPhoto(own, VIEW_WIDTH[device], live.scrollY).catch(() => null) : null;
      next = photo ? { at: 'marking', photo, path: live!.path, device, startAt: live!.scrollY } : { at: 'failed', error: e instanceof Error ? e.message : '' };
    }
    if (mine === turn.current) setStep(next);
  }, [preview, take]);

  /** Last resort: the client marks a picture of their own. */
  const useOwn = async (file: File, device: DeviceMode) => {
    const mine = ++turn.current;
    try {
      const photo = await loadPhoto(URL.createObjectURL(file));
      if (mine !== turn.current) return;
      setRect(null);
      setStep({ at: 'marking', photo, path: null, device, startAt: 0 });
    } catch {
      setStep({ at: 'failed', error: 'This picture could not be read.' });
    }
  };
  const cancel = useCallback(() => {
    turn.current++;
    setRect(null);
    setStep({ at: 'off' });
  }, []);

  const finish = async (number: number) => {
    if (step.at !== 'marking' || !rect) return false;
    const { photo, path, device } = step, r = Math.round;
    const blob = await markedPicture(photo, rect, shape, number);
    setPicture({
      blob, url: URL.createObjectURL(blob),
      mark: { shape, left: r(rect.left), top: r(rect.top), width: r(rect.width), height: r(rect.height), device, viewW: photo.viewW, pageH: photo.bottom, pagePath: path },
    });
    cancel();
    return true;
  };
  return { step, shape, setShape, rect, setRect, picture, clear: () => setPicture(null), start, useOwn, cancel, finish, prefetch: take };
}
