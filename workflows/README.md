# Private article automation

1. Apply `supabase/migrations/20261226000100_content_automation.sql` after the other local portfolio migrations. Keep the existing owner and journal settings.
2. Run a dedicated, self-hosted n8n Community instance on this Mac. Bind it to `127.0.0.1` and port `5678`. Use a private instance with execution payload saving disabled. If outbound request protection is enabled, permit only the required loopback callbacks. No tunnel is needed.
3. Generate a random 32-byte hex secret locally. Store it as `PORTFOLIO_N8N_SECRET` in the server’s ignored local environment. Use that same value in an n8n Header Auth credential named **Portfolio draft webhook**, with header `X-Portfolio-Hook`. Never embed it in workflow JSON. Import [portfolio-draft.json](./portfolio-draft.json), select that credential on **Owner request**, and activate the workflow locally.
4. Restart the portfolio. Optional server variables are `PORTFOLIO_N8N_PORT` and `PORTFOLIO_AUTOMATION_DAILY_LIMIT` (optional ceiling of 1–30, dashboard default 5 attempts per IST day). For AI writing use the existing `ASK_PROVIDER=groq` and private `GROQ_API_KEY` only on an approved free-tier account. The local template requires no AI key.
5. Sign in at [Automation](http://127.0.0.1:3020/admin/automation). Check sources and edit the saved draft before approving. Publication and scheduling remain separate, manual editor actions. Social drafts never post automatically.

Each run needs a single local Next.js process on port 3020 or 3027. The server holds a short-lived, ordered callback ticket. Only the server contacts the fixed documentation sites, optionally sends a brief and source notes to Groq, and saves a draft through the owner session. n8n receives no Supabase or provider credentials. An interrupted run expires after three minutes. Retry the existing job instead of submitting the same topic and language again.

## Local editorial calendar

Apply the editorial planning migration after the draft workflow migration. For a fresh installation, create a separate random 32-byte hex value for `PORTFOLIO_EDITORIAL_CLOCK` in the ignored local server environment. Store only its SHA-256 digest as the single `bytea` key_hash in `journal_private.editorial_clock` on the local database. Hash the UTF-8 hex string, without a newline. Keep the raw value out of n8n, SQL logs and source control.

Import [portfolio-clock.json](./portfolio-clock.json) on the same private instance. Select the existing **Portfolio draft webhook** header credential and activate the timer. Restart the local development server. The timer calls port 3020 once per minute. Leave the Mac awake with local Supabase, n8n and the app running. The next tick picks up overdue items. Research starts off, calendar entries start as plans, and automated work stops while paused. A failed run needs a manual retry. Publication still requires separate approval and release.

## Hosted portfolio

Use the hosted admin profile for cloud work. The local profile keeps the n8n fallback on its own database. Only one clock can claim work on each database. Keep loopback webhooks private.

The cloud migration starts idle. Enable pg_cron, pg_net and Vault on the dedicated project. Set the function secrets `PORTFOLIO_EDGE_PUBLIC` (project publishable key), `PORTFOLIO_GROQ_KEY` and `PORTFOLIO_SIGNING_KEY` (random 32 bytes or more, hex). Store the same signing value in Vault. Insert the fixed project origin and Vault secret UUID into `journal_private.cloud_setup` once through a trusted administrative connection. Never put secret values into migrations.

Bundle the shared editorial modules with `node scripts/bundle-editorial.mjs "$PRIVATE_WORKDIR"`. In that private Supabase workspace deploy only `portfolio-editorial` with `--use-api --no-verify-jwt` to the intended project. The function verifies a signed one-use request and provides a distinct proof to the narrow worker RPC. It does not use a service key.

Review the schedule in Automation. Recurrence is opt-in. Each draft slot consumes one eligible series brief. Scheduled times use IST, with minute precision and month-end clamping. Missed recurrence slots coalesce into one check. A pause interrupts unfinished work. Review failures before manual retry, especially if a provider request may have completed. Free projects can pause during inactivity. Review and release are separate owner actions.
