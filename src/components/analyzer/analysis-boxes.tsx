import type { ReactNode } from 'react';
import { Badge, Empty, type Tone } from '@/components/ui/basics';
import type { Requirement, RequirementKind } from '@/types';

const BOXES: [RequirementKind, string, string, Tone][] = [
  ['CONFIRMED', 'Confirmed', 'bg-t-sky', 'ok'], ['UNCLEAR', 'Unclear', 'bg-t-peach', 'warn'], ['MISSING', 'Missing', 'bg-t-rose', 'bad'],
];
const Line = ({ children }: { children: ReactNode }) => <p className="sm mt-1">{children}</p>;

export function AnalysisBoxes({ analyzed, items }: { analyzed: boolean; items: Requirement[] }) {
  return (
    <section className="card">
      <div className="row sp mb-2.5"><h2>Analysis</h2><span className="sm text-mut">Suggestions from the request. Review before relying on them.</span></div>
      {!analyzed ? <Empty title="No analysis yet">Paste a client request above and choose Analyse request.</Empty> : (
        <div className="three">
          {BOXES.map(([kind, title, bg, tone]) => {
            const list = items.filter((i) => i.kind === kind);
            return (
              <div key={kind} className={`card tint ${bg}`}>
                <div className="row sp mb-2"><h3>{title}</h3><Badge tone={tone}>{list.length}</Badge></div>
                {list.length === 0 && <p className="sm text-mut">None.</p>}
                <div className="stack gap-2">
                  {list.map((x) => (
                    <div key={x.id} className="item">
                      <b>{x.text}</b> {x.category && <Badge>{x.category}</Badge>}
                      {x.evidence && <div className="quote whitespace-pre-wrap">“{x.evidence}”</div>}
                      {x.explanation && <Line>{x.explanation}</Line>}
                      {kind !== 'CONFIRMED' && x.suggestedQuestion && <Line><span className="text-mut">Ask: {x.suggestedQuestion}</span></Line>}
                    </div>
                  ))}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}
