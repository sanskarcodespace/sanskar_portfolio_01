# Ask Sanskar AI

The assistant works without an account. In **Portfolio Guide · No AI** mode it selects reviewed answers and links by topic, language and recent questions. Text arrives progressively in both modes. A response marked **Groq AI** uses a model. Some requests always use reviewed text, including private contact details, research results, résumé downloads, unverified language rankings, prices and theme changes. Project link availability and confirmed client work also use reviewed data. The header shows **Portfolio Guide** until the server completes a verified Groq answer in the current page session. A green status ring and **AI-powered assistant** indicate a successful reply within five minutes. Failed attempts and quota limits reset that status. Each answer has its own label. Opening the chat and restoring old conversations never count as a model check.

## Enable Groq locally, if desired

1. Sign in to [Groq Console](https://console.groq.com/keys). Use a dedicated **Free** organisation with no billing upgrade. Review that organisation’s [actual limits](https://console.groq.com/settings/limits) and data controls first.
2. Choose Create API Key, give it a name such as Ask Sanskar Local, and copy it privately. Put the following two entries in **.env.local** beside package.json. Replace the placeholder only in that ignored file. Keep the key out of chat, public variables, Git, screenshots and logs.

```dotenv
ASK_PROVIDER=groq
GROQ_API_KEY=replace_with_your_server_key
```

3. Reload the local development process after changing its environment. For a new checkout use Node 26, `npm ci` and `npm run dev -- -p 3020`. Use only one process on that port. For a production check use `npm run typecheck`, `npm run build` and `npm start -- -p 3023` in a separate clean copy.
4. Open a fresh tab. Check the processing notice before sending a message. Ask “How did Sanskar build FitSnap?” then “Which database did it use?” Check the per-answer label. Repeat in Hindi and Hinglish. A key error, blocked response, timeout or exhausted quota falls back to the guide. A rate-limited visitor sees a wait message and keeps the draft.
5. To disable AI, remove the two variables or set `ASK_PROVIDER=guide` and restart. Revoke a compromised key immediately.

## Future Vercel setup

Only after approval, use the portfolio project’s Settings → Environment Variables. Set the same two variables in the intended environment. Mark the key Sensitive where supported. Keep previews in guide mode unless testing intentionally. Never use a NEXT_PUBLIC_ prefix. Variables take effect on a subsequent deployment. The existing Next.js configuration handles the Node route. No client API host, DNS, sitemap, indexing or build setting needs to change. See [Vercel environment variables](https://vercel.com/docs/environment-variables).

Optional settings are server only.

- `ASK_MODEL` defaults to `openai/gpt-oss-20b`. The only other accepted model is `openai/gpt-oss-120b`. The adapter is in [provider.ts](src/lib/ask/provider.ts).
- For a shared budget across serverless instances, supply both `UPSTASH_REDIS_REST_URL` and `UPSTASH_REDIS_REST_TOKEN` from a dedicated, existing [Upstash Redis REST](https://upstash.com/docs/redis/features/restapi) database. Leave both absent to use memory only. Partial or failed configuration disables model calls for affected requests. Redis receives expiring global minute and day counters only. A request that reaches this check uses four Redis commands, even if denied. Check the database’s plan and limits before opting in.
- Before enabling model traffic publicly, use a free-only provider account, shared limits and a host-level request limit for POST /api/ask where available. Check hosting eligibility and usage separately. The in-memory guard cannot enforce an account-wide spending limit. No external service is provisioned by this code.

## Provider choice and cost

[GroqCloud limits](https://console.groq.com/docs/rate-limits) list 10 requests per minute, 100 per day, 8,000 tokens per minute and 200,000 per day on Free for GPT-OSS 20B. Limits are organisation-wide and can change. The model is on the [production model list](https://console.groq.com/docs/models). Free quota has no token charge. A [Developer upgrade](https://console.groq.com/docs/billing-faqs) requires a payment method. Published standard paid prices for 20B are USD 0.17 per million input and USD 0.36 per million output tokens. For example, 1,000 requests at 1,500 input and 250 billed output tokens each would cost about USD 0.35 on those rates, excluding other services and taxes. Actual usage includes context and may include reasoning tokens.

The [Groq Services Agreement](https://console.groq.com/docs/legal/services-agreement) §3.1 permits API integration in customer applications under its terms. Check the account, territory, export restrictions, model terms and acceptable-use requirements before launch. Free access is quota-limited and availability for a specific account requires a real key. Review [Groq’s data controls](https://console.groq.com/docs/your-data). Inference is generally not retained by default. Exceptions include troubleshooting and abuse investigations, normally up to 30 days, with legal exceptions. Consider enabling Zero Data Retention.

Gemini is an alternative for an eligible audience. [India is supported](https://ai.google.dev/gemini-api/docs/available-regions). The [free tier](https://ai.google.dev/gemini-api/docs/pricing) applies to selected models. [Limits](https://ai.google.dev/gemini-api/docs/rate-limits) depend on the project and model and are shown in AI Studio. [Google’s API terms](https://ai.google.dev/gemini-api/terms) cover professional/business use, restrict apps likely to be accessed by minors and require paid service for visitors in the EEA, Switzerland and UK. Unpaid prompts and answers may be used to improve services. These conditions make the free option difficult for an unrestricted public portfolio. This project implements Groq and the local guide.

## Data flow and limits

- [Launcher](src/components/ask/Launcher.tsx) loads the conversation UI on demand. Model access is server-only. The browser gets a configuration flag, streamed plain text and validated action IDs. The server never accepts arbitrary destinations, system messages, assistant messages or tool calls. Model output cannot click or navigate.
- [Route](src/app/api/ask/route.ts) accepts same-origin JSON POSTs up to 8 KiB, one current question and up to four earlier questions, 450 characters each, and an optional audience. It rejects common phone, email and key patterns. Avoid all sensitive information. Filters cannot detect every possible disclosure or manipulation.
- Only short curated facts, optional perspective and recent question context go to Groq when enabled. No résumé file, raw pages, API credentials in prompts, or chat database. The app adds no conversation logging. Provider and hosting operational policies still apply. The last 12 turns and optional mode use sessionStorage. Clear removes this history. Browsers may restore tabs after a restart.
- [Access controls](src/lib/ask/access.ts) use a hashed Vercel proxy address with an hourly rotating prefix, a bounded counter map and 12 requests per 60 seconds per running instance. Local sessions share one bucket. AI starts are capped at 5 per minute and 80 per UTC day per process, optionally shared via Redis. Cold starts reset memory counters. Token quotas can cut in sooner. Completion limit is 512 tokens, provider timeout 14.5 seconds. Never rely on origin checks for authentication.
- Inspect reviewed answers after edits. AI can make mistakes even with instructions, fixed actions and response checks. A new provider requires a server adapter, updated notice, privacy review and tests for streaming, cancellation, invalid output, errors and quotas.

## Maintaining facts

Edit [knowledge.ts](src/lib/ask/knowledge.ts) in all three languages, then review [guide.ts](src/lib/ask/guide.ts) and the public [project data](src/lib/projects.ts), [profile](src/lib/profile.ts) and [timeline](src/lib/story.ts). Use the approved résumé only as a cross-check. Keep the private number inside the résumé. Public links come from the portfolio and verified repositories.

The approved record uses April 2026 for PixiePlot, Patna as hometown and Faridabad as study location. [FitSnap](https://github.com/sanskarcodespace/FitSnap), [Halima](https://github.com/sanskarcodespace/Halima-fitness-club-2) and [Sanskar Studio](https://github.com/sanskarcodespace/digital-agency) have case studies. Only FitSnap has a confirmed live demo in the project data. [San3D](https://github.com/sanskarcodespace/San3D) is described as a demo because its README differs from the staging scope described in the résumé. Confirm any live commerce claims before adding them. [WhatsApp automation](https://github.com/sanskarcodespace/whatsapp-automation) is a prototype. Unverified credentials, client outcomes and unconfirmed availability are excluded.
