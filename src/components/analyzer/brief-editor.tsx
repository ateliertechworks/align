'use client';
import { CopyButton } from '@/components/shared/copy-button';
import { TextareaAuto } from '@/components/ui/textarea-auto';
import { BRIEF_LABEL, TBC } from '@/lib/config';
import { cx } from '@/lib/utils';
import { BRIEF_KEYS, type Brief, type BriefKey } from '@/types';

export function BriefEditor({ value, disabled, onChange, onSave }: {
  value: Brief; disabled: boolean; onChange: (k: BriefKey, v: string) => void; onSave: () => void;
}) {
  const text = () => BRIEF_KEYS.map((k) => `${BRIEF_LABEL[k]}:\n${value[k].trim() || TBC}`).join('\n\n');
  return (
    <section className="card tint bg-t-blue">
      <div className="row sp"><h2>Project brief</h2>
        <div className="row"><CopyButton text={text}>Copy brief</CopyButton><button className="btn s" disabled={disabled} onClick={onSave}>Save brief</button></div>
      </div>
      <p className="sm text-mut">Empty sections show as “{TBC}”. One item per line.</p>
      <div className="two">
        {BRIEF_KEYS.map((k) => (
          <div key={k} className={cx((k === 'overview' || k === 'unresolved') && 'col-span-full')}>
            <label htmlFor={`b-${k}`}>{BRIEF_LABEL[k]}</label>
            <TextareaAuto id={`b-${k}`} value={value[k]} placeholder={TBC} readOnly={disabled} onChange={(e) => onChange(k, e.target.value)} />
          </div>
        ))}
      </div>
    </section>
  );
}
