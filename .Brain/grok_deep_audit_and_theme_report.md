# Zone Docs deep audit and Rapido theme report

Date: 2026-12-15
Scope read line by line: `Zone Docs/src` (portals, hooks, utilities, UI), `Zone Docs/scripts`, `Zone Docs/vite.config.ts`, `Zone Docs/index.html`, `Zone Docs/tailwind.config.js`, `Zone Docs/src/index.css`, and the Firestore rules and indexes those portals depend on.
Verified on this machine: `npx tsc --noEmit` in `Zone Docs` exited 0. `npm test` passed 150/150. `scripts/copy-ocr-assets.mjs` ran during pretest and wrote 14 files (47.7 MB) into `public/ocr`.

`Zone Rapido`, `Zone Admin`, and `Zone Taxi Home` were not line-audited. `Zone Rapido/src/data/boundaries.ts` alone is about 8,600 lines. Findings below are from Zone Docs and the shared `firestore.rules` / `firestore.indexes.json` that Zone Docs queries.

`ocrParser.ts` (about 2,230 lines) was not re-walked statement by statement. Its behavior is covered by 70 passing parser tests (`ocrParser.test.ts`, `ocrParserEdgeCases.test.ts`).

---

## 1. Verdict

The TypeScript project is strict and currently clean: `strict`, `noUnusedLocals`, `noUnusedParameters`, and `noFallthroughCasesInSwitch` all pass. There is no syntax error in the scripts that were executed or read. Snapshot listeners, document listeners, and the shared one-second clock are cleaned up correctly in the paths that matter.

The product still has three kinds of problems:

1. **Access control is wider than the UI claims.** Any signed-in client, including the anonymous session the Captain login creates, can read every document room and every message. Captain session locking is enforced only in the browser.
2. **A few real UI breaks** on the Captain phone field, Admin and Executive headers, document thumbnails, and the image merger canvas.
3. **The Rapido yellow is a flat banner, not a theme.** `#F9C80E` is pasted into class strings. `tailwind.config.js` extends nothing. `index.css` is only the Tailwind boilerplate. Bodies are default `slate-50` cards with `font-black` labels, so the three portals feel like the same unstyled admin skin.

---

## 2. What was checked

| Check | Result |
| :--- | :--- |
| `Zone Docs` `tsc --noEmit` | Exit 0. No TypeScript errors or unused-local warnings. |
| Root `tsc` (`O:\Projects\GitHub Repos\captain-nexus\tsconfig.json`) | Fails with TS18003. That config includes `src`, and the repo root has no `src` folder. Zone Docs has its own `tsconfig.json`. |
| Vitest | 6 files, 150 tests, all passed. One React stderr warning from the Executive scripts tab (see P2-8). |
| `TODO` / `FIXME` / `as any` / `dangerouslySetInnerHTML` in `Zone Docs/src` | No TODO or FIXME. No `dangerouslySetInnerHTML`. Two explicit `any` annotations: `LoginGate.tsx` popup error, `AgentAllowlistModal.tsx` catch. They compile because they are explicit. |
| Listener and timer cleanup | See section 5. No unbounded `setInterval` and no document listener left attached after unmount in the components that add them. |
| Firestore composite indexes vs the queries in `useAdminLiveOps`, Captain login, and Executive room list | The composites in `firestore.indexes.json` match those queries (status + expiresAt, agentEmail + status + expiresAt, captainPhone + lastUpdatedAt, agentEmail + lastUpdatedAt). |

---

## 3. P0 — access rules do not match the portals

File: `firestore.rules`, `doc_channels` at the channel match and the nested `messages` match.

What the UI implies: a Captain who knows their own mobile sees only their live rooms; an Executive sees only rooms they opened; an Admin sees the live-ops board.

What the rules allow:

- `allow read: if request.auth != null` on `doc_channels/{channelId}` and on `messages/{messageId}`.
- Captain login calls `signInAnonymously` (`LoginGate.tsx` around the captain submit handler). Anonymous auth satisfies `request.auth != null`.
- Channel update allows any signed-in client to change `activeSessionToken`, `lastMessage`, `lastUpdatedAt`, and `captainLanguage` on any room that is still `active` and unexpired. The rule does not require the caller to be that captain or that executive.
- `canCreateChannelMessage` checks that the room is live and the captain phone is not blocked, and it rejects `senderRole == 'admin'`. It does not check that the caller is the assigned executive or the captain who holds the session.

Impact: room list data (captain phone, captain name, executive email, disposition, session token) and message bodies are readable by any anonymous session. The single-device lock in `CaptainPortal.tsx` (it signs the captain out when `activeSessionToken` differs) can be cleared or replaced by any signed-in client, because the server does not know which browser owns the token. Message create can post as `captain` or `agent` into any live room.

This is worse because attachments are not in Cloud Storage. `firebase.ts` initializes Storage and exports it, and nothing in `src` imports that export. `prepareAttachmentUpload` in `compression.ts` writes a base64 data URL into the Firestore message (`url: await blobToDataUrl(...)`). A message read is the document image itself (DL, RC, PAN, Aadhaar).

Concrete fix, in this order:

1. Remove the anonymous-wide read. Executives should read channels where `resource.data.agentEmail == request.auth.token.email.lower()`. Admins keep the `isAdmin()` read. Captains need a server-checked secret (a custom claim, or a hashed session token written only by a trusted path) before they can read one channel. Phone number alone cannot stay the only credential if the read rule is `request.auth != null`.
2. Narrow the captain update branch so `activeSessionToken` can change only when the caller presents the current token or an empty token on first claim, and so `lastMessage` / `lastUpdatedAt` change only as part of a message batch from that same caller.
3. In `canCreateChannelMessage`, require either the executive email match or the captain session match, and require `senderRole` to agree with that caller.
4. Stop storing document bytes in Firestore. Upload to Storage with a path scoped to the channel id, save only the storage path and metadata on the message, and give Storage rules the same caller check. Cap the message document at text plus metadata.
5. On channel create, require `expiresAt` to be a number within a few minutes of now plus 30 minutes. The client sets that duration, and the rules do not.
6. If captain login fails after `signInAnonymously` (`LoginGate.tsx` returns on an empty lookup, a blocked number, or no live room), call `signOut`. Those returns leave the anonymous user in place, which is enough to satisfy `request.auth != null` on the reads above.

