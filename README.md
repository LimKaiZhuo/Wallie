# Wallie

A personal SGD wallet for a private ChatGPT Site. It starts empty. The source lives in Git and the only durable application data store is this Site’s D1 database.

## What you can do

| Where | Actions |
| --- | --- |
| Wallet | Check income, expenses, net saved, remaining budget and daily allowance. Select a total, category or recent entry to see details. Switch months from the header. |
| Add | Record an expense, income, investment payout or bank interest from any tab. Enter the amount first, then adjust the category, date or note if needed. |
| Activity → Transactions | Search and filter, tap to edit or swipe left to request deletion. Restore or permanently delete from the all-months bin. |
| Activity → Reports | Check the category breakdown, compare weekly periods or months, download CSV or HTML, or print a monthly report to PDF. Wallet also links directly to Reports. |
| Plan | Manage the monthly spending limit, savings target, category limits and manual savings goals. Create, rename or archive categories and subcategories. |
| Profile | Choose a display name, opt into local transaction sounds, preview a cue, check privacy or sign out. |

The header otter holds a banknote and glances toward the selected tab. Its animation pauses when the page is hidden or a dialog is open. Reduced motion keeps the otter still and removes sheet and page transitions.

The amount left is the lower of income less the savings target and the optional spending limit, minus expenses. A blank limit means no ceiling. A negative result is shown as over plan. The daily allowance floors positive room to whole cents per remaining day. Goal allocations are manual tracking and do not create expenses or double-count savings.

No migration, cloud-drive integration, external analytics, background synchronization queue or AI access to the records. The old model contained recurrence helpers but a recurring-rule editor was not verified. Wallie currently records individual transactions. Unsaved edits stay in the open form through layout changes. Closing or reloading the app discards them.

## Trust and access

- Serve only behind Sites authentication. The platform must remove untrusted identity headers and supply the verified Site-specific ID and email. Never expose the raw Worker as an independent endpoint. The code keys every SQL operation on the trusted ID. Email is checked for presence only. No person receives a privileged app role.
- Records have a composite account and record key. Updates and deletes check a per-row random revision. An open form must also match a digest of the current account. The digest never selects an account. The API rejects owner fields, unexpected query parameters and cross-origin writes. All list, filter, search, count and report inputs come from the current principal. Responses use private, no-store caching.
- The app reads the signed-in person’s wallet into memory. For very large histories, implement account-scoped pagination before the D1 result-size limit. Network access is required to save. There is no offline copy of personal records.
- This is application-level isolation. This design does not provide end-to-end encryption against Site/database operators or someone who can change the deployed code. A downloaded report belongs to the person who saved it and is outside Site access control.
- Keep the audience owner-only until ready for a controlled test. To check hosted access later, use the Site’s custom sharing controls to add one explicitly approved test address as a **viewer**, keep public and workspace access off, and sign in separately. Use synthetic transactions on each account. Confirm separation after reload, export, editing and deletion, and remove test access when done. Invite named friends as viewers only after verifying the hosted flow. An invitation may send email.

## Reproduce the release checks

Use Node 24 and npm. Run these in the project root.

```sh
npm ci
npm run check
npm run build
npm test
npm run preview
```

Tests start an ephemeral local Worker with the built modules and a new D1 emulator. They supply two different synthetic account IDs with the same email, including a simulated owner, and check missing identity, conflicts, replay, cross-account requests and exports. These are application tests and cannot verify the hosted sign-in boundary. A JSDOM integration test connects the React client to this Worker for persistence checks. Component tests mock dialog, media and audio support. The interactive HTML preview under outputs uses the same React account screen with an in-memory synthetic store. No preview fixtures are loaded by the production app.

For a schema change, edit db/schema.ts, run npm run db:generate, review the new SQL and commit the migration and metadata. Applied migrations are immutable. The build packages the manifest, client, server and migrations in dist. Use the Sites source remote bound to the project in .openai/hosting.json and the same commit as the GitHub main branch. Publish the corresponding archive with the Sites private-deployment workflow after checking the audience. A GitHub push on its own does not deploy.

## Design references

[Apple Materials](https://developer.apple.com/design/human-interface-guidelines/materials), [Motion](https://developer.apple.com/design/human-interface-guidelines/motion), [Split views](https://developer.apple.com/design/human-interface-guidelines/split-views) and [Accessibility](https://developer.apple.com/design/human-interface-guidelines/accessibility) informed the floating navigation, responsive reading order, motion preferences and touch targets. Device settings and autoplay restrictions may silence Web Audio. Visual confirmation works independently.
