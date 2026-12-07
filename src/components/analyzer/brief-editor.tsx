'use client';
import { Download, FileText } from 'lucide-react';
import { CopyButton } from '@/components/shared/copy-button';
import { TextareaAuto } from '@/components/ui/textarea-auto';
import { BRIEF_LABEL, TBC } from '@/lib/config';
import { briefText } from '@/lib/analysis/export';
import { cx } from '@/lib/utils';
import { BRIEF_KEYS, type Brief, type BriefKey } from '@/types';

export function BriefEditor({ value, disabled, onChange, onSave, onPrint, file, name }: {
  value: Brief; disabled: boolean; onChange: (k: BriefKey, v: string) => void; onSave: () => void; onPrint: () => void;
  /** The whole agreement as one Markdown file. */
  file: () => string; name: string;
}) {
  function download() {
    const url = URL.createObjectURL(new Blob([file()], { type: 'text/markdown' }));
    Object.assign(document.createElement('a'), { href: url, download: `${name.replace(/[^\p{L}\p{N}]+/gu, '-').replace(/^-|-$/g, '') || 'project'}-brief.md` }).click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
  return (
    <section className="card">
      <div className="row sp"><h2>Project brief</h2>
        <div className="row"><CopyButton text={() => briefText(value)}>Copy brief</CopyButton><button className="btn g s" onClick={download}><Download size={15} aria-hidden /> Download</button><button className="btn g s" onClick={onPrint}><FileText size={15} aria-hidden /> PDF</button><button className="btn s" disabled={disabled} onClick={onSave}>Save brief</button></div>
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