Related public reads in the same rules file, lower severity but the same pattern:

- `doc_agent_allowlist` and `doc_agent_blocklist` are `allow read: if true`, so executive emails on those lists are world-readable.
- `doc_captain_blocklist` is `allow get: if true`, so anyone who can guess a 10-digit number can read the block document (reason, `blockedBy`).

Writes on those lists are tighter (admin write, executive create-only on the captain blocklist). Tighten the reads to `isExecutive()` or `isAdmin()`.

Do not treat the client checks in `LoginGate.tsx` (`isAuthorizedCompanyEmail`, `isSuperAdminEmail`) as the security boundary. They are UX gates. The rules above are the boundary, and they are wider than those functions.

---

## 4. P1 — bugs and UI breaks

### P1-1. Captain login cannot accept the phone formats the normalizer supports

`normalizeCaptainPhone` and `sanitizePhoneInput` (`utils/phone.ts`) accept `+91`, `91`, `091`, `0091`, and a leading `0`. Tests cover that. The Executive create-room input uses `maxLength={18}` and shows a live “10-digit mobile” chip (`ExecutiveCreateRoomForm.tsx`).

The Captain field does not:

```283:285:Zone Docs/src/components/LoginGate.tsx
type="tel" required maxLength={10} inputMode="numeric" placeholder={t.mobilePlaceholder}
value={phone} onChange={(e) => setPhone(sanitizePhoneInput(e.target.value))}
```

The browser enforces `maxLength` before React sees the value. Pasting `919876543210` or `+91 98765 43210` is cut to 10 characters first. `sanitizePhoneInput` only strips a `91` prefix when the digit string is still 12 digits long, so the field can keep a truncated country-code number and reject a valid paste. Raise this to 16 or 18, matching the Executive field, and keep the 10-digit check in `normalizeCaptainPhone` on submit.

### P1-2. Captain session claim is not atomic

`LoginGate.tsx` `handleCaptainLogin` writes `activeSessionToken` with `Promise.all` of `updateDoc` calls, then calls `onAuthenticated`. If one write fails after another has succeeded, the new browser is not signed in, and the previous browser is signed out because `CaptainPortal` treats any differing non-empty token as displacement (`CaptainPortal.tsx` displaced check). Use one batched write, or roll back tokens already written when a later update fails. The rules fix in section 3 is what makes this lock real. The batch is what keeps the lock from kicking a captain out during a partial failure.

### P1-3. Document images are inlined into the message list

`RoomMessagesThread.tsx` renders every image attachment with `loading="eager"` when the URL is a data URL, `object-cover`, and `max-h-56`. Live rooms load 50 messages (`useRoomMessages` default, both portals pass `pageSize: 50`). Each photo is allowed up to 650 KB stored (`MAX_STORED_BYTES` in `compression.ts`), and the data URL is about one third larger. Fifty of those strings are decoded immediately in the WebView.

`object-cover` also crops the card. For DL and RC the product’s own photo guide says all four corners must be visible. Thumbnails should use `object-contain` on a neutral mat. Eager-load only the newest image. This stays expensive until P0 item 4 moves bytes out of the document.

### P1-4. Image merger uses full camera resolution with no cap

`ImageMergerWorkspace.tsx` sets `canvas.width` and `canvas.height` from the sum of `naturalWidth` / `naturalHeight` plus gap. There is no max edge. Two 12-megapixel phone photos stacked vertically allocate a canvas thousands of pixels tall, then `toBlob` encodes it. That is the flow Captains are sent to for front-and-back RC. Downscale each source so the long edge is at most 1600 px before layout (the same cap `compressDocumentFile` already uses), and cap the merged canvas the same way. Export PNG of an uncapped canvas will also blow past the 650 KB send limit after “Use in Active Room”.

### P1-5. Admin and Executive headers do not fit a phone or a small laptop

Admin header (`AdminDashboard.tsx`): one row, `justify-between`, six `shrink-0` buttons (Bug Reports, Export CSV, Report Bug, Captain Blocklist, Access Control, Sign Out). No `flex-wrap`, no overflow scroller.

Executive header (`ExecutivePortal.tsx`): fixed `h-14`, Rooms / Tools / Guide, Report Bug, Blocked Captains, Sign Out, all `shrink-0`. The identity label can truncate. The actions cannot wrap.

On a 390 px captain phone the Captain header is the one that still fits (badge, timer, language, sign out). The Admin and Executive bars paint past the viewport, so Sign Out and Access Control are off-screen. Put the secondary actions in one “More” menu below `lg`, and let the primary row wrap. Give the Executive tab list `overflow-x-auto` the way `ToolsWorkspace` already does.

---

## 5. P2 — correctness, UX, and build issues

### P2-1. Rules of Hooks on legal routes

`App.tsx` calls `useState`, then returns `<PrivacyPolicyPage />` or `<TermsOfServicePage />` when the path is `/privacy` or `/terms`, and only then calls `useEffect`. Hook order is stable for a full page load, because those routes are real document navigations (`<a href="/privacy">`), so this does not crash today. A client-side route change on the same `App` instance would throw. Move both effects above the early return, or split legal pages into their own entry so `App` always calls the same hooks.

### P2-2. “Live” counts include “Expiring &lt;5m”

