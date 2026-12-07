'use client';
import { WandSparkles } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { prototypeAction } from '@/app/actions/review';
import { useAction } from '@/components/ui/toast';
import { PROTOTYPE_STYLES, type PrototypeStyle } from '@/lib/prototype/spec';
import { cx } from '@/lib/utils';

const SWATCH: Record<PrototypeStyle, [string, string[]]> = {
  fresh: ['Fresh', ['#17613f', '#dff3e4', '#ffd84d']], warm: ['Warm', ['#b7352b', '#ffe4d9', '#ffb84a']], bold: ['Bold', ['#111111', '#ffe600', '#ff4f2e']], calm: ['Calm', ['#1f4f8f', '#dcebfa', '#7fd1c7']],
};

export function PrototypeMaker({ projectId, current, disabled, before, then }: {
  projectId: string; current?: PrototypeStyle; disabled?: boolean; before?: () => Promise<boolean>; then?: string;
}) {
  const router = useRouter();
  const { run, busy } = useAction();
  const [style, setStyle] = useState<PrototypeStyle>(current ?? 'fresh');
  async function make() {
    if (before && !(await before())) return;
    if ((await run(() => prototypeAction(projectId, style))).ok && then) router.push(then);
  }
  return (
    <div className="row sp">
      <div className="swatches" role="radiogroup" aria-label="Prototype style">
        {PROTOTYPE_STYLES.map((s) => (
          <label key={s} className={cx('swatch', style === s && 'on')}><input type="radio" name="style" className="sr-only" checked={style === s} disabled={disabled} onChange={() => setStyle(s)} />
            <span>{SWATCH[s][1].map((c) => <i key={c} style={{ background: c }} />)}</span>{SWATCH[s][0]}</label>
        ))}
      </div>
      <button className="btn" disabled={busy || disabled} onClick={make}><WandSparkles size={17} aria-hidden /> {busy ? 'Building…' : current ? 'Update prototype' : 'Create prototype'}</button>
    </div>
  );
}
