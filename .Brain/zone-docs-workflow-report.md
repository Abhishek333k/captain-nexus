# Zone Docs workflow report

Date: 2026-12-13
Scope: `Zone Docs/` only, plus the state of `.Brain/`.
Method: source and config read. Tests were not re-run for this report.

## Verdict

Yes. Make a small set of changes. Do not rewrite Zone Docs, and do not fold it into the taxi zones.

The app is already structured well: one Vite project, three Firebase Hosting targets, role chosen by hostname, paginated admin queries, and a real test suite. The gaps are documentation drift, one shared bundle, and document bytes stored inside Firestore messages.

## What `.Brain` is today

`.Brain/` contains a single file, `decisions.md`.

That file records the taxi topology only:

| Recorded zone | Directory |
| :--- | :--- |
| `taxi.silenvault.com` | `Zone Taxi Home/` |
| `rapido.taxi.silenvault.com` | `Zone Rapido/` |
| `admin.taxi.silenvault.com` | `Zone Admin/` |

It does not mention Zone Docs, the three docs hosting targets, `doc_channels`, OCR, or captain phone sessions. Its future-work link points at the repo-root `FUTURE_FEATURES.md`, which is the taxi roadmap.

`DEPLOYMENT.md` and `start-dev.bat` match that taxi-only picture. Root `package.json` scripts start the repo-root Vite app. They do not install or run `Zone Docs/`.

Risk: the next session that trusts `.Brain` will treat this repository as the taxi directory and will miss the document portal that already ships from `Zone Docs/dist` to `docs-captain`, `docs-agent`, and `docs-admin`.

## What Zone Docs actually is

`Zone Docs/` is its own app (`silenvault-zone-docs`): React 18, TypeScript, Vite 5, Tailwind, Firebase 10, Vitest, and `tesseract.js` for on-device OCR.

One build is deployed three times from `firebase.json`:

| Hosting target | Public dir | Role |
| :--- | :--- | :--- |
| `docs-captain` | `Zone Docs/dist` | Captain, phone session |
| `docs-agent` | `Zone Docs/dist` | Executive, Google sign-in |
| `docs-admin` | `Zone Docs/dist` | Super-admin oversight |

`resolveSiteRole()` in `src/App.tsx` picks the role from the hostname (`docs-admin`, `docs-agent`, `docs-captain`). On localhost, `/admin` and `/exec` select admin and executive. Every other host, including a captain production host, defaults to captain.

Source size that matters:

| File | Lines | Why it matters |
| :--- | ---: | :--- |
| `src/utils/ocrParser.ts` | 2,232 | Indian document field parser. Always in the main bundle. |
| `src/hooks/useAdminLiveOps.ts` | 559 | Admin room list, KPI counts, executive load. |
| `src/components/ExecutivePortal.tsx` | 483 | Executive room UI. |
| `src/components/BetaOcrPanel.tsx` | 451 | OCR panel. Imported even when OCR is off. |
| `src/utils/ocrEngine.ts` | 277 | Tesseract worker. Engine import is dynamic. Parser import is not. |

Tests already cover the parser, phone and blocklist rules, UI smoke, and a compliance scan that blocks payment language and developer jargon in user-facing copy.

## Workflow changes worth making

Do these before more features. They stop repeat work.

1. Keep this report, and add a Zone Docs section to `decisions.md`.
   Record the three hosting targets, the hostname role split, the collections below, and the rule that one `Zone Docs` build feeds all three sites.

2. Mark finished items in `Zone Docs/FUTURE_FEATURES.md`.
   These are already in the source and should not be rebuilt:
   - Countdown and client expiry: `CountdownBadge.tsx`, `CaptainExpiryWatcher.tsx`, `expiresAt` on `DocChannel`.
   - Image compression before send: `src/utils/compression.ts` (WebP, 1600px, 650 KB cap).
   - Captain mobile blocklist: `CaptainBlocklistModal.tsx`, `src/utils/blocklist.ts`, Firestore rules for `doc_captain_blocklist`.
   Still open: server purge of expired rooms, watermarking, captain language switch, first-run guide, analytics export.