`useAdminLiveOps.ts` `fetchKpis`: the live count is `status == active` and `expiresAt > anchor`. The expiring count is the same query plus `expiresAt <= anchor + 5 minutes`. Expiring rooms are inside the Live number. The KPI cards (`AdminKpiStrip.tsx`) sit side by side as if they were separate piles. Either define Live as `expiresAt > anchor + 5 minutes`, or label the card “Live, including &lt;5m”.

The Active Executives card uses `target: 'live'`. Clicking it calls `onSelectFilter('live')`. It does not filter by executive. The number is `agentLoads.length`. The click changes the room tab to Live.

### P2-3. CSV export is the current page

`AdminDashboard.tsx` `handleExportCsv` maps `ops.visibleChannels`. That array is the current page (25 or 50) after the client text filter. The button label is “Export CSV”. Columns are room id, phone, executive email, status, created, expires. Disposition, captain name, and last message are omitted. Name the button “Export this page” until there is a paged server export, and revoke the object URL on a short timeout. It is revoked on the next line after `a.click()`, which drops the download in some browsers. `ImageMergerWorkspace` already waits 1500 ms before `revokeObjectURL`. Copy that.

### P2-4. Name search only filters the loaded page

The Admin search placeholder already says “10-digit phone (global) or filter current page...”. Exact 10-digit input is a real query (`captainPhone` + `lastUpdatedAt`). Any other string filters `channels` already fetched for this page (`visibleChannels` in `useAdminLiveOps.ts`). Executives searching a captain name on a busy board will miss rooms on later pages. The placeholder is honest. The interaction still feels broken. Keep phone lookup, and add a server prefix query for captain name if that field is worth an index.

Pagination has a smaller race: `goToNextPage` writes the cursor with the `pageIndex` closed over from render, while `setPageIndex` uses a functional update. A double click advances the index twice and stores one cursor. Disable Next while `loadingRooms` is true.

### P2-5. Executive room list is silently capped at 100

`ExecutivePortal.tsx` subscribes with `where('agentEmail' == email)`, `orderBy('lastUpdatedAt', 'desc')`, `limit(100)`. There is no “older rooms” control. A busy executive’s still-active room falls off the list once 100 newer rooms (including closed ones) exist, because the order is last update, not “active first”. Show a banner when `snap.size === 100`, or query active rooms and closed rooms separately.

### P2-6. Reopen rewrites history fields and clears the device lock

`handleReopenRoom` and the create form’s `setDoc(..., { merge: true })` set `createdAt` to now, `durationSeconds` to null, and `activeSessionToken` to null. The next Close Session computes duration from the new `createdAt`, so the original session length is gone. Nulling the token does not sign the current captain out (`Boolean(null)` is false in the displaced check), and it also clears the single-device lock until someone logs in again. Preserve `createdAt` on reopen. Set a new `reopenedAt`. Leave `activeSessionToken` unchanged when it is already a non-empty string.

### P2-7. Permission errors are labeled as a block

`formatAgentActionError` in `ExecutivePortal.tsx` maps every `permission-denied` to “This Captain mobile number is blocked...”. The same wording is in `formatCreateRoomError`. A frozen room, an expired room, or a rules rejection that is not a blocklist hit shows the block message. Captain-side copy is better: it says the number is blocked or the room is no longer active. Use that wording on the Executive side too.

### P2-8. Document category is unused on the two uploaders that need it

`DOC_CATEGORY_OPTIONS` is used by the Admin transcript drawer. Captain upload calls `prepareAttachmentUpload(file)` with no category (`CaptainPortal.tsx`). Executive upload uses a constant `docCategory = 'Document'`. OCR hints and the amber category strip on the bubble then say nothing useful. Put the same select on both composers. Default it from the room disposition where you can.

### P2-9. New messages yank the scroll position

`RoomMessagesThread.tsx` calls `scrollIntoView({ behavior: 'smooth' })` whenever the newest message id changes. It does not check whether the reader is scrolled up. The image `onLoad` path does check “near the bottom”. Use that same check for the effect. Keep the force-scroll for the first page load. Loading an earlier page prepends rows and does not add the height delta to `scrollTop`, so the viewport jumps while the reader is in history. Preserve `scrollTop` by the change in `scrollHeight`.

### P2-10. Bookmarklet anchors trip a React security warning

`ToolsWorkspace.tsx` renders RC Omni v7 and v4 as `<a href={item.code}>` where `item.code` is a `javascript:` bookmarklet, with `onClick` prevented and `draggable` set. The test run printed: “A future version of React will block javascript: URLs as a security precaution.” Drag-to-bookmarks still works on React 18. It is the one control most likely to die on a React upgrade. Keep the code in a string that is copied or assigned to the anchor outside React’s `href` prop (a ref callback that sets `a.href` after commit is the usual approach).

### P2-11. Agent and Admin HTML still describe the public Captain site

`vite.config.ts` `portalHtmlPlugin` replaces `<title>` and inserts extra tags before `</head>`. It leaves the source tags in `index.html`: `robots` index/follow, canonical `https://allydocs.silenvault.com/`, and the Open Graph URL. Agent and Admin builds add a second `robots` noindex and do not remove the first. They also omit `theme-color`, favicon, and apple-touch icon, which the Captain branch adds. Build those two from a stripped head: title, noindex, favicon, `theme-color=#F9C80E`, no canonical to the public host.

### P2-12. OCR payload is shipped six times

`copy-ocr-assets.mjs` copies every `tesseract.js-core` `.wasm` and `.wasm.js`. Measured after the test pretest:

| Asset group | Size |
| :--- | :--- |
| `eng.traineddata` | 5.0 MB |
| Six wasm binaries plus six wasm.js loaders | about 42 MB |
| `worker.min.js` | 0.1 MB |
| Total in `public/ocr` | 47.7 MB |

