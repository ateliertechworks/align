'use client';
import { useState } from 'react';
import { analyzeAction, applyReplyAction, saveBriefAction, saveChecklistAction, saveQuestionsAction, saveRequestAction } from '@/app/actions/analyzer';
import { ConfirmDialog } from '@/components/ui/dialog';
import { useAction, useToast } from '@/components/ui/toast';
import { useAutosave } from '@/hooks/use-autosave';
import { buildDraft } from '@/lib/analysis/draft';
import { REQUEST_MIN } from '@/lib/config';
import type { AnalyzerState } from '@/types';
import { AnalysisBoxes } from './analysis-boxes';
import { BriefEditor } from './brief-editor';
import { ChecklistBox } from './checklist-box';
import { ClientReplyBox } from './client-reply-box';
import { QuestionsBox, type QuestionsValue } from './questions-box';
import { RequestBox } from './request-box';

const questionsOf = (s: AnalyzerState): QuestionsValue => ({ items: s.questions, draftMessage: s.draftMessage, draftAuto: s.draftAuto });
const requestOf = (s: AnalyzerState) => ({ originalRequest: s.originalRequest, replyText: s.replyText });

export function Analyzer({ initial }: { initial: AnalyzerState }) {
  const id = initial.projectId, locked = initial.locked;
  const toast = useToast();
  const { run } = useAction();
  const [working, setWorking] = useState<'analyze' | 'reply' | null>(null);
  const [ask, setAsk] = useState(false);
  const [result, setResult] = useState(initial);
  const request = useAutosave(requestOf(initial), 0, (v) => saveRequestAction(id, v));
  const brief = useAutosave(initial.brief, initial.versions.brief, (v, n) => saveBriefAction(id, v, n));
  const checklist = useAutosave(initial.checklist, initial.versions.checklist,
    (v, n) => saveChecklistAction(id, v.map(({ id, title, done }) => ({ id, title, done })), n));
  const questions = useAutosave(questionsOf(initial), initial.versions.questions,
    (v, n) => saveQuestionsAction(id, { ...v, items: v.items.map(({ id, question }) => ({ id, question })) }, n));

  const flushAll = async () => (await Promise.all([request.flush(), brief.flush(), checklist.flush(), questions.flush()])).every(Boolean);
  const save = (flush: () => Promise<boolean>, message: string) => async () => { if (await flush()) toast(message); };

  async function update(kind: 'analyze' | 'reply') {
    setAsk(false);
    setWorking(kind);
    if (await flushAll()) {
      const r = await run(() => (kind === 'analyze' ? analyzeAction(id, request.value.originalRequest) : applyReplyAction(id, request.value.replyText)));
      if (r.ok) {
        setResult(r.data);
        request.reset(requestOf(r.data), 0);
        brief.reset(r.data.brief, r.data.versions.brief);
        checklist.reset(r.data.checklist, r.data.versions.checklist);
        questions.reset(questionsOf(r.data), r.data.versions.questions);
      }
    }
    setWorking(null);
  }
  function analyze() {
    if (request.value.originalRequest.trim().length < REQUEST_MIN) toast(`Please paste a longer client request (${REQUEST_MIN}+ characters).`, true);
    else if (result.analyzed) setAsk(true);
    else void update('analyze');
  }
  const off = locked || working !== null;

  return (
    <>
      {locked && <p className="card tint bg-t-mint">This project is completed or archived, so its content is read-only.</p>}
      <RequestBox value={request.value.originalRequest} disabled={off} working={working === 'analyze'} by={result.analyzedBy}
        onChange={(originalRequest) => request.set((v) => ({ ...v, originalRequest }))} onAnalyze={analyze} onSave={save(flushAll, 'Analysis saved')} />
      <div className="bento">
        <BriefEditor value={brief.value} disabled={off} onChange={(k, v) => brief.set((b) => ({ ...b, [k]: v }))} onSave={save(brief.flush, 'Brief saved')} />
        <ChecklistBox items={checklist.value} disabled={off} onChange={checklist.set} onSave={save(checklist.flush, 'Checklist saved')} />
      </div>
      <AnalysisBoxes analyzed={result.analyzed} items={result.requirements} />
      <QuestionsBox value={questions.value} disabled={off} onChange={questions.set} onSave={save(questions.flush, 'Questions saved')}
        build={(items) => buildDraft(initial.clientName, items)} />
      <ClientReplyBox value={request.value.replyText} note={result.replyNote} disabled={off} working={working === 'reply'}
        onChange={(replyText) => request.set((v) => ({ ...v, replyText }))} onApply={() => update('reply')} />
      {ask && (
        <ConfirmDialog title="Analyse again?" confirm="Analyse again" onClose={() => setAsk(false)} onConfirm={() => update('analyze')}>
          This replaces the analysis, questions, draft, saved client answers and the generated parts of the brief. Your Deliverables,
          Responsibilities and Constraints, and your ticked or hand-written checklist items, are kept.
        </ConfirmDialog>
      )}
    </>
  );
}
