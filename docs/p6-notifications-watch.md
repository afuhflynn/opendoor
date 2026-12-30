# P6 — Notifications, Opportunity Watch, Photon and Supermemory

## Notifications

- Resend sends verification, password reset, welcome, deadline reminder, match drop and source change emails. Better Auth callbacks use \`lib/notifications/email.ts\`; the welcome email is sent after email verification.
- Notifications are stored in the durable \`notificationDeliveries\` outbox with a unique per-user key. The \`dispatch-notification\` Inngest function writes the in-app notification and sends enabled external channels. A recovery cron runs every five minutes.
- \`/settings/notifications\` stores channel choices, reminder lead days, quiet hours and time zone in \`notificationPreferences\`. Users can disable any notification channel; account security emails are still sent.
- \`deadline-reminders\` runs hourly. Reminders begin at 08:00 in the user's time zone. External messages wait until quiet hours end.
- \`onboarding-followup\` waits until 24 hours after onboarding, recomputes matches and links to \`/dashboard#match-drop\`. An hourly recovery job picks up missed deliveries.

## Opportunity Watch

- \`watch-refresh\` runs every six hours and refreshes tracked sources that are due. **Check now** on \`/watch\` queues an authenticated, rate-limited manual check.
- Unchanged content hashes stop further processing. Changed pages are extracted and compared field by field. Minor changes are recorded without notifications; meaningful changes notify saved users, watchers and active applicants. Ambiguous or large changes go to \`needs_review\`.
- Without \`OPENROUTER_API_KEY\`, a conservative text parser detects explicit deadline changes and closures. Without \`FIRECRAWL_API_KEY\`, checking is unavailable and the existing timeline remains visible.

## Photon Telegram linking

Configure \`PHOTON_API_KEY\`, \`PHOTON_PROJECT_ID\` and \`PHOTON_WEBHOOK_SECRET\` for Photon Beta 2.0. Register a \`message.received\` webhook pointing to the Convex HTTP endpoint \`/photon/webhook\`. \`PHOTON_TELEGRAM_BOT_USERNAME\` optionally enables the link to open the bot.

The user creates a one-time code in notification settings and sends it to the bot in a private chat. The code expires after 15 minutes and only its hash is stored. The signed webhook verifies the chat. Users can disconnect at any time. If Photon is not configured, linking and sending are skipped. WhatsApp is not implemented.

## Supermemory and account deletion

- Profile updates and onboarding schedule a sync of an allowlisted summary to the \`opendoor_<userId>\` namespace. Names, contact details, date of birth and nationality are not included.
- Retrieved memory affects relevance only; deterministic eligibility checks remain unchanged. If Supermemory is missing or unavailable, core flows use Convex data.
- The research copilot can call \`retrieveMemoryContext(userId, query)\` from \`lib/memory/supermemory.ts\`. P5's existing copilot reader uses the same namespace.

Account deletion is available at the bottom of \`/settings/notifications\` and requires the signed-in user to confirm by typing \`DELETE\`. The Convex action \`api.account.deleteMine\`:

1. Creates an \`accountDeletions\` record and blocks the user from authenticated application operations.
2. Deletes profile, drafts, saved items, applications, tasks, notifications, preferences, research data, ingestion jobs, AI runs, assessments and P6 records in batches. Shared public opportunity catalogue records remain.
3. Uses the Better Auth Convex component adapter to delete the user's sessions, accounts, two-factor records and verification records, then the component user itself. Better Auth's own database hooks do not run for this adapter-level deletion, so the application performs all cleanup explicitly.
4. Deletes the Supermemory namespace. Failures are retried by the Convex scheduler.

Only an opaque tombstone remains, which prevents delayed workflows from recreating the deleted user's data.

## Integration with P4 and P5

\`NotificationBell\` from \`components/notifications/notification-bell.tsx\` is standalone and can be mounted in the P4 shared shell. It is currently shown on the dashboard and the P6 pages. The \`/watch\` route contains the P6 timeline and should be combined with P4's watch page when merging.