`build-portals.mjs` deletes `dist-captain/ocr` after the Captain build. Agent and Admin dists keep the folder. Tesseract needs one core build plus the traineddata. Copy the single core variant `tesseract.js` actually requests (simd-lstm on modern Chrome and Android WebView) and leave the other five out.

### P2-13. Production Firebase is the fallback

`firebase.ts` uses `import.meta.env.VITE_*` or a hardcoded `captain-nexus-199cc` config. A machine without env vars talks to production. Fail the build when `PORTAL_TARGET` is set and any `VITE_FIREBASE_*` value is missing. Keep a fallback only for local `vite` dev if you still want that.

`isAuthorizedCompanyEmail` swallows a blocklist read error and continues. Domain users can enter the Executive shell while offline. Rules still deny writes. Surface “could not verify access” instead of failing open.

The super-admin identity is a constant in `LoginGate.tsx` (`SUPER_ADMIN_EMAILS`) and again in `isAdmin()` in `firestore.rules`. It is compiled into the client bundle. The UI does not print the address. The bundle still does.

### P2-14. Tailwind 3.4 drops `shadow-xs`, `shadow-2xs`, and `backdrop-blur-xs`

`package.json` pins `tailwindcss` 3.4.1. That version’s default `boxShadow` scale is `sm` through `2xl`. Its `blur` scale starts at `sm` (4px). There is no `xs` or `2xs` key. The classes are used as if this were Tailwind 4, and the compiler emits nothing for them.

Affected spots:

- Active tabs and the attach button: `shadow-xs` in `CaptainPortal.tsx`, `ExecutivePortal.tsx`, `CaptainUploadControls.tsx`, `ToolsWorkspace.tsx`, `LoginGate.tsx`.
- Guide cards: `shadow-xs` and `shadow-2xs` in `GuideWorkspace.tsx`.
- Modal backdrops: `backdrop-blur-xs` in `BugReportModal.tsx`, `BugReportsModal.tsx`, and the unused `AgentToolsModal.tsx`. Allowlist and captain-blocklist modals correctly use `backdrop-blur-sm`.

Selected tabs and guide cards are therefore flat. Bug-report overlays dim the page and do not blur it. Replace `shadow-xs` with `shadow-sm`, delete `shadow-2xs` or map it to `shadow-sm`, and replace `backdrop-blur-xs` with `backdrop-blur-sm`. This is also why the yellow theme feels unfinished: the elevation written in the class names never reaches the browser.

### P2-15. Freeze on a closed room sets `status: 'frozen'`

`AdminRoomsTable.tsx` hides Close when `status === 'closed'` and still renders Freeze. `toggleFreezeChannel` in `useAdminLiveOps.ts` treats every non-frozen status the same: it writes `status: 'frozen'`. Freezing a closed room pulls it out of Closed and into Frozen. Hide Freeze when the room is closed, or make the handler refuse `status === 'closed'`.

### P2-16. “Global Phone Match” covers the digits

`AdminRoomsTable.tsx` puts that badge at `absolute right-2.5` inside the search field. The input has no extra right padding. On the `min-w-[220px]` field the badge sits on top of the number the admin just typed. Add `pr-36` while `isExactPhoneSearch` is true, or move the badge under the field.

### P2-17. Create-room form does not collapse after a room opens

`ExecutiveCreateRoomForm.tsx` initializes `isExpanded` with `useState(!hasSelectedRoom)` and never updates it when `hasSelectedRoom` changes. After Start 30-Min Room succeeds, `ExecutivePortal` sets `activeChannelId`, but the form stays open on top of the new thread. Collapse is the only way back to the “+ New Room” button. Reset `isExpanded` to false inside the success path.

A missing `user.email` on that same submit reports “Enter a valid 10-digit Captain mobile number.” The phone can be valid. Say that the executive session has no email.

### P2-18. OCR Retry after a failed re-run does not re-run

`BetaOcrPanel.tsx` writes `ocrResultCache` only on success. The error Retry button calls `runExtraction()` with the default `forceRefresh = false`. If a previous success is cached, that call returns the cache, clears the error, and never calls Tesseract. Header Re-run passes `true` and is the control that actually retries. Point Retry at `runExtraction(true)`, and clear the cached entry when a run fails. A first attempt that fails with an empty cache still retries for real.

The error block and the previous table both render, because the conditions are `error && !loading` and `result && !loading`.

### P2-19. Merger error text rejects a type the picker accepts

`ACCEPTED_MIME_TYPES` includes `image/webp`, and the file input `accept` lists WebP. A rejected file still sets “Only JPEG or PNG photo files are supported.” HEIC hits the same sentence. Name the types you accept.

Dropping a file from the OS onto an existing row is swallowed. Each row `preventDefault()`s `dragover` and `drop`, and `onDrop` only reorders `draggedIndex`. It never reads `dataTransfer.files`. Dropping onto the dashed add button is the path that loads files.

### P2-20. Bug-report resolve error sticks

`BugReportsModal.tsx` `handleResolve` sets “Failed to update report status.” and never clears `error` on a later success. The banner stays after the next toggle works. Clear it at the start of `handleResolve`. The query is `limit(100)` with no label, so a full list looks complete.

### P1-6. A phone executive can get stuck off the room list

`ExecutivePortal.tsx` hides the room list when `activeChannelId` is set (`hidden md:flex`) and shows the thread pane. The only back control (`←`) is inside the branch where `activeChannel` is non-null. `activeChannel` is the id found in the loaded list. If that id is gone (the 100-room cap dropped it, or the doc was removed), the phone shows “Select a document room...” with the list hidden and no back button. Clear `activeChannelId` when it is no longer in `channels`, and render the back button in the empty state too.

