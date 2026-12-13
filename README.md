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

**Check it:** open `https://YOUR-APP.vercel.app/api/health`. It should say `"storage":"redis"` and `"ai":{"gemini":true,...}`.
Share the main address (from `--prod`), not a preview address: previews ask visitors for a Vercel login.

| Variable | Needed | What for |
| --- | --- | --- |
| `KV_REST_API_URL`, `KV_REST_API_TOKEN` | Yes, added by the integration | Storage. Without them data is temporary and the app says so. |
| `GEMINI_API_KEY` | For AI | Free. Without any AI key, or if the AI is down, basic rules are used and labelled. |
| `GROQ_API_KEY` | No | Second free AI, used when Gemini is busy. |
| `AUTH_SECRET` | No | Own key for login cookies. |
| `DEMO_MODE` | No | `false` removes the public demo accounts. Their eleven sample projects are put back once a day; projects visitors add stay until someone resets the demo in Settings. |

## Run on your computer

You need **Node.js 22** (20 also works), **npm** and, for page photos, **Google Chrome**.

```bash
git clone https://github.com/ateliertechworks/align.git
cd align
npm install
cp .env.example .env      # optional: add a Gemini key and Redis here; every value may stay empty
npm run dev               # open http://localhost:3000
```

Sign in with **Continue as demo developer** or **Continue as demo client** to see eleven sample projects, or create your own account.

Without Redis variables in `.env`, data is kept in memory and is gone when the app stops. Without an AI key, the basic rules analyse requests (English, Tamil and Tanglish). Page photos use the installed Google Chrome.

To run the production build instead: `npm run build && npm start`.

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

## Before and After Proof

The photo of a marked change is kept as it was sent. When the developer marks the change Completed, the app takes a new photo of the same page, size and area, or the developer uploads one. Both see the two pictures side by side, with the number and place of the change.

- The client answers every marked change on its own: **Accept** or **Reopen** (with a note). A reopened change goes back to the developer and needs a new photo.
- **Final approval is locked** until every marked change is accepted. The server checks this too, not only the button. A request the developer declined also needs the client's Accept ("left out").
- Nothing is replaced: the original photo, every updated photo and every answer stay in the history of the change.

Code: `src/services/proof.ts`, `src/components/shared/proof.tsx`; tests: `tests/integration/proof.test.ts` and the full workflow in `tests/e2e`.

## Tamil and Tanglish requests

Clients can write in Tamil (`வலைப்பூ வேண்டாம்`) or in Tamil typed with English letters (`blog vendam`), also mixed with English.

- **Quotes** stay in the client's exact words.
- **Questions and the draft message** are written in the same language. The developer sees the English version beside every question.
- **The brief, checklist and export** are in English. Answers in Tamil are translated into the brief too, and Scope Guard compares Tamil change requests with the signed English brief.
- A word that is not in the list is shown in quotes, or becomes a question. It is never guessed.

`src/lib/analysis/tamil.ts` holds the word list and the grammar (the verb comes last, endings instead of small words), so this also works without an AI and offline. The evidence check reads the quote through the same list, so an AI translation that adds a name or a number is replaced by what the quote says. `src/lib/analysis/talk.ts` holds the questions.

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

### Tamil and Tanglish: 30 labelled messages

15 tuning messages and 15 fresh ones, written after the rules (`tests/accuracy/tamil-cases.ts`). Scores of the **basic rules**:

| Set | First run | Now |
| --- | --- | --- |
| Fresh: 15 messages | **188 of 195 checks (96%)** | 195 of 195, after fixing the errors it showed |
| Tuning: 15 messages | used while writing the rules | 207 of 207 |

On that first run 57 of 59 wishes, 5 of 7 limits and 7 of 9 unclear points were right, and one doubtful wish was wrongly confirmed. All 15 messages kept exact quotes, questions in the client's language and an English brief.

Read these numbers with care: the messages and the rules have the same author, they are not from real clients, and no native speaker outside the project has checked the labels yet. Real messages will score lower. The AI has not been scored on them. Every message with its result: [docs/tamil-accuracy.md](docs/tamil-accuracy.md).

```bash
TAMIL_REPORT=docs/tamil-accuracy.md npx vitest run tests/accuracy/tamil.test.ts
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

- The basic rules read English, Tamil and Tanglish, and the most common sentence patterns. Other languages need the AI.
- The Tamil word list is limited, and Tanglish has no fixed spelling. Unknown words stay in the client's own words.
- An uploaded "after" photo is shown as it is. The app cannot prove that it shows the same page.
- The evidence check compares words, not meaning. When the AI rewords freely, the client's own words are shown instead.
- Only contradictions about page count, budget, deadline and known pages or features are found.
- In a pasted chat, the developer's own messages are read like the client's.
- AI results can be wrong. Read the brief before sending it.

**Next:** score the AI on the same requests, test with freelancers, have Tamil speakers label real messages, support more languages in the basic rules.

## The three improvements named at Round 2

| Improvement | Delivered | Where |
| --- | --- | --- |
| 1. **Scope Guard**: sign the brief, then check every change against it | Client signs a locked, versioned brief; every change request is labelled "In the brief" or "New request" with the matching line; the developer accepts or declines new work with a reason the client sees | [Scope Guard](#scope-guard) |
| 2. **Before and After Proof**: show that every marked change is really done | New photo of the same page and area beside the original; the client accepts or reopens each change; final approval stays locked until all are accepted | [Before and After Proof](#before-and-after-proof) |
| 3. **Tamil and Tanglish requests** | Quotes in the client's words, questions in the client's language, English brief; scored on 30 labelled messages | [Tamil and Tanglish requests](#tamil-and-tanglish-requests), [results](docs/tamil-accuracy.md) |

## Tests

```bash
npm test                              # unit, integration and accuracy
npm run build && npm run test:e2e     # browser tests: laptop, tablet, phone
```
