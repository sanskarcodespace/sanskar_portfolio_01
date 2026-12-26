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

## Future private HTTPS worker

Keep the current workflows on loopback. For a separate persistent HTTPS worker, run `node scripts/prepare-remote-workflows.mjs "$PORTFOLIO_ADMIN_ORIGIN" "$NEW_PRIVATE_DIRECTORY"` and review the inactive imports. Each callback uses the fixed HTTPS owner host. Attach a fresh header credential on that instance. Never import the local secret or allow a request to supply a callback URL. Use a single persistent application process because run tickets are memory-bound. Leave PORTFOLIO_REMOTE_AUTOMATION unset until reviewed. Enabling it would require an approved HTTPS PORTFOLIO_N8N_ORIGIN, private credentials and separate clock provisioning. The worker cannot publish.