3. Give Zone Docs a short README and a root script.
   There is no `Zone Docs/README.md`. `start-dev.bat` launches Rapido on 5173 and Admin on 5174 and never mentions docs.
   Add something like `npm --prefix "Zone Docs" run dev` at the repo root, plus the three deploy targets next to the taxi commands in `DEPLOYMENT.md`.
   Local role check: `http://localhost:5173/admin`, `http://localhost:5173/exec`, and `/` for captain. Pick a port that does not collide with Zone Rapido.

4. Add `Zone Docs/.env.example`.
   `src/firebase.ts` falls back to the live `captain-nexus-199cc` web config when env vars are missing. A machine without `.env` silently talks to production. The web API key is a client key, but the silent default is the problem. Fail a production build when the env is absent. Keep a fallback only for an explicit local flag.

5. Leave the install layout alone.
   Zone Docs correctly has its own `package.json` and `node_modules`. Root `npm install` does not install it. npm workspaces can wait. A root script is enough.

6. Skip a new ESLint setup for now.
   `tsconfig.json` already has `strict`, `noUnusedLocals`, and `noUnusedParameters`, and `npm run build` runs `tsc` before Vite. The test script is `vitest run`. That is a usable gate.

## Optimizations worth making

Ordered by captain-phone impact.

### 1. Stop shipping OCR and the other roles to every visitor

`src/components/ChannelWorkspace.tsx` statically imports admin, captain, and executive. `MediaPreviewModal.tsx` statically imports `BetaOcrPanel`, which statically imports `ocrParser.ts`.

Captain preview sets `allowOcr` to false, so captains never run OCR, but they still download the parser. Executives and admins download it on first paint, before anyone opens a document.

Tesseract itself is already deferred: `ocrEngine.ts` uses `import('tesseract.js')` and reads `/ocr/worker.min.js` only when extraction starts.

Change: `React.lazy` the three portals from the role `resolveSiteRole()` already knows, and `React.lazy` `BetaOcrPanel` only when `allowOcr` is true. Do this before splitting `ocrParser.ts`.

### 2. Keep attachment bytes out of the live message listener

`prepareAttachmentUpload()` in `compression.ts` writes the file as a data URL on the message document. `firebase.ts` creates a Storage client, and nothing in `src/` calls `uploadBytes`. `FUTURE_FEATURES.md` still talks about deleting Storage files. There are no Storage files.

Caps today: 10 MB raw image, 650 KB stored, about 900,000 characters in the data URL. Firestore's document limit is 1 MB, so each photo sits near that ceiling.

`useRoomMessages` listens to the latest 50 messages. One page of photo messages can be tens of megabytes, and the listener repeats that download on every new message.

Change, when you next touch uploads: store the image outside the message document (Storage, or a sibling doc that preview loads on click). Put only name, category, size, and a pointer on the message. Until that lands, drop the live page size below 50 for rooms that carry attachments.

Firestore TTL on `expiresAt` does not delete the `messages` subcollection. A scheduled delete still has to remove messages, or the bytes remain after the parent room is gone.

### 3. Leave the admin query shape; watch the 350-room cap

`useAdminLiveOps` is already bounded:

- Room table: one `onSnapshot`, filters on the server, page size 25 or 50.
- Executive load: one snapshot of active, unexpired rooms, hard cap 350, with a fingerprint so identical snapshots do not re-render.
- KPI cards: five `getCountFromServer` calls, and only when the anchor time changes or the user hits Refresh.

Do not replace this with a live listener over the whole `doc_channels` collection.

The "Live" count includes rooms that also appear in "Expiring <5m". The cards are siblings on screen. Label Live as "open now", or subtract the expiring count, so operators do not add the two numbers.

