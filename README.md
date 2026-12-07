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

## Tests

```bash
npm test                              # unit and integration
npm run build && npm run test:e2e     # browser tests: laptop, tablet, phone
```