The same 100-doc query is `orderBy('lastUpdatedAt')` with no `status == 'active'` filter. Captain login and `CaptainPortal` use the same shape with `limit(10)`. Closed rooms that were touched more recently can fill the page, the client then drops them, and a still-live room looks expired. Query `status == 'active'` (and `expiresAt > now` for captains), or show that the list is capped.

### P1-7. One composer draft is shared by every room

`ExecutivePortal.tsx` keeps a single `draftText`. Changing `activeChannelId` does not clear it. Send and Upload post that string into whichever room is selected. A note typed for one captain goes to the next captain if the executive switches rooms and hits Enter. Captain multi-room uses the same single draft in `CaptainPortal.tsx`. Key the draft by channel id, or clear it when the id changes. Capture the id at the start of send and drop the result if the selection moved.

### P2-21. Hard Refresh is not a button activation, and it covers Send

`HardRefreshFab.tsx` runs the reload from `onPointerUp` only. There is no `onClick` and no `onPointerCancel`. Enter and Space on a focused button fire `click`, so keyboard and many assistive tools do nothing. A cancelled touch can leave `dragRef` set. The control is `fixed` at `right: 20px; bottom: 20px; z-index: 50` with no `safe-area-inset-bottom`. On the executive thread that is the Send button. Handle click when the pointer did not drag, clear state on `pointercancel`, and offset the fab above the composer.

### P2-22. Auth callback can apply a stale sign-in

`App.tsx` passes an `async` function to `onAuthStateChanged` and has no request generation. `setIsCheckingAuth(false)` sits after `await signOut` and `await isAuthorizedCompanyEmail` with no `try/finally`. If `signOut` throws, the spinner stays on “Loading Zone Docs...”. If the user signs out while the email check is in flight, the older callback can still call `setSessionUser` and put the executive shell back. Keep a counter, ignore stale completions, and clear the spinner in `finally`. A null Firebase user currently keeps a captain session (`prev?.role === 'captain' ? prev : null`). That is what lets the phone UI survive anonymous auth. It also leaves the captain UI up after the anonymous user is gone and writes start failing. Clear it when auth is null and the captain screen is not in an intentional phone session, or restore anonymous auth before the next write.

### P2-23. Redirect Google sign-in drops the denial message

`LoginGate.tsx` calls `signInWithRedirect` for `auth/popup-blocked` and `auth/cancelled-popup-request`, then returns. Nothing calls `getRedirectResult()`. The “Access denied for {email}” copy runs only on the popup credential. After a redirect, `App.tsx` signs a rejected account out and the form comes back blank. Read the redirect result on mount and set the same error there.

### P1-8. “Load earlier” loses the message that slides out of the live window

`useRoomMessages.ts` keeps two lists. The live listener is `orderBy('createdAt', 'desc')` plus `limit(pageSize)` and replaces `liveDocs` on every snapshot. `loadEarlier` appends older pages into `earlierDocs` with `startAfter` the oldest doc already held. When a new message arrives, the oldest doc in the previous live page falls out of `liveDocs`. It is newer than everything in `earlierDocs`, so it is in neither list. The next “Load earlier” cursors from the oldest earlier doc and never fills that hole. If the earlier pages were already exhausted, the button stays hidden. `refresh` exists on the hook and no screen calls it. The photo stays missing until the room remounts.

On each snapshot, take docs that left `liveDocs` and whose `createdAt` is older than the new window, and prepend them onto `earlierDocs` (dedupe by id).

### P2-24. Copy falls through after the user gesture is gone

`clipboard.ts` `await`s `navigator.clipboard.writeText` and only then builds a `readonly` textarea at `top/left: -9999px` for `execCommand('copy')`. Capacitor’s WebView exposes `navigator.clipboard` and often rejects it. The fallback then runs outside the click turn, on a readonly off-screen field, which Android WebView does not copy. OCR Copy, support email, and bookmarklet Copy fail with no message (the callers only change the label when the function returns true). Copy synchronously, on a selectable in-view textarea, before any `await`. Use the async clipboard API only when that call is still inside the gesture.

### P2-25. Live and Expiring rows do not leave the table when the timer hits zero

`useAdminLiveOps.ts` reads `Date.now()` inside `visibleChannels`, and that memo does not subscribe to `useClockNow`. The Firestore query is `expiresAt > anchorTs`, and `anchorTs` stays put until Refresh or until every row on page 0 has already been filtered out. A single room can show an Expired badge (the badge does tick) and remain on the Live tab. Agent-load “expiring” counts are computed inside the snapshot callback, so they freeze the same way. Drive that filter from the shared clock. Exact phone search has a related cap: it loads 25 docs (`PHONE_LOOKUP_LIMIT`), forces `hasNextPage` false, then applies the status tab on those 25 only. The label says “global phone matches”. Say “newest 25” or add the status constraint to the query.

`fetchKpis` has no sequence token. A slow count for an older anchor can land after a newer one and overwrite the strip. Ignore results that are not the latest call.

The countdown itself shows `00:00` for the last sub-second. `formatCountdown` uses `Math.floor(ms / 1000)`, and the badge only switches to “Expired” when `remainingMs <= 0`. Use `Math.ceil` so the last second stays `00:01` until the expired label takes over.

---

## 6. Memory-leak audit

These were traced to a cleanup. They are not leaks.

