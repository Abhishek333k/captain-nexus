# Zone Docs — Future Features & Roadmap

## 1. Auto Chat & Document Cleanup (24 Hours to 7 Days TTL)
- **Purpose**: Keep shared RC/permit documents and chat threads available long enough for Main Admin compliance & anti-corruption audits, then automatically purge expired sessions to save Firestore space.
- **Planned Design**:
  - Add an `expiresAt` / `purgeAt` timestamp on each `doc_channels` message/attachment (configurable by Admin: `24h`, `72h`, or `7 days`).
  - Schedule a Cloud Function to automatically delete expired rooms and their `messages` subcollections.
  - Show a subtle countdown badge inside each channel (e.g., *"Auto-cleans in 6d 12h"*).

## 2. End-to-End Document Watermarking & Audit Hash
- Stamp downloaded/previewed RC documents with Captain Mobile + Agent ID + timestamp for tamper-proof verification.

## 3. Multi-Language (Native Indian Languages) Support on Captain Portal
- **Purpose**: Allow Captains on `allydocs.silenvault.com` to switch the UI into their native language (e.g., Telugu, Hindi, Tamil, Kannada, Malayalam, Marathi, Bengali, Gujarati, etc.) so every Captain can navigate the login, document preview, and chat instructions effortlessly.
- **Planned Design**:
  - Add a persistent language selector pill in the Captain header (`localStorage: zonedocs_lang`).
  - Provide clean i18n JSON dictionaries covering login labels, empty-state prompts, document download/preview buttons, and status notices.

## 4. First-Timer Interactive Guide Popup Overlay Widget
- **Purpose**: Automatically walk first-time Captains, Executives, and Admins through the portal on their first visit (how to upload documents, view the 30-min timer, preview/download files, or manage dispositions) with a dismissible step-by-step spotlight overlay.
- **Planned Design**:
  - Persist completion state in `localStorage` (`zonedocs_guide_seen_<role>`).
  - Include a `?` help button in the header to replay the guide anytime.

## 5. Live Analytics & Report Exports
- **Purpose**: Give Super Admins real-time operational visibility across all 70+ Executives and exportable audit reports.
- **Planned Design**:
  - **Live Analytics**: Real-time charts/metrics in `docs-admin` for rooms created per hour/day, disposition breakdown, average session duration, peak concurrent load, and top-volume Executives.
  - **Report Exports**: One-click CSV / Excel / PDF export of filtered room logs, Executive activity summaries, and blocklist audit trails.

## 6. Captain Document Checklist & Live Acceptance Status
- **Purpose**: Let the Executive check off required documents based on the Captain's vehicle/mode (e.g., Bike, Auto, Cab) so the Captain sees live acceptance status in real time.
- **Planned Design**:
  - Quick checkbox panel in `docs-agent` for DL, RC, PAN/Aadhaar, Permit, Fitness, Insurance, and Road Tax.
  - Live progress indicator in `docs-captain` showing which documents are **Accepted** vs. **Pending** until all required documents are complete.

## 7. Non-Intrusive Ads Outside Active Chat Sessions
- **Purpose**: Monetize the free Captain app/portal via AdMob / AdSense without ever interrupting an active document upload or support call.
- **Planned Design**:
  - Show ads **only** on pre-login / post-session screens (never inside an active chat room or during document upload).

## 8. Admin Control Over Agent Tools Hub
- **Purpose**: Allow Super Admins to add, edit, or update bookmarklets, `.bat` helpers, and quick links in the Agent Tools Hub directly from `docs-admin` (currently managed by the developer).

## 9. Custom AllyDocs App Icon in Capacitor Android Build
- **Purpose**: Replace the default Capacitor Android launcher icon in `Zone Docs/android/app/src/main/res/mipmap-*` with the custom `AllyDocs` shield icon (`allydocs_icon_1024.png`) before the next `.aab` release.




## RC Tool Future Features
- **RC Table Yellow Highlighter**: Highlight key/important RC fields (exact field list to be finalized) with a yellow highlighter in `#compact-summary`.
- **Permit Image Filename Tag**: Append a `PERMIT` word tag after the current filename structure when saving from Vahan Permit (e.g., `RC_<NUMBER>_PERMIT.png`) so Permit images and normal RC images are distinguishable by filename.
- **Admin-Managed Tools & Ranked Links**: Store ranked RC/Permit links and bookmarklet scripts in Firestore (`doc_tools_config`) so Admin can reorder, add, or update them without a code deploy.
