# Align

Paste an unclear client message. See what is confirmed, unclear and missing. Ask the right questions, agree on a brief, then review a clickable prototype together.

1. **Instant check** (`/` and `/try`): highlights a message while you type. Runs in the browser, works offline, no account.
2. **Workspace**: AI analysis where every confirmed item needs a quote from the request, prioritised questions, editable brief and checklist, Markdown export.
3. **Sample prototype**: built from the brief only. Undecided details say "To be confirmed". Lives at an unguessable `/p/...` address and closes when the project is archived.
4. **Review**: the client circles changes on a photo of the prototype or of the real website, and approves the result.

The dashboard shows the next step of every project, a clarity score (share of settled points) and client changes per day, all from stored data. Ctrl K searches projects, clients and pages. A brief can be printed or saved as a PDF at `/brief/<project>`.

It is an installable app (PWA). `public/sw.js` stores only the instant check and static files, never project data. The name comes from `NEXT_PUBLIC_APP_NAME` (default "Align").

There is no local database: data lives in a free Upstash Redis that you connect inside Vercel.

## Deploy on Vercel (free plan)

Run these in this folder and answer the questions:

```bash
npx vercel login
npx vercel                                      # creates the project, first (preview) deployment
npx vercel integration add upstash/upstash-kv   # free database: choose the Free plan
npx vercel env add GEMINI_API_KEY production    # paste a free key from https://aistudio.google.com/apikey
npx vercel --prod                               # the real address
```

The database and the key can also be added on vercel.com: project > Storage > Upstash for Redis, and project > Settings > Environment Variables. Redeploy afterwards.

**Check it:** open `https://YOUR-APP.vercel.app/api/health`. It should say `"storage":"redis"` and `"gemini":true`.
Share the main address (from `--prod`), not a preview address: previews ask visitors for a Vercel login.

| Variable | Needed | What for |
| --- | --- | --- |
| `KV_REST_API_URL`, `KV_REST_API_TOKEN` | Yes, added by the integration | Storage. Without them data is temporary and the app says so. |
| `GEMINI_API_KEY` | For AI | Free. Without any AI key, or if the AI is down, basic rules are used and labelled. |
| `GROQ_API_KEY` | No | Second free AI, used when Gemini is busy. |
| `AUTH_SECRET` | No | Own key for login cookies. |
| `DEMO_MODE` | No | `false` removes the public demo accounts. Their eleven sample projects are put back once a day; projects visitors add stay until someone resets the demo in Settings. |

## Run on your computer

```bash
npm install
npm run dev
```

Without Redis variables in `.env`, data is kept in memory and is gone when the app stops. Page photos use the installed Google Chrome.

## How page photos work

`/api/photo` opens a page of the project's website in Chrome and returns a picture. It only accepts the website saved in that project and blocks private addresses.
If Chrome fails, the public service thum.io is asked (it receives only the page address), then the optional `review.js` script, then the client can pick a screenshot.
Pages behind a login cannot be photographed.

## How the analysis works

```mermaid
flowchart LR
  R[Pasted request] --> A{AI key set?}
  A -- yes --> G[Gemini, then Groq]
  A -- no, or no answer --> B[Basic rules]
  G --> V[Evidence check]
  B --> V
  V --> C[Confirmed, with quote]
  V --> U[Unclear, with quote]
  V --> M[Missing]
  C --> D[Brief and checklist]
  U --> Q[Questions by priority]
  M --> Q
  Q -- client's reply --> D
  D --> P[Prototype, review, approval]
```

The AI proposes, plain code decides. `src/lib/ai/evidence.ts` checks every result, from the AI and from the rules. An item is Confirmed only when:

1. **The quote exists** in the request, as whole words.
2. **The quote says it.** Every fact and number in the item must come from the quoted sentence. "Stripe checkout" quoted from "payment system" becomes "payment system".
3. **The client means it.** "Maybe a blog" is Unclear. "We don't need payments" is a limit. Chat timestamps, and text that tries to instruct the AI, do not count.
4. **Nothing contradicts it.** "5 pages" and later "3 pages" becomes a question. The app never picks one.

