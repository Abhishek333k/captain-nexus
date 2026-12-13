# Zone Docs — Future Features & Roadmap

## 1. Auto Chat & Document Cleanup (24 Hours to 7 Days TTL)
- **Purpose**: Keep shared RC/permit documents and chat threads available long enough for Main Admin (`admin.docs`) compliance & anti-corruption audits, then automatically purge expired sessions to save Firestore & Storage space.
- **Planned Design**:
  - Add an `expiresAt` timestamp on each `doc_channels` message/attachment (configurable by Admin: `24h`, `72h`, or `7 days`).
  - Schedule a Cloud Function / Firestore TTL policy (`expiresAt`) to automatically delete expired messages and remove their corresponding files from Firebase Storage.
  - Show a subtle countdown badge inside each channel (e.g., *"Auto-cleans in 6d 12h"*).

## 2. End-to-End Document Watermarking & Audit Hash
- Stamp downloaded/previewed RC documents with Captain Mobile + Agent ID + timestamp for tamper-proof verification.

## 3. Advanced Compression & Decompression
- Client-side WebP/JPEG adaptive compression for PNG/JPG uploads and PDF stream optimization before upload.

## 4. Multi-Language (Native Indian Languages) Support on Captain Portal
- **Purpose**: Allow Captains on `silenvault-docs-captain` to switch the UI into their native language (e.g., Telugu, Hindi, Tamil, Kannada, Malayalam, Marathi, Bengali, Gujarati, etc.) so every Captain can navigate the login, document preview, and chat instructions effortlessly.
- **Planned Design**:
  - Add a persistent language selector pill in the Captain header (`localStorage: zonedocs_lang`).
  - Provide clean i18n JSON dictionaries covering login labels, empty-state prompts, document download/preview buttons, and status notices.

## 5. First-Timer Interactive Guide Popup Overlay Widget
- **Purpose**: Automatically walk first-time Captains, Executives, and Admins through the portal on their first visit (how to upload documents, view the 30-min timer, preview/download files, or manage dispositions) with a dismissible step-by-step spotlight overlay.
- **Planned Design**:
  - Persist completion state in `localStorage` (`zonedocs_guide_seen_<role>`).
  - Include a `?` help button in the header to replay the guide anytime.

## 6. Captain Mobile Number Blocklist
- **Purpose**: Allow Super Admins to block specific Captain mobile numbers (`doc_captain_blocklist`) from accessing `silenvault-docs-captain` or having new rooms created for them if they have abused or violated tool policies.
- **Planned Design**:
  - Store blocked 10-digit mobile numbers in `doc_captain_blocklist` (with reason, blockedBy, and timestamp).
  - Enforce at both **Executive room creation** (preventing Agents from opening a room for a blocked number) and **Captain login** (denying access cleanly).
  - Manageable directly from the `docs-admin` portal alongside the Executive allowlist/blocklist.

## 7. Live Analytics & Report Exports
- **Purpose**: Give Super Admins real-time operational visibility across all 70+ Executives and exportable audit reports.
- **Planned Design**:
  - **Live Analytics**: Real-time charts/metrics in `docs-admin` for rooms created per hour/day, disposition breakdown, average session duration, peak concurrent load, and top-volume Executives.
  - **Report Exports**: One-click CSV / Excel / PDF export of filtered room logs, Executive activity summaries, and blocklist audit trails.

## 8. Captain Document Checklist & Live Acceptance Status
- **Purpose**: Let the Executive check off required documents based on the Captain's vehicle/mode (e.g., Bike, Auto, Cab) so the Captain sees live acceptance status in real time.
- **Planned Design**:
  - Quick checkbox panel in `docs-agent` for DL, RC, PAN/Aadhaar, Permit, Fitness, Insurance, and Road Tax.
  - Live progress indicator in `docs-captain` showing which documents are **Accepted** vs. **Pending** until all required documents are complete.