Build per-executive counter documents only after the UI shows the load list as truncated (`isLoadTruncated`). That is the point where 70-plus simultaneous executives make the 350-doc read the wrong tool.

Composite indexes for these queries are already in `firestore.indexes.json`.

### 4. Make OCR asset copy incremental

`prebuild` and `pretest` always run `scripts/copy-ocr-assets.mjs`. It copies every `tesseract.js-core` wasm and gunzips `eng.traineddata` into `public/ocr/`. That folder is gitignored, which is correct.

The script prefers `4.0.0_best_int` when that pack is installed. That is the large English model. Field extraction for DL, RC, PAN, and permits may not need the best model. Try the standard traineddata on the existing parser fixtures and keep `best` only if accuracy drops.

Skip the copy when destination files are newer than the package sources so `npm test` does not gunzip on every run. Parser tests do not need the wasm files.

Image grayscale and contrast stretch in `ocrEngine.ts` run on the main thread (`getImageData` up to 2400px) before the worker starts. Move that pass off the UI thread if executives report jank on large RC photos. Do it after the lazy-load change.

### 5. Do not split the parser until a second person is editing it

`ocrParser.ts` is one module with a type per document (DL, PAN, RC, permit, fitness, insurance, road tax, Aadhaar) and a large unit test (`ocrParser.test.ts`, about 890 lines). Splitting it is a readability change. It does not shrink the captain bundle unless the import is also lazy. Lazy-load first.

## Decisions `.Brain` should record for Zone Docs

These are already true in code and rules. They are unrecorded.

1. One artifact, three sites. Never build a separate captain bundle by hand. Role comes from hostname.
2. Captain identity is a 10-digit phone plus `activeSessionToken` on the channel. Captains are signed out of Firebase Auth on the captain host. Executives use Google accounts (`@ally.rapido.bike`, allowlist, or admin). Admins are the super-admin email check in `LoginGate`.
3. Collections: `doc_channels`, `doc_channels/{id}/messages`, `doc_captain_blocklist`, `doc_agent_allowlist`, `doc_agent_blocklist`.
4. Channel and message reads are open in `firestore.rules` (`allow read: if true` on `doc_channels` and `messages`). Writes are constrained. Any change to "private channels" has to start from that rule. This report does not propose a rules rewrite.
5. Attachment bytes live in the message document as a data URL. Storage is initialized and unused.
6. Expired rooms are closed in the browser by a timer. Nothing on the server deletes the room or its messages.
7. Zero payment, fare, and tariff language still applies. `src/__tests__/compliance.test.ts` enforces it inside Zone Docs.
8. `FUTURE_FEATURES.md` items 1, 3, and 6 are partly or fully shipped. Trust the source over that list.

## Explicitly skip

- Rewriting Zone Docs in the taxi app, or sharing one `node_modules` via workspaces, until the README and deploy commands exist.
- A second copy of Firebase config per role. The three targets are supposed to share `Zone Docs/dist`.
- Pruning wasm variants by hand. `tesseract.js` picks simd versus non-simd at runtime. The copy script should keep the set the package ships.
- Live analytics and CSV export from `FUTURE_FEATURES.md` section 7. The admin screen already has counts, filters, and executive load. Charts can wait until the bundle and message-size issues are done.
- Deleting `dist/` from the working tree as a "cleanup". It is gitignored. Hosting deploys that folder. Build it before deploy.

## Suggested order

1. Update `.Brain/decisions.md` and `DEPLOYMENT.md`, and correct `FUTURE_FEATURES.md`.
2. Lazy-load the three portals and `BetaOcrPanel`.
3. Add `.env.example` and stop the silent production fallback.
4. Move attachment bytes off the message document, then add a real delete path for expired messages.
5. Make the OCR asset copy incremental, and measure the smaller English model against the current parser tests.
