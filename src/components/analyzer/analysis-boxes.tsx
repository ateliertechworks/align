'use client';
import { ChevronDown, CircleCheck, CircleDashed, CircleHelp, ListChecks } from 'lucide-react';
import { ClarityRing, Empty, percent, type Tone } from '@/components/ui/basics';
import { cx } from '@/lib/utils';
import type { Requirement, RequirementKind } from '@/types';

const BOXES: [RequirementKind, string, Tone, string, typeof CircleCheck][] = [
  ['CONFIRMED', 'Confirmed', 'ok', 'Nothing confirmed yet.', CircleCheck], ['UNCLEAR', 'Unclear', 'warn', 'No vague wording left.', CircleHelp], ['MISSING', 'Missing', 'bad', 'Nothing missing.', CircleDashed],
];
export type OpenKinds = Record<RequirementKind, boolean>;

export function AnalysisBoxes({ analyzed, items, active, onActive, open, onOpen }: {
  analyzed: boolean; items: Requirement[]; active: string | null; onActive: (id: string | null) => void; open: OpenKinds; onOpen: (kind: RequirementKind, open: boolean) => void;
}) {
  const settled = items.filter((i) => i.kind === 'CONFIRMED').length;
  return (
    <section className="card" id="analysis">
      <div className="row sp mb-2 min-h-[54px] flex-nowrap"><div><h2><ListChecks size={20} aria-hidden />Requirements</h2>{analyzed && <p className="sm text-mut">{settled} of {items.length} points settled</p>}</div>{analyzed && <ClarityRing value={percent({ settled, total: items.length })} size={54} />}</div>
      {!analyzed ? <Empty title="No analysis yet">Paste a client request and choose Analyse request.</Empty> : (
        <div className="col">
          {BOXES.map(([kind, title, tone, none, Icon]) => {
            const list = items.filter((i) => i.kind === kind);
            return (
              <details key={kind} className={`kind ${tone}`} open={open[kind]} onToggle={(e) => onOpen(kind, e.currentTarget.open)}>
                <summary><Icon size={18} aria-hidden />{title} ({list.length})<ChevronDown size={18} aria-hidden /></summary>
                {list.length === 0 && <p className="sm text-mut py-2">{none}</p>}
                {list.map((x) => (
                  <div key={x.id} id={`req-${x.id}`} className={cx('found', active === x.id && 'on')} onMouseEnter={() => onActive(x.id)} onMouseLeave={() => onActive(null)}>
                    <b>{x.text}</b>{x.category && <span className="sm text-mut"> {x.category}</span>}
                    {x.evidence && <div className="quote whitespace-pre-wrap">“{x.evidence}”</div>}
                    {x.explanation && <p className="sm mt-1">{x.explanation}</p>}
                  </div>
                ))}
              </details>
            );
          })}
        </div>
      )}
    </section>
  );
}
