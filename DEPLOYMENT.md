# Portfolio launch checklist

## Approval and access

Keep review local until hosting is approved. Vercel treats the [first deployment of a project](https://vercel.com/docs/deployments/environments) as production, even for a Git import or an explicit preview request. Its generated production address can be public before a custom domain is connected. A search directive does not restrict visitors.

- Use the intended Vercel account or team. The owner of the personal [GitHub repository](https://github.com/sanskarcodespace/sanskar_portfolio_01) must authorize the [Vercel GitHub App](https://vercel.com/docs/git/vercel-for-github) for a Git import. Limit access to this repository.
- Confirm the plan and the intended audience before uploading anything. For a private review, verify access controls cover **every** URL, including production domains, before the first deployment. [Standard Protection](https://vercel.com/docs/deployment-protection) leaves production domains open. Stay local if private access cannot be guaranteed.
- Keep [automatic Git deployments](https://vercel.com/docs/project-configuration/git-configuration) disabled during preparation. The checked-in setting covers pushes on every branch. An initial import or a manual deployment is a separate action.

## Cost and plan choice

For the current portfolio, budget for **Pro** because the freelance enquiry path invites paid work. [Hobby](https://vercel.com/docs/plans/hobby) costs $0 with usage limits and potential pauses. [Vercel’s terms](https://vercel.com/legal/terms) restrict that plan to personal or non-commercial use. Confirm eligibility with Vercel before relying on Hobby for client acquisition.

[Pro pricing](https://vercel.com/pricing) starts at US$20 per month. The [plan includes](https://vercel.com/docs/plans/pro-plan) one deploying seat and US$20 of monthly usage credit. Extra usage, additional paid seats, optional services and applicable taxes can raise the bill. Review spend controls and team invitations before launch. Check domain purchase and renewal rates separately. Verify the current prices before subscribing.

## Build settings

| Setting | Value |
| --- | --- |
| Repository and branch | `sanskarcodespace/sanskar_portfolio_01` on `main` |
| Root | Repository root `.` where `package.json` lives |
| Framework | [Next.js](https://vercel.com/docs/frameworks/full-stack/nextjs) with App Router and server rendering |
| Runtime | [Node.js 26.x](https://vercel.com/docs/functions/runtimes/node-js/node-js-versions), pinned in `package.json` |
| Install | `npm ci` with the committed lockfile, build dependencies and optional platform packages |
| Build | `npm run build` runs `next build --webpack` |
| Output | Leave the [framework output setting](https://vercel.com/docs/builds/configure-a-build) at its default |

Use the repository settings in `vercel.json`. Avoid custom rewrites, static export, SPA fallbacks and a separate start command on Vercel. The server reads request headers for metadata and generates a fresh Content Security Policy nonce per request. Preserve the incoming host and keep HTML out of shared caches. Local fonts, responsive WebP images and SVG assets ship with the build. The enquiry form prepares an email draft in the browser. It requires no database, mail credentials or third-party API.

## Environment and domain

No custom variable is required to build. Leave both settings unset during preparation.

| Setting | Scope and use |
| --- | --- |
| `SITE_URL` | Production only after domain approval. Enter the exact primary HTTPS origin, with no credentials, custom port, path, query or fragment. |
| `SITE_INDEXABLE` | Unset or `false` for review. Enable only after separate search approval by setting the literal `true` in Production. |
| `VERCEL_ENV`, `VERCEL_URL` | Keep [Vercel system variables](https://vercel.com/docs/environment-variables/system-environment-variables) available. Vercel supplies these automatically. |

Never expose these settings through a client-side environment variable. A generated preview hostname can supply metadata but cannot unlock indexing by itself. The approved origin supplies canonical, Open Graph, social image, sitemap and JSON-LD URLs. Only the matching production host can opt in. Other hosts and previews must return `noindex, nofollow` and disallow crawling. The PDF always receives a noindex header.

For a personal brand, prefer a short name-based .com if available. Consider .dev for an engineering focus or .in for an India-focused audience. Compare renewal cost and spelling before buying. A generated Vercel address also works without a domain purchase. After separate DNS approval, choose one primary hostname, verify it in Vercel, redirect any alternate hostname to it and confirm HTTPS before enabling indexing.

## Release procedure

1. Record the approved commit, intended project, environment settings, current production deployment ID and any existing domain assignments. Confirm who can revert the release.
2. Use a clean checkout. Review tracked files and `public/` separately. The [upload allowlist](https://vercel.com/docs/deployments/vercel-ignore) is an additional safeguard. Exclude credentials, original photos, backups, reports, recordings, archives and local logs. Only the approved résumé belongs in the public PDF set.
3. Run `npm ci`, `npm run typecheck`, `npm run build` and `npm start -- --port 3023` on a free port. Test the local build before authorizing a hosted run.
4. Once the first production exposure or equivalent private protection is approved, import the reviewed commit using the settings above. Verify the first build log and access policy. For subsequent changes, test a protected preview before requesting a production build. Use fresh builds for changes to environment settings.
5. Verify all four pages by direct navigation and refresh. Test the project doors, gallery, ability card, mobile menu, enquiry and theme controls. Check the missing-page response and an invalid project slug for HTTP 404 and working recovery links.
6. Confirm `/Sanskar-Sharma-Resume.pdf?v=7c746af90e31` downloads the approved file from every control. Check the attachment filename, `private, no-store`, noindex, all eight links and SHA-256 `7c746af90e31d0160993b023a42e7775434595a0125a0cc6485ee010a2c59ffd`. Confirm phone details stay inside the PDF.
7. Review CSP nonces, frame and MIME protections, cache headers, local assets, redirects, canonical URLs, social images and structured data. Confirm the four sitemap entries, robots rules and indexing headers on each host. Keep indexing off until approved. After enabling it on the primary host, recheck all preview protections and submit only the primary sitemap.

## Rollback

Use [Instant Rollback](https://vercel.com/docs/instant-rollback) from the project's production deployment in Vercel. Select a previously verified production deployment and confirm the domain list before restoring it. Hobby can return to the preceding deployment. Pro can select eligible earlier production deployments. Rollback restores an existing build with its previous settings. Recheck the domain, indexing, PDF, security headers and navigation immediately. Avoid a target that contains the superseded résumé.

For a first launch with no prior release, restrict access or withdraw the failed deployment, then rebuild from the recorded good commit with the correct environment. If the defect is in source, revert it through a new commit on `main` and verify a fresh build before the next release. DNS and account settings require their own recovery steps.