| Source | Cleanup |
| :--- | :--- |
| `App.tsx` `onAuthStateChanged` | `return () => unsub()` |
| `CaptainPortal` channel query and blocklist doc | both unsubscribed |
| `ExecutivePortal` room query and per-room blocklist doc | both unsubscribed |
| `useAdminLiveOps` room query and agent-load query | both unsubscribed; `mountedRef` guards late KPI writes |
| `useRoomMessages` `onSnapshot` and expiry `setTimeout` | both cleared in the effect cleanup |
| `subscribeCaptainBlocklist` | returns the Firestore unsubscribe; `CaptainBlocklistModal` calls it |
| `AgentAllowlistModal`, `BugReportsModal` | unsubscribe on close or unmount |
| `CaptainUploadControls` pointerdown, mousedown, keydown | removed when the menu closes or the component unmounts |
| `MediaPreviewModal`, `TranscriptInspectorDrawer` Escape listeners | removed |
| `CaptainExpiryWatcher` | `clearTimeout` |
| `utils/clock.ts` | one `setInterval` while at least one `useClockNow` subscriber exists; `clearInterval` at zero listeners |
| `ImageMergerWorkspace` object URLs | revoked on unmount; download URL revoked after 1.5 s |
| `BetaOcrPanel` | copy timer cleared; `terminateOcrWorker()` if an extraction is in flight on unmount |
| `HardRefreshFab` | pointer handlers stay on the button; `setPointerCapture` is released on pointer up. No document listener |

Small leftovers, not session-killing:

- `ToolsWorkspace` copy confirmations use `setTimeout` without storing the id. Unmount during the 1.8 s window calls `setState` on an unmounted tree. Guard with a mounted ref, the way `BetaOcrPanel` already does.
- `ocrResultCache` in `BetaOcrPanel.tsx` is a module `Map` with no size cap. Values are parse results, not bitmaps. Cap it at about 30 entries.
- Cache keys use `imageUrl.slice(0, 128)` plus the string length. Data URLs share a long common prefix. A collision shows the previous extraction for a different photo of the same size. Key on a hash of the full URL, or on the message id, and pass the message id into the panel.
- `getStorage` in `firebase.ts` is unused. Removing it is a cleanup, not a leak. The real issue is P0 item 4.

`ocrEngine.ts` keeps one Tesseract worker for the tab and terminates it on cancel, unmount-during-extract, and hard failure. That pattern is sound. `errorHandler: () => {}` swallows worker logs. Recognition failures still reject the promise. Leave the handler, and log `message.status === 'error'` in development so a bad `corePath` is visible.

---

## 7. Portal inventory

Wired means the control changes state or calls Firestore. Nothing below is a dead button. Several are easy to miss because of P1-5.

### Captain (`CaptainPortal`, login, tools)

| Surface | Controls | Notes |
| :--- | :--- | :--- |
| Login | Language (en, te, hi, ta, kn, ml), mobile, Open Upload Room, Privacy, Terms | Language persists in `localStorage` and is written to the room when the room is writable. Phone field is P1-1. |
| Header | Language, Sign Out, countdown | Fits a phone better than the other two portals. |
| Tabs | Upload Room, Tools | Room stays mounted and hidden so the listener is not torn down. Tools mount on demand. |
| Room picker | Shown only when this phone has more than one live room | Options are “Chat with {executive}”. Query limit is 10. |
| Composer | Attach menu (Camera, Gallery / Files), text, Send | Native Capacitor camera on the Android shell; `<input capture>` on the web. Touch targets are `min-h-[44px]`. Send is disabled when the room is expired, uploading, or sending. PDF is accepted from Gallery, not from the camera input. |
| Tools tabs | All Tools, Image Merger, Photo Guide, Support & Info | Merger can send the file back into the room. Guide is static checklists. Support copies `support@silenvault.com`. |
| Expiry | `CaptainExpiryWatcher` signs the captain out with reason `expired` | Blocklist snapshot signs out with `blocked`. A different `activeSessionToken` signs out with `displaced`. |

Captain copy is translated. Executive and Admin chrome is English only. The Executive room header shows a romanized hint of the captain’s Camera / Gallery / Send labels. That hint is useful and visually tiny (`text-[10px] text-slate-500`).

### Executive (`ExecutivePortal`)

| Surface | Controls | Notes |
| :--- | :--- | :--- |
| Header tabs | Rooms, Tools, Guide | Guide is the DL / RC / photo mind-map (`GuideWorkspace`), separate from the captain Photo Guide. |
| Header actions | Report Bug, Blocked Captains, Sign Out, hard-refresh FAB | FAB clears Cache Storage and service workers, then reloads with `_r`. It is draggable. It sits at `bottom: 20px` and can cover the composer on a short screen. |
| Create room | Mobile, name, disposition (8 options), note required when disposition is Other, Start 30-Min Room, Collapse | 30-minute `expiresAt`. Id is `{phone}__{agent email key}`. Frozen rooms cannot be reopened. |
| Room list | Text filter over the loaded 100 | Client-side. See P2-5. |
| Thread | Close Session, Reopen 30m, countdown, Upload, note, Send, Extract Info on images | Upload category is hardcoded to “Document” (P2-8). Extract Info opens the preview with OCR auto-start. |
| Tools | Image Merger, Quick Links & Scripts | Scripts: drag anchors for RC Omni v7 and v4, Copy Code, and external links to Vahan permit, TS permit, PB Wheels, CarInfo, Spinny, Vehicleinfo. |
| Block list modal | Add by phone and reason | Agents can create. Unblock is admin-only in the UI and in the rules. |

`AgentToolsModal.tsx` is a deprecated wrapper around `ToolsWorkspace` and is not imported by any portal. Safe to delete when you next touch that file.

### Admin (`AdminDashboard`)