| Code | What it does |
| --- | --- |
| `src/lib/analysis/wording.ts` | Splits a message into clauses and reads how each is meant |
| `src/lib/analysis/conflicts.ts` | Finds contradicting page counts, budgets, dates and features |
| `src/lib/ai/rules.ts` | Basic rules: the instant check, and the backup when no AI answers |
| `src/lib/ai/evidence.ts` | The four checks above |
| `src/lib/analysis/reply.ts` | Puts the client's answers into the brief |
| `src/services/` | Projects, accounts, review; every access check is here |

## Scope Guard

The client signs the brief inside Align (Project brief card on their review page). The signed copy is stored apart from the working brief and never changes; signing an updated brief adds version 2, 3 and so on, and older versions are kept.

Every change request sent after that is compared with the latest signed version (`src/lib/scope/match.ts`, plain code, no AI):

- **In the brief**: one agreed line covers it. That exact line is shown as evidence. A change to something agreed counts when it names it or was marked on its page; a request to *add* something counts only when every word of the thing asked for is in one agreed line. Budgets, dates, duties, "Unresolved" and the overview are never evidence.
- **New request**: nothing covers it, or a line rules it out ("No blog", shown as evidence). It is additional scope: the developer accepts or declines it with a reason the client sees, and the server refuses to set it In progress or Completed until it is accepted.

Each request keeps a history (sent, checked, decision, status changes, replies). Requests sent before any signature are not checked. Code: `src/services/scope.ts`; tests: `tests/unit/scope.test.ts`, the `scope guard` block in `tests/integration/workflow.test.ts`, and `tests/e2e/scope.spec.ts`.

## Accuracy

`tests/accuracy/cases.ts` holds 40 requests with the labels a careful person would give them. They were written for this project and are not messages from real clients. These are the scores of the **basic rules**:

| Set | Before the fixes | Now |
| --- | --- | --- |
| Fresh: 10 requests written after the rules were finished | 75% | **81% on the first run**, 95% after fixing errors it showed |
| Tuning: 18 requests | 65% | 100% |
| Held-out: 12 requests, written together with the tuning set | 70% | 100% |

81% is the fair number: the rules had never seen those requests. The AI has not been scored yet. To do that:

```bash
ACCURACY_AI=1 GEMINI_API_KEY=... npx vitest run tests/accuracy --reporter=verbose
```

## Main decisions, and what changed since the Round 1 plan

| Plan | Built | Why |
| --- | --- | --- |
| React and Python Flask | Next.js with TypeScript for both | One deployment, and the same rules run in the browser and on the server |
| No database | Upstash Redis | Client invitations, marked changes and approvals must be saved |
| LLM to be chosen | Gemini, with Groq and then basic rules as backup | Free plans have limits; the app must still answer |
| Invite the client, final approval: "future scope" | Built | They complete the review step |

## Services and libraries

- **AI:** Google Gemini (`gemini-flash-lite-latest`, then `gemini-flash-latest`) and Groq (`openai/gpt-oss-20b`). The request text, and later the questions and answers, are sent to them. No training or external datasets.
- **Services:** Vercel (hosting), Upstash Redis (storage), thum.io (backup page photos).
- **Libraries:** Next.js, React, Tailwind CSS, Zod, jose, bcryptjs, lucide-react, puppeteer-core with @sparticuz/chromium, html2canvas-pro. Tests: Vitest, Playwright.

## Known limits

- The basic rules read English and the most common sentence patterns. Other languages need the AI.
- The evidence check compares words, not meaning. When the AI rewords freely, the client's own words are shown instead.
- Only contradictions about page count, budget, deadline and known pages or features are found.
- In a pasted chat, the developer's own messages are read like the client's.
- AI results can be wrong. Read the brief before sending it.

**Next:** score the AI on the same requests, test with freelancers, support more languages in the basic rules.

## To be filled in by the team

- **The three improvements we named:** _to be added_
- **User testing** (who, what they tried, what we changed): _to be added_
- **Contributions** (member, role, what they built): _to be added_

## Tests

```bash
npm test                              # unit, integration and accuracy
npm run build && npm run test:e2e     # browser tests: laptop, tablet, phone
```
