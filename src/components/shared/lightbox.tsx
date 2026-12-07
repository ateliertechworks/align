'use client';
import { Minus, Plus, X } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';

export function Lightbox({ src, alt, onClose }: { src: string; alt: string; onClose: () => void }) {
  const ref = useRef<HTMLDialogElement>(null);
  const [zoom, setZoom] = useState(1);
  useEffect(() => {
    const d = ref.current;
    if (d && !d.open) d.showModal();
    return () => d?.close();
  }, []);
  return (
    <dialog ref={ref} aria-label={alt} onCancel={(e) => { e.preventDefault(); onClose(); }} className="h-[calc(100dvh-28px)] max-h-none w-[calc(100vw-28px)] max-w-none p-3">
      <div className="flex h-full flex-col gap-2">
        <div className="row sp flex-nowrap"><b className="grow truncate">{alt}</b>
          <div className="row flex-nowrap">
            <button className="btn g s icon" aria-label="Zoom out" disabled={zoom <= 1} onClick={() => setZoom(zoom - 0.5)}><Minus size={15} /></button>
            <button className="btn g s icon" aria-label="Zoom in" disabled={zoom >= 4} onClick={() => setZoom(zoom + 0.5)}><Plus size={15} /></button>
            <button className="btn s icon" aria-label="Close" onClick={onClose}><X size={15} /></button>
          </div>
        </div>
        <div className="grid flex-1 overflow-auto rounded-lg bg-bg">
          {/* eslint-disable-next-line @next/next/no-img-element -- private, authorised image */}
          <img src={src} alt={alt} className="m-auto max-w-none" style={zoom === 1 ? { maxWidth: '100%', maxHeight: 'calc(100dvh - 110px)' } : { width: `${zoom * 100}%` }} />
        </div>
      </div>
    </dialog>
  );
}
export const imageSrc = (id: string) => `/api/images/${id}`;