| Surface | Controls | Notes |
| :--- | :--- | :--- |
| Header | Bug Reports, Export CSV, Report Bug, Captain Blocklist, Access Control, Sign Out | P1-5 and P2-3. |
| KPI cards | Live, Expiring &lt;5m, Expired, Frozen, Closed, Active Executives, Refresh | P2-2. Refresh re-anchors pagination and the load query. |
| Executive load list | Search, click an executive to filter rooms, Clear | Busy badge at 3+ active rooms. Banner when the load query hits 350 rooms (`AGENT_LOAD_LIMIT`). |
| Room tabs | Live, Expiring &lt;5m, Expired, Frozen, Closed, All | Server-filtered. Rows 25 or 50. Prev / Next. |
| Row actions | Inspect, Close, Freeze or Unfreeze | Unfreeze of an already-expired room closes it. Freeze sets `flaggedReason` to “Frozen by Admin review”. |
| Inspector | Transcript, admin reply, category select, close, freeze, preview, Extract Info | Category select exists only here. |
| Access Control modal | Allowlist and Blocklist tabs, add email, remove | Writes `doc_agent_allowlist` / `doc_agent_blocklist` with `active: true`. |
| Bug reports modal | Live list, status update | Admin update. Executives can create through Report Bug. |

Empty states across all three portals are one line of `text-slate-400` or `text-slate-500` (“No document rooms yet.”, “No messages yet.”, “Connecting to your room...”). There is no illustration, no next step, and no yellow accent on those states. That is a large part of why the product feels unfinished once the header is out of view.

---

## 8. Theme audit — why yellow and white still looks bland

### What exists today

- Brand yellow `#F9C80E` appears as a full-bleed header on Captain, Executive, and Admin, as the primary button, as the active tab, and as a 10 px “BETA” chip.
- Surfaces under the header are `bg-slate-50` pages and `bg-white` cards with `border-slate-200` and `shadow-sm`.
- Type is almost entirely `font-black` or `font-extrabold` at `text-xs` and `text-[10px]`. There is no display size, no quiet body style, and no loaded font. `index.html` does not link a typeface. The UI inherits the system font.
- `tailwind.config.js` is `theme.extend: {}`. `index.css` sets tap highlight, overscroll, and font smoothing. There are no tokens.
- Focus is `focus:outline-none` plus a yellow border on inputs. Keyboard users lose the ring on buttons entirely.
- `shadow-xs`, `shadow-2xs`, and `backdrop-blur-xs` are Tailwind 4 names. This repo is on Tailwind 3.4.1, which does not generate those utilities (P2-14). Cards and active tabs that were meant to lift off the page are flat. Modal backdrops that were meant to blur are only a dim layer.
- A dark theme is half-implemented. `RoomMessagesThread` and `CountdownBadge` have `dark` class sets. Every caller passes `theme="light"` or `variant="light"`. The dark classes are dead weight and they use emerald and purple, which fight the yellow brand.
- Agent and Admin builds do not set `theme-color`. The Captain build does (`#F9C80E` in `vite.config.ts`). Android status bar on those two origins stays the browser default.
- Yellow-on-yellow is avoided in text (labels on yellow are `slate-950`, which is readable). The failure is hierarchy: when the header, the active tab, the primary button, and the hover row are all the same yellow, nothing looks like the main action.

Rapido’s own consumer UI keeps the canvas white, uses yellow for the one action you should tap, and uses black for the wordmark and the selected state. This app inverted that. Yellow is the wallpaper. The work area is generic Tailwind.

### Tokens to add

Put this in `Zone Docs/tailwind.config.js` and replace the raw `#F9C80E` strings with `rapido-yellow` as you touch each file. Do not introduce a second yellow.

```js
theme: {
  extend: {
    colors: {
      rapido: {
        yellow: '#F9C80E',
        yellowHover: '#E6B400',
        yellowSoft: '#FFF6CC',
        ink: '#121212',
        inkSoft: '#3F3F46',
        canvas: '#F7F7F5',
        card: '#FFFFFF',
        line: '#E6E4DF'
      }
    },
    fontFamily: {
      sans: ['Outfit', 'ui-sans-serif', 'system-ui', 'sans-serif']
    },
    boxShadow: {
      card: '0 1px 2px rgba(18,18,18,0.04), 0 10px 28px rgba(18,18,18,0.05)',
      pop: '0 12px 40px rgba(18,18,18,0.12)'
    },
    borderRadius: {
      card: '20px',
      control: '14px'
    }
  }
}
```

Load Outfit (or Plus Jakarta Sans) once in `index.html`. One family is enough. Weights 500, 700, and 800 cover body, buttons, and the wordmark.

`yellowHover` `#E6B400` stays dark-on-yellow for the label. Do not put white text on `#F9C80E`. Do not use yellow text smaller than 14 px on white. The current 10 px yellow-on-black chips are acceptable. The 10 px gray labels on white are the ones that fail in sunlight on a captain’s phone. Raise room meta and timer labels to 12 px.

### Shell

Apply one shell component to all three portals.

- Top: 3 px bar of `rapido-yellow`, then a white bar. Left side is a 28 px rounded square filled yellow with a black “A” (AllyDocs), then the portal name in `ink` at 16 px / weight 800, then the role as a quiet pill (`yellowSoft` background, `ink` text). Stop painting the entire header yellow.
- Right side: one filled yellow primary (the action for that portal: none on Captain beyond Sign Out, “New room” is already in the sidebar). Everything else is a white button with `line` border. Sign Out stays `ink` fill and white text, which you already do.
- Page background `canvas`, not `slate-50`. Cards `rounded-card shadow-card border-line`.
- Active tab: `bg-rapido-ink text-white`, with a 2 px yellow underline or a yellow dot. Inactive tab: transparent, `inkSoft`. Yellow then means “button”, black means “you are here”. Right now both mean “selected” and they are the same color.
- Inputs: `rounded-control`, border `line`, `focus:border-rapido-yellow focus:ring-2 focus:ring-rapido-yellow/40`. Delete `focus:outline-none` unless the ring replaces it.
- Primary button: `bg-rapido-yellow hover:bg-rapido-yellowHover text-rapido-ink font-extrabold rounded-control min-h-[44px] shadow-[0_6px_16px_rgba(249,200,14,0.35)]`. One shadow, only on the primary. Secondary buttons get no shadow.

