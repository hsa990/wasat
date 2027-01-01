# Wasat (وَسَط)

Live: https://wasat-chi.vercel.app

A place for a child between two homes. The child says how they feel and chooses who hears it, the parent gets help to reply without blame, and a family counsellor is told if something is worrying.

A prototype by team SYNTRA. Everyone in it is fictional. Do not enter real children's data.

## Run it

Needs Node 24.

```
npm ci
npm run dev
```

Open http://localhost:4310. `/live` shows the child, the parent and the counsellor side by side.

Out of the box the app runs on demo data kept in the browser tab, and the reply help and danger check are written rules.

## How a change reaches the site

1. Make a branch and push it. Vercel builds a preview link for it. Opening one needs a login to the Vercel team.
2. Open a pull request. The `check` job builds the app and runs the tests.
3. Merge into `main`. The live site updates by itself in a minute or two.

If a change breaks the live site, open the project on Vercel, go to Deployments, and choose Instant Rollback on the last good one.

## Where each part goes

| Part | Put your work in | Turn it on with |
|---|---|---|
| Backend: sign-in | `lib/server/auth.ts` | `NEXT_PUBLIC_DATA=server` |
| Backend: database | `lib/server/backend.ts` | `NEXT_PUBLIC_DATA=server` |
| AI: reply help | `lib/server/analyse.ts` | `NEXT_PUBLIC_AI=server` |
| Danger check | `lib/domain/risk.ts` | always on |
| Screens | `app/`, `components/` | always on |

The screens already call these places, so they need no changes. The two switches are separate: the AI can go live before the database.

Copy `.env.example` to `.env.local` to set them on your computer. For the live site, add them in Vercel under Settings, Environment Variables, and deploy again, because they are read when the site is built. Secret keys go only there. Never commit a key, and never start a secret's name with `NEXT_PUBLIC_`.

### Backend

`lib/contract.ts` lists everything the screens send.

| Address | Method | Gives back |
|---|---|---|
| `/api/child` | GET | the child's messages and requests |
| `/api/parent?as=mum` or `dad` | GET | that parent's messages only |
| `/api/counsellor` | GET | requests and alerts |
| the same three | POST, one action | the changed item |
| `/api/analyse` | POST `{ "text": "…" }` | `{ category, reason, alternative }` |

Every answer is `{ "ok": true, "value": … }` or `{ "ok": false, "error": "…" }`. The error codes are in `lib/domain/types.ts`.

1. **Sign-in:** write `getActor`. Take the role from the account, not from the address. Until this is done the live site refuses every data request, on purpose.
2. **Database:** write a `Backend` with `view` and `run`, and export it in place of `memory`. Every rule from the team plan is already written and tested in `lib/domain/service.ts`; reuse it or match it.
3. Run `npm test`. `tests/server.test.ts` checks that one parent never sees the other's messages and that alerts reach only the counsellor.

To try the screens against the server before the database exists, run `npm run dev` with `NEXT_PUBLIC_DATA=server`. It uses a temporary memory that is cleared on restart.

### AI

Write `analyseReply` in `lib/server/analyse.ts`. The child's name has already been removed from the text. If the model fails, throw: the parent is told that suggestions are off and can still send the reply. Before turning it on, add a limit on requests, because the address is public and each call costs money.

`tests/data/` holds labelled phrases for measuring accuracy.

## Browsers without 3D

The 3D world needs graphics acceleration. Where a browser has it turned off, or the device is too slow, the app shows pictures of the same world instead, so every screen still works. To see that version, turn off "Use graphics acceleration when available" in Chrome's system settings.

After any change to the 3D scene, run `node tests/poster/build.mjs` and `node tests/poster/stills.mjs`, and give the folder a new number in `components/scene/stills.ts`.

## Tests

```
npm test
npm run typecheck
```

With the site running on port 4311 (`npm run build`, then `npm start`) and Chrome installed:

```
BASE=http://localhost:4311 node tests/e2e/journey.mjs
BASE=http://localhost:4311 node tests/e2e/live.mjs
BASE=http://localhost:4311 node tests/e2e/axe.mjs
```

The look and wording rules are in `DESIGN.md`. All text is in Saudi Arabic.
