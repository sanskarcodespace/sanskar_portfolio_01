# Sanskar Sharma — Portfolio Admin

This dashboard belongs to `sanskarcodespace/sanskar_portfolio_01`. The local database, owner identity and private media bucket belong to this checkout. The digital agency appears only as a featured case study. No agency account, website, API, repository checkout or environment file is required. The operator scripts verify that the local Supabase instance matches the current project directory before setup or account recovery.

## Use this Mac

The existing installation is already provisioned. Keep the same host, 127.0.0.1, for every page. The local development site runs on [3020](http://127.0.0.1:3020/) and the separate optimised preview on [3027](http://127.0.0.1:3027/). Both use the same private data and a host cookie. Open [sign in](http://127.0.0.1:3020/admin/login) to reach [portfolio admin](http://127.0.0.1:3020/admin). The [catalogue](http://127.0.0.1:3020/articles) shows published editions to visitors. Working drafts require an owner session. The portfolio has no admin link.

For first use, select [Set up your password](http://127.0.0.1:3020/admin/login?setup=1). To recover access, choose **Forgot password?**. Enter the email used in your portfolio Contact section and click **Verify with Mac**. Approve the system Touch ID or Mac login prompt only if you initiated it and its number matches your browser. Keep your Mac password in the system prompt. The website receives only the outcome. Within five minutes, choose a unique portfolio password of 12 or more characters (up to 72 bytes), confirm it and sign in. Saving it ends other sessions. Subsequent sign-ins use your portfolio email and portfolio password.

If macOS approval is unavailable, use **Portfolio Admin Recovery.command** in the local review folder or run `node scripts/portfolio-admin-recovery.mjs` from the checkout. This local owner tool copies a single-use code and opens recovery. Use it only on your trusted Mac with clipboard history and sync disabled. Paste into **Recovery code** within ten minutes, then clear the clipboard. First-time setup also accepts a code via **Use a recovery code instead**. Neither path sends email. The local test inbox is accessible without a mailbox password, so it cannot verify identity. No account registration is enabled. The Mac login, local tools, CLI status files and local Supabase services are trusted. Do not share this OS account.

Sign out from the sidebar or Settings. The admin session lasts up to one hour. The toolbar theme is a per-tab override. Save the default appearance in Settings. Use the article action menu for preview, revisions, duplication, archive and restore. Article metadata and tags are editable. The editor saves working revisions separately from published editions. Publication and scheduling are local. The current shelf shows up to three issues with the full collection in the catalogue. Original artwork URLs remain fixed. Select a private upload as cover or author photo in the editor. Private files can be replaced. Existing public files can only be referenced, with editable alt text and captions in the library.

## Installation on a fresh Mac

This section is for a separate fresh environment only. Do not repeat it over the installed stack. The working combination was Apple silicon, Node 26.x, Next 16.5.2, Supabase CLI 3.7.0 and PostgreSQL 17. The [native runtime](https://supabase.com/docs/guides/local-development/docker-and-native-runtimes) is experimental. Use a supported Apple silicon Mac with macOS 14 or newer. Run from the source root with a trusted local OS account. The commands below require no hosted project. Standard Supabase CLI output can contain powerful keys, so keep it private. Never paste the output, runtime files or passwords into chat or a screenshot.

```bash
set -eu
umask 077
npm ci
private="$HOME/.sanskar-portfolio-admin"
test ! -e "$private"
test ! -e .env.development.local
mkdir -m 700 "$private"
export SUPABASE_HOME="$private/backend" SUPABASE_TELEMETRY_DISABLED=1
npm install --prefix "$private/tools" --no-save supabase@3.7.0
sb="$private/tools/node_modules/.bin/supabase"
"$sb" start --runtime native --eager >/dev/null 2>&1
"$sb" migration up >/dev/null 2>&1
"$sb" status --output-format json >"$private/status.json" 2>"$private/status.log"
printf 'Your portfolio contact email > '
read -r owner_email
node scripts/portfolio-admin-setup.mjs "$owner_email"
node scripts/install-portfolio-approval.mjs
npm run dev -- -H 127.0.0.1 -p 3020
```

Use the first-time setup form as described above. The approval installer needs the macOS command line tools and a Swift compiler. It installs the native prompt and isolated verifier under the private directory. Re-run the installer after updating the verifier. The setup script refuses to replace an existing owner or runtime. It creates a single confirmed local owner with a random inaccessible initial password. After a partial import, use `node scripts/portfolio-admin-setup.mjs --import` to fill missing source identifiers. Existing article rows, including edits, are skipped. Do not use a database reset. See [Auth](https://supabase.com/docs/guides/auth/sessions), [RLS](https://supabase.com/docs/guides/database/postgres/row-level-security) and [Storage](https://supabase.com/docs/guides/storage/security/access-control).

## Configuration

The setup script creates private mode-0600 files `.env.development.local` and `~/.sanskar-portfolio-admin/runtime.env`. Only the local runtime reads them. The existing Ask integration keeps its own environment. No live site or indexing settings are required.

| Variable | Purpose |
| --- | --- |
| PORTFOLIO_ADMIN_ENABLED | Explicit local opt-in |
| PORTFOLIO_ADMIN_OWNER_ID | UUID of the sole confirmed Supabase Auth owner, matching admin_profiles |
| PORTFOLIO_SUPABASE_URL | Loopback endpoint from the CLI |
| PORTFOLIO_SUPABASE_PUBLISHABLE_KEY | Local low-privilege key used by the server with the session token |
| PORTFOLIO_ADMIN_COOKIE_KEY | Unique random 32-byte key in hex, generated by setup |
| PORTFOLIO_JOURNAL_PUBLIC_READ | Off. Reserved for a separately reviewed public reader |

No NEXT_PUBLIC credentials. PORTFOLIO_SUPABASE_SERVICE_ROLE_KEY is passed only to the standalone importer process. The local status file is equivalent to operator access. Keep it outside the project and protect the OS account. Neither a Supabase service key nor a refresh token belongs in Next.js runtime configuration. Do not put the development site behind a tunnel or forward its ports.

## Data and recovery

The ordered SQL files under `supabase/migrations` define the schema, policies, triggers, private bucket, draft transaction and service-only insert routine. The optional `supabase/checks/visibility.sql` is a rollback-only psql check intended for a local three-draft seed. No SQL must be pasted into a hosted project. Fresh checkouts initialise an empty journal. Optional original manuscripts, metadata and social cards stay in the ignored `private/journal/` directory on the owner’s machine. The live reader queries Supabase through `src/lib/journal/source.ts`. These seed modules are never a public fallback. Page reads are request-scoped. Mutations invalidate the journal layout, home and sitemap. Reload an already-open reader to see a change.

Before future changes, preserve the checkout including untracked source files privately, keep a separate encrypted backup of private runtime configuration, and save both the database and Storage. A database dump alone omits object bytes. On this Mac keep the same project directory, CLI version and SUPABASE_HOME. The local CLI stop command preserves the data. Avoid reset, unlink or cleanup commands. Keep private backups and database exports out of version control.

## Hosting boundaries

No hosted project, Vercel change or payment is needed for this version. The [Supabase pricing page](https://supabase.com/pricing) lists two active Free projects, a 500 MB database, 1 GB file storage, 50,000 monthly active users, 5 GB egress and 5 GB cached egress. Free projects pause after a week of inactivity. Pro starts at US$25 per month. Check current terms again before choosing any service.

A future hosted version would need explicit approval, an HTTPS-only trusted origin and separate server credentials, hardened recovery delivery, reviewed MFA enrolment, shared throttling, retention and backup policies, plus a separate publication and public asset review. This local build deliberately rejects non-loopback administration. The TOTP policy hook alone does not provide an enrolment or challenge interface. Leave require_mfa off until this exists.

## Private analytics

Open `/admin/analytics` as the owner. The test link requires a separate signed-out tab and explicit consent. Only local test traffic is enabled here. The browser uses a daily random ID and tab sessions. The server accepts fixed event fields and stores counters, with hashed receipts for deduplication. On ingestion, receipts older than yesterday and totals outside 180 IST dates are removed. The dashboard also enforces the 180-day window.

For a new local database, apply the migrations, generate a fresh 32-byte random hex value privately and store it as `PORTFOLIO_ANALYTICS_TOKEN` in the ignored development environment. Provision only its SHA-256 digest (hash the hex text) in `journal_private.analytics_keys` with stream `test` through a trusted local database connection. Never use an admin or service key. Leave the production enable flag unset.