### Per portal

**Captain login.** The card is already the right idea (yellow header, white body, one button). After the shell change, make the yellow area only the top 3 px plus the badge. Add one sentence under the field in 14 px `inkSoft`, not 11 px. The footer links `text-amber-700` on `slate-50` are the muddiest text on the screen. Use `ink` and an underline.

**Captain room.** Own bubbles: `bg-rapido-yellowSoft` with a yellow edge, aligned end, label “You”. Incoming bubbles: white, `border-line`, aligned start. Today both sides are pale yellow (`#FFF8D6` vs `bg-amber-50`) in `RoomMessagesThread.tsx`, so a glance cannot tell who sent the photo. Attachment well: `object-contain`, mat color `canvas`, fixed aspect ratio `4/3`, category chip in `ink` on `yellowSoft`. The helper “Tap the attachment button...” can be a single line under the header that hides after the first message.

**Captain tools.** The All Tools cards are the best layout in the app (white card, yellow badge, hover yellow border). Reuse that card for empty rooms and for the photo guide instead of inventing a second style. The selected tool tab going full black with yellow text is good. Keep it, and make it the selected style everywhere.

**Executive.** The sidebar and the thread are two white panes with a 1 px slate line. Give the sidebar `canvas` and the thread `card` so the list recedes. Selected room already has a yellow left border. Add `yellowSoft` as the row fill, which you have, and increase the captain phone to 14 px semibold. The romanized language hint should be a real pill (`yellowSoft`) or it should move into the Guide. At 10 px gray it looks like disabled text.

**Admin.** KPI cards are white, equal weight, and the only color is a 8 px dot. Make the selected card `border-rapido-yellow` with a `yellowSoft` wash, and color the number with the status color you already chose (emerald, amber, orange, rose, slate). Leave unselected numbers `ink`. The table header `bg-slate-100` uppercase 10 px can become 12 px `inkSoft` with normal weight. Status and the timer are the scannable columns. Give them the badge component you already have in `CountdownBadge` and stop repeating the word “Filter” on every card.

**Modals.** They repeat the full yellow header of the page. Use a white header, the 3 px yellow bar, and a yellow primary in the footer. Overlay `bg-ink/50`. Radius `card`. One modal style for blocklist, allowlist, bug report, and preview chrome.

**Preview modal.** It is the only dark surface (`bg-slate-950/95`). Keep it dark. It is a lightbox. Bring the Extract Info button and the close button up to 44 px. The emerald Download button is the one off-brand color that is fine, because download is not the brand action. Do not add more green, blue, or purple buttons.

**Empty and error.** Empty: a 48 px yellow rounded square with a simple file icon (inline SVG, same stroke style as the camera icon in `CaptainUploadControls`), a 16 px title, and one 13 px sentence. Error banners can stay rose. Do not theme errors yellow.

**Motion.** You already use `transition-colors`. Add nothing that loops except the existing spinner and the countdown. No pulse on the header. The hard-refresh FAB can lose the heavy shadow and sit in `ink` with a yellow icon, which it already is. Move it to `bottom: calc(16px + env(safe-area-inset-bottom))` and hide it while a modal is open so it does not cover “Start 30-Min Room”.

### What not to do

- Do not paint cards yellow. Yellow is the action and the 3 px brand bar.
- Do not add a gradient, a pattern, or a second accent (blue links, purple admin, emerald primary).
- Do not dark-theme the working portals. Delete the unused `dark` branches, or leave them unwired until a real night mode exists. A half-dark thread on a yellow header will look like a bug.
- Do not shrink type further to fit the header. Move buttons into a menu instead.

### Smallest change that will be felt

1. Tokens plus Outfit.
2. White header, 3 px yellow bar, black active tab, yellow primary button only.
3. Chat bubbles that differ by sender.
4. `object-contain` document thumbs.
5. Empty-state card reused from All Tools.

That set does not require new screens. It removes the “everything is bold amber on slate” feeling without a redesign.

---

## 9. Scripts

`scripts/copy-ocr-assets.mjs` is valid and ran. It checks that each copied file is non-empty, gunzips `eng.traineddata`, and throws if the archive is missing. The functional issue is P2-12 (it copies every core build).

`scripts/build-portals.mjs` is valid ESM. It runs `vite build` three times with `PORTAL_TARGET` of `captain`, `agent`, and `admin`, writes a sitemap and an allow-all `robots.txt` only on the Captain dist, deletes Captain `ocr`, and writes `Disallow: /` for Agent and Admin. It was not executed here, because that produces three production bundles. `import.meta.dirname` works on the Node in this workspace (v24.13.1). `package.json` has no `engines` field. Pin `"node": ">=20.11"` so an older CI image fails with a clear message instead of a syntax error on `import.meta.dirname`.

`build` is `tsc && node scripts/build-portals.mjs`. `tsc` is `noEmit`, so this is a typecheck gate and Vite does the emit. That is the right order.

---

## 10. Fix order

1. Firestore rules for channel read, channel session update, and message create. Then move attachment bytes to Storage.
2. Captain `maxLength`, and a single batch for `activeSessionToken`.
3. Header overflow on Admin and Executive.
4. Merger downscale, `object-contain` thumbs, scroll-to-bottom only when the reader is already at the bottom, and keep messages that slide out of the live `limit()` window.
5. Theme tokens and the shell in section 8. Replace `shadow-xs` / `backdrop-blur-xs` with Tailwind 3 names in the same pass. Do this after the header reflow so the new bar is not built twice.
6. Portal `<head>` cleanup, one Tesseract core in `public/ocr`, and the bookmarklet `href` warning.

I did not change application code while writing this report.
